const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://127.0.0.1:5173/propuestas/?v=arroyo&still=1', { waitUntil: 'load', timeout: 30000 });
  await sleep(700);
  const data = await p.evaluate(() => {
    const sc = SOLAZ.scenes.find((s) => s.id === 'arroyo');
    const built = sc.build();
    const ctx = built.bg.getContext('2d');
    const d = ctx.getImageData(0, 0, 384, 216).data;
    const hist = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      hist.set(key, (hist.get(key) || 0) + 1);
    }
    const colors = [...hist.entries()].sort((a, b) => b[1] - a[1]);
    const hex = (k) => '#' + k.toString(16).padStart(6, '0');
    // save bg as dataURL
    return { url: built.bg.toDataURL(), n: colors.length, top: colors.slice(0, 40).map(([k, c]) => [hex(k), c]) };
  });
  fs.writeFileSync('/tmp/opencode/shots/bg-base.png', Buffer.from(data.url.split(',')[1], 'base64'));
  console.log(JSON.stringify({ n: data.n, top: data.top, errors }));
  await b.close();
})();
