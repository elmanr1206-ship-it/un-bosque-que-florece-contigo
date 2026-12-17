// Mapa ASCII de tierra/agua del arroyo para ubicar flora y fauna.
const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:5173/propuestas/?v=arroyo&still=1', { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 400));
  const d = await p.evaluate(() => {
    const sc = SOLAZ.scenes.find((s) => s.id === 'arroyo');
    const built = sc.build();
    const W = 384, H = 216, SCX = built.SCX, SHW = built.SHW, gy = built.gy;
    const rows = [];
    for (let y = 120; y < H; y += 4) {
      let row = String(y).padStart(3, ' ') + ' ';
      for (let x = 0; x < W; x += 4) {
        const inWater = y >= 112 && Math.abs(x - SCX[y]) <= SHW[y] + 2;
        const land = y >= gy[x] + 1 && !inWater;
        row += land ? '.' : inWater ? '~' : '^';
      }
      rows.push(row);
    }
    return { rows, gy: Array.from(gy), scx: Array.from(SCX), shw: Array.from(SHW) };
  });
  console.log('     ' + Array.from({ length: 96 }, (_, i) => (i * 4) % 40 === 0 ? '|' : ' ').join(''));
  for (const r of d.rows) console.log(r);
  await b.close();
})();
