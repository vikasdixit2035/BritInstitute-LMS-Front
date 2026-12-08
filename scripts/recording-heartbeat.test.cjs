const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const source = path.join(__dirname, '../src/utils/recordingHeartbeat.ts');
const compiled = ts.transpileModule(fs.readFileSync(source, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const testModule = { exports: {} };
new Function('exports', compiled)(testModule.exports);
const { RecordingHeartbeat, formatCoveragePercentage } = testModule.exports;

const ack = sequence => ({ acknowledgedSequence: sequence, progress: {
  verifiedWatchSeconds: sequence, lastPosition: sequence, isCompleted: false,
} });
const turn = () => new Promise(resolve => setImmediate(resolve));

test('network failure retries identical event sequences and includes a pause queued during the outage', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let now = 0;
  const requests = [];
  const saved = [];
  const heartbeat = new RecordingHeartbeat(0, async events => {
    requests.push(events.map(row => row.sequence));
    if (requests.length === 1) throw new Error('fixture: connection interrupted');
    return ack(events.at(-1).sequence);
  }, progress => saved.push(progress), (_error, recoverable) => assert.equal(recoverable, true), () => now);
  heartbeat.sample('play', 0, 1);
  await turn();
  now = 5000;
  heartbeat.sample('tick', 5, 1);
  now = 5500;
  heartbeat.sample('pause', 5.5, 1);
  t.mock.timers.tick(500);
  await turn();
  assert.deepEqual(requests, [[1], [1, 2, 3]]);
  assert.equal(saved[0].verifiedWatchSeconds, 3);
  heartbeat.dispose();
});

test('closing with an in-flight update sends the final interval via keepalive without a stale acknowledgement', async () => {
  let now = 0;
  let release;
  const requests = [];
  const saved = [];
  const heartbeat = new RecordingHeartbeat(0, (events, keepalive = false) => {
    requests.push({ events, keepalive });
    return keepalive ? Promise.resolve(ack(events.at(-1).sequence)) : new Promise(resolve => { release = resolve; });
  }, progress => saved.push(progress.verifiedWatchSeconds), () => assert.fail('fixture should succeed'), () => now);
  heartbeat.sample('play', 0, 1);
  now = 5900;
  heartbeat.sample('end', 5.9, 1);
  heartbeat.dispose();
  await turn();
  release(ack(1));
  await turn();
  assert.equal(requests[1].keepalive, true);
  assert.deepEqual(requests[1].events.map(event => event.type), ['play', 'end']);
  assert.equal(requests[1].events[1].position, 5.9);
  assert.deepEqual(saved, [2]);
});

test('a competing session pauses the retry path and exposes a terminal error', async () => {
  const errors = [];
  let calls = 0;
  const heartbeat = new RecordingHeartbeat(0, async () => {
    calls++;
    throw { response: { status: 409, data: { code: 'SESSION_EXPIRED' } } };
  }, () => assert.fail('fixture progress must be refused'), (error, recoverable) => errors.push([error.response.status, recoverable]), () => 1);
  heartbeat.sample('play', 0, 1);
  await turn();
  heartbeat.sample('tick', 9, 1);
  await turn();
  assert.equal(calls, 1);
  assert.deepEqual(errors, [[409, false]]);
});

test('coverage display does not round 99% or near-complete coverage up to 100%', () => {
  assert.equal(formatCoveragePercentage(99), '99%');
  assert.equal(formatCoveragePercentage(99.99), '99.99%');
  assert.equal(formatCoveragePercentage(100), '100%');
  assert.equal(formatCoveragePercentage(null), '—');
});
