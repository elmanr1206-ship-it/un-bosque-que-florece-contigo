const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:5173/propuestas/?v=arroyo&still=1', { waitUntil: 'load', timeout: 30000 });
  await sleep(900);
  const report = await p.evaluate(() => {
    const out = { count: 0, scenes: [], arroyo: null };
    const list = SOLAZ.scenes || [];
    out.count = list.length;
    for (const sc of list) {
      const r = { id: sc.id, ok: false, pixels: 0, animDiff: 0 };
      try {
        const built = sc.build();
        const cv = SOLAZ.canvas(384, 216);
        const ctx = SOLAZ.ctx2d(cv);
        ctx.clearRect(0, 0, 384, 216);
        built.render(ctx, 0, false);
        const a = ctx.getImageData(0, 0, 384, 216).data;
        for (let i = 3; i < a.length; i += 4) if (a[i] > 0) r.pixels++;
        ctx.clearRect(0, 0, 384, 216);
        built.render(ctx, 1.6, false);
        const c = ctx.getImageData(0, 0, 384, 216).data;
        let diff = 0;
        for (let i = 0; i < a.length; i += 4) if (a[i] !== c[i] || a[i + 1] !== c[i + 1] || a[i + 2] !== c[i + 2]) diff++;
        r.animDiff = diff;
        r.ok = true;
      } catch (e) { r.err = String(e); }
      out.scenes.push(r);
      if (sc.id === 'arroyo') out.arroyo = r;
    }
    return out;
  });
  await sleep(400);
  await p.screenshot({ path: '/tmp/opencode/shots/page-arroyo-ui.png' });
  // animated page (no still)
  await p.goto('http://127.0.0.1:5173/propuestas/?v=arroyo', { waitUntil: 'load', timeout: 30000 });
  await sleep(1400);
  await p.screenshot({ path: '/tmp/opencode/shots/page-arroyo-anim.png' });
  console.log(JSON.stringify({ report, errors }, null, 1));
  await b.close();
})();
