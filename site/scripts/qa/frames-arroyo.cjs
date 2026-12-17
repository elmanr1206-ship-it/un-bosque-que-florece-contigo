const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const fs = require('fs');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('http://127.0.0.1:5173/propuestas/?v=arroyo&still=1', { waitUntil: 'load', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 500));
  const times = [0.6, 2.4, 4.2, 6.8, 9.6];
  const frames = await p.evaluate((ts) => {
    const sc = SOLAZ.scenes.find((s) => s.id === 'arroyo');
    const built = sc.build();
    const cv = SOLAZ.canvas(384, 216);
    const ctx = SOLAZ.ctx2d(cv);
    return ts.map((t) => {
      ctx.clearRect(0, 0, 384, 216);
      built.render(ctx, t, false);
      return cv.toDataURL('image/png');
    });
  }, times);
  times.forEach((t, i) => {
    const buf = Buffer.from(frames[i].split(',')[1], 'base64');
    fs.writeFileSync(`/tmp/opencode/shots/frame-arroyo-t${String(t).replace('.', '_')}.png`, buf);
  });
  console.log(JSON.stringify({ n: frames.length, errors }));
  await b.close();
})();
