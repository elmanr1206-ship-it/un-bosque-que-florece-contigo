const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('http://127.0.0.1:5173/propuestas/?v=arroyo&still=1', { waitUntil: 'load', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 500));
  const res = await p.evaluate(() => {
    const sc = SOLAZ.scenes.find((s) => s.id === 'arroyo');
    const t0 = performance.now();
    const built = sc.build();
    const buildMs = performance.now() - t0;
    const cv = SOLAZ.canvas(384, 216);
    const ctx = SOLAZ.ctx2d(cv);
    // warm up
    for (let i = 0; i < 5; i++) { ctx.clearRect(0, 0, 384, 216); built.render(ctx, i * 0.0417, false); }
    const N = 90;
    const t1 = performance.now();
    for (let i = 0; i < N; i++) {
      ctx.clearRect(0, 0, 384, 216);
      built.render(ctx, i * 0.0417, false);
    }
    const renderMs = (performance.now() - t1) / N;
    // still
    const t2 = performance.now();
    for (let i = 0; i < 10; i++) { ctx.clearRect(0, 0, 384, 216); built.render(ctx, 4.2, true); }
    const stillMs = (performance.now() - t2) / 10;
    return { buildMs, renderMs, stillMs };
  });
  console.log(JSON.stringify({ res, errors }));
  await b.close();
})();
