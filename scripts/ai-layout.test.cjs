// Pass a production build directory compiled with VITE_API_URL=/api.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFileSync, mkdtempSync, rmSync } = require('node:fs');
const { resolve, join } = require('node:path');
const { spawn } = require('node:child_process');

const root = resolve(process.argv[2] || 'dist');
for (const role of ['student', 'superadmin'])
  test(role + ' tutor layout', async (t) => {
    const student = role === 'student';
    const route = student ? '/dashboard/ai-tutor' : '/superadmin/ai';
    const html = readFileSync(join(root, 'index.html'), 'utf8').replace(
      '<head>',
      `<head><script>
    localStorage.setItem('brit_token','local-layout-fixture');
    setInterval(()=>{
      const page=document.querySelector('${student ? '.brit-tutor textarea' : '.brit-ai-admin fieldset'}');
      if(page)document.body.dataset.layout=document.documentElement.scrollWidth<=innerWidth?'fits':'overflow';
    },100)
  </script>`,
    );
    const server = createServer((req, res) => {
      if (req.url === route) return res.end(html);
      if (req.url.startsWith('/api/')) {
        res.setHeader('Content-Type', 'application/json');
        if (req.url === '/api/auth/me') return res.end(JSON.stringify({ user: { name: 'Test', role } }));
        const settings = {
          modes: ['Ask a Question'],
          batches: [],
          learners: [],
          blocked: [],
          enabled: false,
          output: 1024,
          global: 80,
          student: 5,
        };
        return res.end(
          JSON.stringify(
            student
              ? { ...settings, history: [], remaining: 5 }
              : {
                  settings,
                  available: settings.modes,
                  students: [],
                  batches: [],
                  docs: [],
                  quota: {},
                  votes: [],
                  stats: {
                    totals: [],
                    month: [],
                    today: [],
                    status: [],
                    topic: [],
                    batch: [],
                    learner: [],
                    recent: [],
                    errors: [],
                  },
                },
          ),
        );
      }
      if (!/^\/assets\/[\w.-]+$/.test(req.url)) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader(
        'Content-Type',
        req.url.endsWith('.js')
          ? 'text/javascript'
          : req.url.endsWith('.css')
            ? 'text/css'
            : 'image/png',
      );
      res.end(readFileSync(join(root, req.url)));
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    t.after(() => server.close());
    for (const width of [390, 1366]) {
      const profile = mkdtempSync('/tmp/brit-chrome-');
      t.after(() => rmSync(profile, { recursive: true, force: true, maxRetries: 3 }));
      const chrome = spawn(
        'google-chrome',
        [
          '--headless',
          '--disable-background-networking',
          '--no-first-run',
          '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
          '--user-data-dir=' + profile,
          '--remote-debugging-pipe',
        ],
        { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
      );
      let seq = 0,
        buffer = '';
      const pending = new Map();
      chrome.stdio[4].setEncoding('utf8').on('data', (chunk) => {
        buffer += chunk;
        while (buffer.includes('\0')) {
          const i = buffer.indexOf('\0');
          const msg = JSON.parse(buffer.slice(0, i));
          buffer = buffer.slice(i + 1);
          pending.get(msg.id)?.(msg);
        }
      });
      function call(method, params = {}, sessionId) {
        return new Promise((ok, fail) => {
          const id = ++seq;
          const timeout = setTimeout(() => fail(new Error(method + ' timeout')), 6000);
          pending.set(id, (msg) => {
            clearTimeout(timeout);
            pending.delete(id);
            msg.error ? fail(new Error(msg.error.message)) : ok(msg.result);
          });
          chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
        });
      }
      try {
        const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
        const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
        await call(
          'Emulation.setDeviceMetricsOverride',
          { width, height: 850, deviceScaleFactor: 1, mobile: width < 500 },
          sessionId,
        );
        await call(
          'Page.navigate',
          { url: 'http://127.0.0.1:' + server.address().port + route },
          sessionId,
        );
        let layout;
        for (let n = 0; n < 40; n++) {
          await new Promise((ok) => setTimeout(ok, 100));
          layout = (
            await call('Runtime.evaluate', { expression: 'document.body?.dataset.layout' }, sessionId)
          ).result.value;
          if (layout) break;
        }
        if (!layout)
          console.log(
            (
              await call(
                'Runtime.evaluate',
                { expression: 'document.body?.innerText.slice(0,130)' },
                sessionId,
              )
            ).result.value,
          );
        assert.equal(layout, 'fits', width + 'px ' + (layout || 'page missing'));
      } finally {
        const exit = new Promise((ok) => chrome.once('exit', ok));
        chrome.kill();
        await exit;
      }
    }
  });
