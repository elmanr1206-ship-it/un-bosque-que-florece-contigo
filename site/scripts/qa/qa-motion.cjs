/* Prueba explícita de animación de «Un bosque que florece contigo».
   Mantiene la hora fija llamando a REGALO.mundo.setHour (sin ?still ni ?pinned,
   que congelarían la simulación de vida) y captura el lienzo visible en dos
   instantes t y t+Δ. Mide píxeles cambiados por región lógica (pájaros, ciervo,
   ardilla, zorro, flores, agua…) y guarda los fotogramas como evidencia.

   Uso:
     QA_BASE=http://127.0.0.1:5176/regalo/ node site/scripts/qa/qa-motion.cjs --out DIR
*/
const puppeteer = require(process.env.PUPPETEER_PATH || '/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = process.env.CHROME_PATH || '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BASE = process.env.QA_BASE || 'http://127.0.0.1:5176/regalo/';
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const OUT = outIdx >= 0 ? args[outIdx + 1] : '/tmp/opencode/qa/ia3-motion';
fs.mkdirSync(OUT, { recursive: true });

/* Regiones en coordenadas del lienzo lógico 384×216. */
const REGIONS = {
  cielo_pajaros: [236, 36, 358, 70],
  ciervo: [142, 94, 178, 127],
  ciervo_figura: [150, 102, 168, 120],
  ardilla: [68, 112, 100, 142],
  ardilla_figura: [76, 120, 88, 136],
  tronco: [26, 120, 114, 150],
  flores: [238, 120, 351, 201],
  arroyo_medio: [160, 158, 226, 196],
  arroyo_bajo: [104, 194, 236, 216],
  zorro: [214, 120, 374, 158],
  pantalla: [0, 0, 384, 216],
};

function saveDataUrl(dataUrl, file) {
  const m = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error('dataURL inválida para ' + file);
  fs.writeFileSync(file, Buffer.from(m[1], 'base64'));
}

async function open(browser, query, w = 1440, h = 810) {
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  p.on('requestfailed', (r) => {
    const u = r.url();
    if (!/so-fine\.mp3/.test(u)) errors.push('reqfail: ' + u + ' ' + (r.failure() && r.failure().errorText));
  });
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await p.goto(BASE + '?' + query, { waitUntil: 'load', timeout: 30000 });
  await sleep(1400);
  return { p, errors };
}

/* Fija la hora sin tocar cfg.pinned: la simulación de vida sigue a speed=1 y
   la luz no deriva durante la ventana de observación. */
async function holdHour(p, hour) {
  await p.evaluate((h) => {
    if (window.__qaHourHold) clearInterval(window.__qaHourHold);
    window.REGALO.mundo.setHour(h);
    window.__qaHourHold = setInterval(() => window.REGALO.mundo.setHour(h), 40);
  }, hour);
  await sleep(150);
}

async function releaseHour(p) {
  await p.evaluate(() => {
    if (window.__qaHourHold) clearInterval(window.__qaHourHold);
    window.__qaHourHold = null;
  });
}

async function grab(p, file) {
  const g = await p.evaluate(() => {
    const c = document.getElementById('bosque');
    const snap = window.REGALO.app.state;
    const info = window.REGALO.app.info();
    return {
      url: c.toDataURL('image/png'),
      t: snap.t,
      hour: snap.hour,
      speed: snap.speed,
      wind: snap.wind,
      rain: snap.rain,
      fog: snap.fog,
      screenW: c.width,
      screenH: c.height,
      info: { artW: info.artW, artH: info.artH, screenW: info.screenW, screenH: info.screenH },
      vida: window.REGALO.vida.state(),
    };
  });
  if (file) saveDataUrl(g.url, path.join(OUT, file));
  delete g.url;
  return g;
}

async function markA(p) {
  await p.evaluate(() => {
    const c = document.getElementById('bosque');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height);
    window.__qaA = { data: new Uint8ClampedArray(d.data), w: c.width, h: c.height };
  });
}

/* Compara el fotograma actual con la marca previa por región lógica; la
   correspondencia a píxeles físicos usa el tamaño real del lienzo visible. */
