const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fs = require('fs');
(async () => {
  const q = process.argv[2] || 'still=1&fade=0&hora=14&epoca=brisa&clima=despejado';
  const out = process.argv[3] || '/tmp/opencode/shots/regalo-test.png';
  const w = Number(process.argv[4] || 1440), h = Number(process.argv[5] || 810);
  const wait = Number(process.argv[6] || 1500);
  fs.mkdirSync('/tmp/opencode/shots', { recursive: true });
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('requestfailed', (r) => errors.push('reqfail: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:5173/regalo/?${q}`, { waitUntil: 'load', timeout: 30000 });
  await sleep(wait);
  const info = await p.evaluate(() => {
    const a = window.REGALO && window.REGALO.app;
    if (!a) return { noApp: true, keys: Object.keys(window.REGALO || {}) };
    return { state: a.state, info: a.info(), perf: a.perf(), title: document.title, text: document.body.innerText };
  });
  await p.screenshot({ path: out });
  console.log(JSON.stringify({ errors, info }, null, 1));
  await b.close();
})();
