const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const load = (filename, imports = {}) => {
  const source = fs.readFileSync(path.join(__dirname, '..', filename), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
  } }).outputText;
  const result = { exports: {} };
  new Function('exports', 'require', compiled)(result.exports, key => {
    if (!(key in imports)) throw new Error(`Unexpected test import: ${key}`);
    return imports[key];
  });
  return result.exports;
};

const utils = load('src/utils/attendance.ts');
const turn = () => new Promise(resolve => setImmediate(resolve));

test('frontend distinguishes zero from unavailable and labels all attendance outcomes', () => {
  assert.equal(utils.formatAttendancePercentage(0), '0%');
  assert.equal(utils.formatAttendancePercentage(undefined), '—');
  assert.equal(utils.attendanceLabel({ liveStatus: 'pending', upcoming: true }), 'Upcoming');
  assert.equal(utils.attendanceLabel({ liveStatus: 'pending', upcoming: false }), 'Verifying attendance');
  assert.equal(utils.attendanceLabel({ liveStatus: 'unresolved', upcoming: false, historicalUnverified: true }), 'Under review');
  assert.equal(utils.classLabel('Class Class 32'), 'Class 32');
  assert.equal(utils.coverageLabel({ liveStatus: 'unresolved', creditSource: 'recorded' }), 'Completed');
  assert.equal(utils.coverageLabel({ liveStatus: 'absent' }), 'Not Completed');
  for (const [status, label] of [['present', 'Present'], ['absent', 'Absent'], ['unresolved', 'Under review'], ['cancelled', 'Cancelled']]) {
    assert.equal(utils.attendanceLabel({ liveStatus: status, upcoming: false }), label);
  }
});

test('refresh hook skips unchanged and hidden reports and checks on reconnection', async t => {
  let setup;
  let interval;
  let latest = 'unchanged';
  let checks = 0;
  let refreshes = 0;
  let clock = 10_000;
  const document = new EventTarget();
  document.visibilityState = 'visible';
  const window = new EventTarget();
  window.setInterval = callback => { interval = callback; return 1; };
  window.clearInterval = () => { interval = undefined; };
  t.mock.method(Date, 'now', () => clock);
  const { useAttendanceRefresh } = load('src/components/useAttendanceRefresh.ts', {
    react: {
      useRef: current => ({ current }),
      useEffect: callback => { setup = callback; },
    },
    '../api': { attendanceApi: { getRevision: async studentId => {
      assert.equal(studentId, 'learner');
      checks++;
      return latest;
    } } },
    '../utils/attendance': utils,
  });
  const originalDocument = global.document;
  const originalWindow = global.window;
  global.document = document;
  global.window = window;
  t.after(() => { global.document = originalDocument; global.window = originalWindow; });

  useAttendanceRefresh('batch-report', 'unchanged', () => { refreshes++; }, 'learner');
  const clean = setup();
  await interval();
  assert.equal(checks, 1);
  assert.equal(refreshes, 0);
  document.visibilityState = 'hidden';
  latest = 'new-revision';
  clock += 30_000;
  await interval();
  assert.equal(checks, 1);
  document.visibilityState = 'visible';
  window.dispatchEvent(new Event('online'));
  await turn();
  assert.equal(checks, 2);
  assert.equal(refreshes, 1);
  clean();
  clock += 30_000;
  document.dispatchEvent(new Event('visibilitychange'));
  await turn();
  assert.equal(checks, 2);
  assert.equal(interval, undefined);
});

test('a stale revision response cannot refresh a report after its modal closes', async t => {
  const document = new EventTarget();
  document.visibilityState = 'visible';
  const window = new EventTarget();
  let interval;
  window.setInterval = callback => { interval = callback; return 1; };
  window.clearInterval = () => {};
  let setup;
  let finish;
  const { useAttendanceRefresh } = load('src/components/useAttendanceRefresh.ts', {
    react: { useRef: current => ({ current }), useEffect: callback => { setup = callback; } },
    '../utils/attendance': utils,
    '../api': { attendanceApi: { getRevision: (_studentId, signal) => new Promise(resolve => {
      finish = () => { assert.equal(signal.aborted, true); resolve('changed'); };
    }) } },
  });
  const originalDocument = global.document;
  const originalWindow = global.window;
  global.document = document;
  global.window = window;
  t.after(() => { global.document = originalDocument; global.window = originalWindow; });
  useAttendanceRefresh('modal', 'old', () => assert.fail('Closed report was refreshed'), 'learner');
  const clean = setup();
  const request = interval();
  clean();
  finish();
  await request;
});

test('class join preserves absolute meeting links and distinguishes API connection failures', () => {
  const { parseClassJoinUrl, getClassJoinError } = load('src/utils/joinClass.ts');
  const zoom = 'https://subdomain.zoom.us/j/123?pwd=fixture';
  assert.equal(parseClassJoinUrl(zoom), zoom);
  assert.equal(parseClassJoinUrl('https://meet.google.com/abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
  for (const value of ['zoom.us/j/123', '/api/classes', 'http://zoom.us/j/123', 'javascript:alert(1)', 'https://user@zoom.us/j/123']) {
    assert.throws(() => parseClassJoinUrl(value));
  }
  assert.match(getClassJoinError({ code: 'ERR_NETWORK' }), /LMS server could not be reached/);
  assert.equal(getClassJoinError({ response: { data: { message: 'Registration is pending' } } }), 'Registration is pending');
});

test('shared dashboard and reminder join flow uses the API returned link for popup and fallback', async () => {
  const { joinClass } = load('src/utils/joinClass.ts');
  const link = 'https://example.zoom.us/j/123?pwd=fixture&tk=personal';
  const attend = async id => {
    assert.equal(id, 'class-id');
    return { data: { success: true, meetingLink: link } };
  };
  const navigated = [];
  const popup = { opener: {}, closed: false, location: { replace: url => navigated.push(url) } };
  await joinClass('class-id', attend, {
    open: (url, name) => { assert.deepEqual([url, name], ['about:blank', '_blank']); return popup; },
    location: { assign: () => assert.fail('Existing popup must be used') },
  });
  assert.equal(popup.opener, null);
  await joinClass('class-id', attend, {
    open: () => null, location: { assign: url => navigated.push(url) },
  });
  assert.deepEqual(navigated, [link, link]);
});

test('join API failure closes the popup and never navigates to an invalid URL', async () => {
  const { joinClass } = load('src/utils/joinClass.ts');
  let closed = false;
  const popup = {
    closed: false, close: () => { closed = true; },
    location: { replace: () => assert.fail('Invalid link was opened') },
  };
  await assert.rejects(joinClass('class-id', async () => ({
    data: { success: true, meetingLink: 'zoom.us/j/123' },
  }), { open: () => popup, location: { assign: () => assert.fail('Unexpected navigation') } }), /invalid/);
  assert.equal(closed, true);
});