async function diffRegions(p, regionNames) {
  return p.evaluate(
    (names, regs) => {
      const c = document.getElementById('bosque');
      const ctx = c.getContext('2d');
      const b = ctx.getImageData(0, 0, c.width, c.height).data;
      const a = window.__qaA.data;
      const W = c.width;
      const H = c.height;
      const sx = W / 384;
      const sy = H / 216;
      const out = {};
      for (const name of names) {
        const [x0, y0, x1, y1] = regs[name];
        const px0 = Math.max(0, Math.floor(x0 * sx));
        const py0 = Math.max(0, Math.floor(y0 * sy));
        const px1 = Math.min(W, Math.ceil(x1 * sx));
        const py1 = Math.min(H, Math.ceil(y1 * sy));
        let changed = 0;
        let sum = 0;
        let maxd = 0;
        let minx = W, miny = H, maxx = -1, maxy = -1;
        for (let y = py0; y < py1; y++) {
          for (let x = px0; x < px1; x++) {
            const i = (y * W + x) * 4;
            const d =
              Math.abs(a[i] - b[i]) +
              Math.abs(a[i + 1] - b[i + 1]) +
              Math.abs(a[i + 2] - b[i + 2]);
            if (d > 12) {
              changed++;
              if (x < minx) minx = x;
              if (x > maxx) maxx = x;
              if (y < miny) miny = y;
              if (y > maxy) maxy = y;
            }
            sum += d;
            if (d > maxd) maxd = d;
          }
        }
        const total = (py1 - py0) * (px1 - px0);
        out[name] = {
          changed,
          total,
          pct: total ? +((100 * changed) / total).toFixed(2) : 0,
          meanDelta: total ? +(sum / total / 3).toFixed(2) : 0,
          maxd,
          bboxPhysical: maxx >= 0 ? [minx, miny, maxx, maxy] : null,
          bboxLogical:
            maxx >= 0
              ? [Math.floor(minx / sx), Math.floor(miny / sy), Math.ceil(maxx / sx), Math.ceil(maxy / sy)]
              : null,
        };
      }
      const nd = new Uint8ClampedArray(b);
      window.__qaA.data = nd;
      return out;
    },
    regionNames,
    REGIONS
  );
}

function summarizeVida(v) {
  return {
    fox: v.fox && { active: v.fox.active, x: Math.round(v.fox.x), dir: v.fox.dir, t: +(v.fox.t || 0).toFixed(2) },
    snail: v.snail && { x: Math.round(v.snail.x), y: Math.round(v.snail.y), hide: +v.snail.hide.toFixed(2) },
    frog: v.frog && { x: Math.round(v.frog.x), y: Math.round(v.frog.y), jumping: !!v.frog.jumping },
    fish: (v.fish || []).map((f) => ({ x: Math.round(f.x), y: Math.round(f.y), dart: +(f.dart || 0).toFixed(2) })),
    morpho: v.morpho && { active: !!v.morpho.active, x: Math.round(v.morpho.x), y: Math.round(v.morpho.y) },
    hum: v.hum && { active: !!v.hum.active, x: Math.round(v.hum.x), y: Math.round(v.hum.y) },
    flowersOpen: (v.flowers || []).map((f) => +Number(f.open).toFixed(2)),
    flies: (v.flies || []).length,
    flyState: v.flyState && { turn: +v.flyState.turn.toFixed(2), dance: v.flyState.dance },
    ringsOn: v.ringsOn,
    sporesOn: v.sporesOn,
    fallersOn: v.fallersOn,
  };
}

function changesBetween(s0, s1) {
  const out = {};
  for (const k of Object.keys(s0)) {
    if (JSON.stringify(s0[k]) !== JSON.stringify(s1[k])) out[k] = { before: s0[k], after: s1[k] };
  }
  return out;
}

async function waitForT(p, minT, timeoutMs) {
  const t0 = Date.now();
  for (;;) {
    const t = await p.evaluate(() => window.REGALO.app.state.t);
    if (t >= minT) return t;
    if (Date.now() - t0 > timeoutMs) return t;
    await sleep(200);
  }
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const report = { base: BASE, out: OUT, day: null, birds: null, dusk: null, errors: [] };

  // ---------- Día (hora fija 14): flores, agua, fauna y polen ----------
  {
    const { p, errors } = await open(browser, 'fade=0&hora=14&epoca=brisa&clima=despejado');
    await holdHour(p, 14);
    await sleep(350);
    await markA(p);
    const a = await grab(p, 'day-t0.png');
    await sleep(1200);
    const b = await grab(p, 'day-t1.png');
    const diff = await diffRegions(p, [
      'cielo_pajaros',
      'ciervo',
      'ciervo_figura',
      'ardilla',
      'ardilla_figura',
      'tronco',
      'flores',
      'arroyo_medio',
      'arroyo_bajo',
      'pantalla',
    ]);
    const s0 = summarizeVida(a.vida);
    const s1 = summarizeVida(b.vida);
    report.day = {
      query: 'fade=0&hora=14&epoca=brisa&clima=despejado',
      t0: +a.t.toFixed(2),
      t1: +b.t.toFixed(2),
      dt: +(b.t - a.t).toFixed(2),
      speed: a.speed,
      hour: [+a.hour.toFixed(3), +b.hour.toFixed(3)],
      screen: [a.screenW, a.screenH],
      wind: +a.wind.toFixed(2),
      diff,
      stateChanges: changesBetween(s0, s1),
      state0: s0,
      state1: s1,
      errors,
    };
    report.errors.push(...errors.map((e) => 'day: ' + e));
    await releaseHour(p);
    await p.close();
  }

  // ---------- Pájaros: cruzan la abertura en t∈[31.5, 36.7] (ciclo de 46 s);
  // antes de t≈31.5 quedan fuera de la máscara de cielo y no se dibujan ----------
  {
    const { p, errors } = await open(browser, 'fade=0&hora=14&epoca=brisa&clima=despejado');
    await holdHour(p, 14);
    const tStart = await waitForT(p, 32.2, 45000);
    await sleep(350);
    await markA(p);
    const a = await grab(p, 'birds-t0.png');
    await sleep(1300);
    const b = await grab(p, 'birds-t1.png');
    const diff = await diffRegions(p, ['cielo_pajaros', 'pantalla']);
    report.birds = {
      t0: +a.t.toFixed(2),
      t1: +b.t.toFixed(2),
      dt: +(b.t - a.t).toFixed(2),
      waitedFrom: +tStart.toFixed(2),
      diff: diff.cielo_pajaros,
      full: diff.pantalla,
      errors,
    };
    report.errors.push(...errors.map((e) => 'birds: ' + e));
    await releaseHour(p);
    await p.close();
  }

  // ---------- Atardecer (hora fija 19): zorro que sale a trotar.
  // nightAt(h) sólo pasa de 0 a partir de 18.5; con h=18 el criterio dusk
  // (night>0.02) nunca se cumple. A las 19 h night≈0.156 y h<19.7. ----------
  {
    const { p, errors } = await open(browser, 'fade=0&hora=19&epoca=remanso&clima=despejado');
    await holdHour(p, 19);
    const t0 = Date.now();
    let active = false;
    let snap0 = null;
    while (Date.now() - t0 < 42000) {
      const st = await p.evaluate(() => {
        const s = window.REGALO.app.state;
        const v = window.REGALO.vida.state();
        return {
          hour: s.hour,
          night: s.night,
          wind: s.wind,
          rain: s.rain,
          fog: s.fog,
          speed: s.speed,
          fox: { active: v.fox.active, idle: v.fox.idle, done: v.fox.done, x: v.fox.x },
        };
      });
      if (!snap0) snap0 = st;
      if (st.fox.active) {
        active = true;
        snap0 = st;
        break;
      }
      await sleep(400);
    }
    let dusk = { foxBecameActive: active, waitMs: Date.now() - t0, snapAtStart: snap0, errors };
    if (active) {
      await sleep(450);
      await markA(p);
      const a = await grab(p, 'fox-t0.png');
      await sleep(900);
      const b = await grab(p, 'fox-t1.png');
      const diff = await diffRegions(p, ['zorro', 'flores', 'arroyo_medio', 'arroyo_bajo', 'pantalla']);
      const s0 = summarizeVida(a.vida);
      const s1 = summarizeVida(b.vida);
      dusk = {
        ...dusk,
        t0: +a.t.toFixed(2),
        t1: +b.t.toFixed(2),
        dt: +(b.t - a.t).toFixed(2),
        diff,
        stateChanges: changesBetween(s0, s1),
        state0: s0,
        state1: s1,
      };
    }
    report.dusk = dusk;
    report.errors.push(...errors.map((e) => 'dusk: ' + e));
    await releaseHour(p);
    await p.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'motion.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
