/* QA del HUD (isla de música): reposo idéntico a master, expansión, transición,
   controles, foco/teclado, reproducción, audio roto, reduced-motion y móvil/tablet.
   Uso: QA_BASE=http://127.0.0.1:5176/regalo/ node site/scripts/qa/qa-hud.cjs [--out DIR] */
const puppeteer = require(process.env.PUPPETEER_PATH || '/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = process.env.CHROME_PATH || '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const REPO_ROOT = require('path').resolve(__dirname, '../../..');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.QA_BASE || 'http://127.0.0.1:5176/regalo/';
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx >= 0 ? process.argv[outIdx + 1] : process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '/tmp/opencode/qa/ia3-hud';
const Q = 'still=1&fade=0&hora=14&epoca=brisa&clima=despejado';
fs.mkdirSync(OUT, { recursive: true });

function saveDataUrl(dataUrl, file) {
  const m = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  fs.writeFileSync(file, Buffer.from(m[1], 'base64'));
}

async function open(browser, { w = 1440, h = 810, reduced = false, query = Q, intercept } = {}) {
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  p.on('requestfailed', (r) => {
    if (/so-fine\.mp3/.test(r.url())) return;
    errors.push('reqfail: ' + r.url() + ' ' + (r.failure() && r.failure().errorText));
  });
  if (intercept) await intercept(p);
  if (reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await p.goto(BASE + '?' + query, { waitUntil: 'load', timeout: 30000 });
  await sleep(1300);
  return { p, errors };
}

async function islaCanvas(p, file) {
  const url = await p.evaluate(() => document.querySelector('.isla__lienzo').toDataURL('image/png'));
  if (file) saveDataUrl(url, file);
  return url;
}

async function islaElShot(p, file) {
  const el = await p.$('#isla');
  if (el) await el.screenshot({ path: file });
}

async function openExpanded(p) {
  await p.evaluate(() => window.REGALO.app.isla.expand());
  await sleep(520);
  await p.evaluate(() => window.REGALO.app.isla.expand());
  await sleep(60);
}

async function moveToCtl(p, ctl) {
  const box = await p.evaluate((c) => {
    const el = document.querySelector(`.isla__btn[data-ctl="${c}"], .isla__range[data-ctl="${c}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  }, ctl);
  if (!box) return null;
  await p.mouse.move(box.x, box.y);
  await sleep(160);
  return box;
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const rep = { out: OUT, errors: [], scenarios: {} };

  // 1) Reposo 1440x810: captura completa + canvas lógico
  {
    const { p, errors } = await open(browser);
    const info = await p.evaluate(() => ({ info: window.REGALO.app.info(), state: window.REGALO.app.state, text: document.body.innerText, scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight } }));
    await p.screenshot({ path: path.join(OUT, 'rest-1440.png') });
    await islaElShot(p, path.join(OUT, 'rest-isla.png'));
    await islaCanvas(p, path.join(OUT, 'rest-canvas.png'));
    rep.scenarios.rest = { info, text: info.text, scroll: info.scroll, errors };
    await p.close();
  }

  // 1b) Transición reposo -> expandido -> reposo (fotogramas intermedios)
  {
    const { p, errors } = await open(browser);
    const restUrl = await islaCanvas(p, path.join(OUT, 'trans-rest-canvas.png'));
    await p.evaluate(() => window.REGALO.app.isla.expand());
    const frames = [];
    for (const [name, wait] of [['t060', 60], ['t140', 80], ['t260', 120], ['t420', 160], ['settled', 300]]) {
      await sleep(wait);
      const url = await islaCanvas(p, path.join(OUT, `trans-${name}-canvas.png`));
      frames.push({ name, url });
      if (name === 't140') await islaElShot(p, path.join(OUT, 'trans-t140-isla.png'));
    }
    const settled = await islaCanvas(p, null);
    await islaElShot(p, path.join(OUT, 'trans-settled-isla.png'));
    await p.evaluate(() => window.REGALO.app.isla.collapse());
    await sleep(90);
    const colUrl = await islaCanvas(p, path.join(OUT, 'trans-collapse-t090-canvas.png'));
    await sleep(260);
    const col2Url = await islaCanvas(p, path.join(OUT, 'trans-collapse-t350-canvas.png'));
    await sleep(500);
    const backUrl = await islaCanvas(p, path.join(OUT, 'trans-back-canvas.png'));
    const uniq = new Set(frames.map((f) => f.url));
    rep.scenarios.transition = {
      frames: frames.map((f) => f.name),
      distinctDuringOpen: uniq.size,
      collapseChanged: colUrl !== settled && col2Url !== settled,
      backToRest: backUrl === restUrl,
      errors,
    };
    await p.close();
  }

  // 2) Expandido limpio y hovers
  {
    const { p, errors } = await open(browser);
    await p.screenshot({ path: path.join(OUT, 'rest-full-2.png') });
    await openExpanded(p);
    await islaCanvas(p, path.join(OUT, 'exp-canvas.png'));
    await islaElShot(p, path.join(OUT, 'exp-isla.png'));
    await p.screenshot({ path: path.join(OUT, 'exp-1440.png') });
    const st = await p.evaluate(() => ({ isla: window.REGALO.app.isla.status(), info: window.REGALO.app.info(), text: document.body.innerText }));
    for (const ctl of ['play', 'seek', 'vol']) {
      const box = await moveToCtl(p, ctl);
      await islaCanvas(p, path.join(OUT, `hover-${ctl}-canvas.png`));
      await islaElShot(p, path.join(OUT, `hover-${ctl}-isla.png`));
      rep.scenarios['box_' + ctl] = box;
    }
    rep.scenarios.expanded = { isla: st.isla, text: st.text, errors };
    await p.close();
  }

  // 3) Foco de teclado (play / seek / vol) sin doble contorno
  {
    const { p, errors } = await open(browser);
    await openExpanded(p);
    for (const ctl of ['play', 'seek', 'vol']) {
      const out = await p.evaluate((c) => {
        const el = document.querySelector(`.isla__btn[data-ctl="${c}"], .isla__range[data-ctl="${c}"]`);
        el.focus();
        const cs = getComputedStyle(el);
        return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, active: document.activeElement === el };
      }, ctl);
      await sleep(450);
      await p.evaluate(() => window.REGALO.app.isla.expand());
      await sleep(80);
      await islaCanvas(p, path.join(OUT, `focus-${ctl}-canvas.png`));
      await islaElShot(p, path.join(OUT, `focus-${ctl}-isla.png`));
      rep.scenarios['focus_' + ctl] = out;
    }
    rep.scenarios.focus = { errors };
    await p.close();
  }

  // 4) Reproduciendo: clic real en play
  {
    const { p, errors } = await open(browser);
    await openExpanded(p);
    const before = await p.evaluate(() => window.REGALO.app.isla.status());
    const box = await moveToCtl(p, 'play');
    await p.mouse.click(box.x, box.y);
    await sleep(900);
    const after = await p.evaluate(() => window.REGALO.app.isla.status());
    await p.evaluate(() => window.REGALO.app.isla.expand());
    await sleep(80);
    await islaCanvas(p, path.join(OUT, 'playing-canvas.png'));
    await islaElShot(p, path.join(OUT, 'playing-isla.png'));
    await p.screenshot({ path: path.join(OUT, 'playing-1440.png') });
    rep.scenarios.playing = { before, after, errors, active: await p.evaluate(() => document.activeElement && document.activeElement.dataset && document.activeElement.dataset.ctl) };
    await p.close();
  }

  // 5) Pausado
  {
    const { p, errors } = await open(browser);
    await openExpanded(p);
    const box = await moveToCtl(p, 'play');
    await p.mouse.click(box.x, box.y);
    await sleep(700);
    await p.mouse.click(box.x, box.y);
    await sleep(500);
    await p.evaluate(() => window.REGALO.app.isla.expand());
    await sleep(80);
    const st = await p.evaluate(() => ({ isla: window.REGALO.app.isla.status(), text: document.body.innerText, hasAudio: window.REGALO.app.isla.status().hasAudio }));
    await islaCanvas(p, path.join(OUT, 'paused-canvas.png'));
    rep.scenarios.paused = { isla: st.isla, errors };
    await p.close();
  }

  // 6) Audio roto (404 en so-fine.mp3)
  {
    const { p, errors } = await open(browser, {
      intercept: async (pg) => {
        await pg.setRequestInterception(true);
        pg.on('request', (req) => {
          if (/so-fine\.mp3/.test(req.url())) req.respond({ status: 404, body: 'no' });
          else req.continue();
        });
      },
    });
    await openExpanded(p);
    const box = await moveToCtl(p, 'play');
    await p.mouse.click(box.x, box.y);
    await sleep(600);
    await p.evaluate(() => window.REGALO.app.isla.expand());
    await sleep(80);
    const st = await p.evaluate(() => window.REGALO.app.isla.status());
    await islaCanvas(p, path.join(OUT, 'broken-canvas.png'));
    await islaElShot(p, path.join(OUT, 'broken-isla.png'));
    rep.scenarios.broken = { isla: st, errors };
    await p.close();
  }

  // 7) reduced-motion: expandido, playing, dos instantes idénticos
  {
    const { p, errors } = await open(browser, { reduced: true });
    const cfg = await p.evaluate(() => window.REGALO.app.cfg.reduced);
    await openExpanded(p);
    const box = await moveToCtl(p, 'play');
    await p.mouse.click(box.x, box.y);
    await sleep(1000);
    await p.evaluate(() => window.REGALO.app.isla.expand());
    await sleep(100);
    const s1 = await p.evaluate(() => ({
      isla: window.REGALO.app.isla.status(),
      state: window.REGALO.app.state,
      canvas: document.querySelector('.isla__lienzo').toDataURL('image/png'),
      css: {
        play: getComputedStyle(document.querySelector('.isla__btn[data-ctl="play"]')).outlineStyle,
      },
    }));
    saveDataUrl(s1.canvas, path.join(OUT, 'reduced-1-canvas.png'));
    await islaElShot(p, path.join(OUT, 'reduced-isla.png'));
    await sleep(650);
    await p.evaluate(() => window.REGALO.app.isla.expand());
    await sleep(50);
    const s2 = await p.evaluate(() => ({
      canvas: document.querySelector('.isla__lienzo').toDataURL('image/png'),
      isla: window.REGALO.app.isla.status(),
    }));
    saveDataUrl(s2.canvas, path.join(OUT, 'reduced-2-canvas.png'));
    rep.scenarios.reduced = {
      cfgReduced: cfg,
      stateSpeed: s1.state.speed,
      spinStable: s1.canvas === s2.canvas,
      playing: s1.isla.playing,
      fade: [s1.isla.fade, s2.isla.fade],
      css: s1.css,
      isla: { ...s1.isla, hasAudio: undefined, currentTime: undefined },
      errors,
    };
    await p.close();
  }

  // 8) Móvil 390x844 y tablet 768x1024 (reposo y expandido)
  for (const [name, w, h] of [['mobile', 390, 844], ['tablet', 768, 1024]]) {
    const { p, errors } = await open(browser, { w, h });
    const rest = await p.evaluate(() => {
      const r = document.getElementById('isla').getBoundingClientRect();
      return { scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight }, rect: { l: r.left, t: r.top, w: r.width, h: r.height }, info: window.REGALO.app.info() };
    });
    await p.screenshot({ path: path.join(OUT, `${name}-rest.png`) });
    await openExpanded(p);
    const exp = await p.evaluate(() => {
      const r = document.getElementById('isla').getBoundingClientRect();
      const c = document.querySelector('.isla__lienzo').getBoundingClientRect();
      return {
        scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight },
        root: { l: r.left, t: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom },
        canvas: { l: c.left, t: c.top, w: c.width, h: c.height },
        ctrls: [...document.querySelectorAll('.isla__btn, .isla__range')].map((el) => {
          const br = el.getBoundingClientRect();
          return { ctl: el.dataset.ctl, l: br.left, t: br.top, r: br.right, b: br.bottom, w: br.width, h: br.height, hidden: el.hidden };
        }),
        text: document.body.innerText,
        isla: window.REGALO.app.isla.status(),
      };
    });
    await islaCanvas(p, path.join(OUT, `${name}-exp-canvas.png`));
    await islaElShot(p, path.join(OUT, `${name}-exp-isla.png`));
    await p.screenshot({ path: path.join(OUT, `${name}-exp.png`) });
    rep.scenarios[name] = { rest, exp, errors };
    await p.close();
  }

  // 8b) Teclado: Tab recorre play → seek → vol, flechas ajustan y sin outline doble
  {
    const { p, errors } = await open(browser);
    await openExpanded(p);
    const visited = [];
    await p.keyboard.press('Tab');
    await sleep(80);
    visited.push(await p.evaluate(() => {
      const el = document.activeElement;
      return { ctl: el && el.dataset ? el.dataset.ctl : null, outline: el ? getComputedStyle(el).outlineStyle : null, label: el ? el.getAttribute('aria-label') : null };
    }));
    await p.keyboard.press('Tab');
    await sleep(80);
    const seekEl = await p.evaluate(() => {
      const el = document.activeElement;
      return { ctl: el && el.dataset ? el.dataset.ctl : null, outline: getComputedStyle(el).outlineStyle, before: Number(el.value), label: el.getAttribute('aria-label') };
    });
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    await sleep(60);
    const seekAfter = await p.evaluate(() => Number(document.activeElement.value));
    await p.keyboard.press('Tab');
    await sleep(80);
    const volEl = await p.evaluate(() => {
      const el = document.activeElement;
      return { ctl: el && el.dataset ? el.dataset.ctl : null, outline: getComputedStyle(el).outlineStyle, before: Number(el.value), label: el.getAttribute('aria-label') };
    });
    await p.keyboard.press('ArrowLeft');
    await sleep(60);
    const volAfter = await p.evaluate(() => Number(document.activeElement.value));
    await p.evaluate(() => window.REGALO.app.isla.expand());
    await sleep(80);
    await islaCanvas(p, path.join(OUT, 'keyboard-focus-canvas.png'));
    await islaElShot(p, path.join(OUT, 'keyboard-focus-isla.png'));
    rep.scenarios.keyboard = { visited, seek: { ...seekEl, after: seekAfter }, vol: { ...volEl, after: volAfter }, errors };
    await p.close();
  }

  // 9) Reposo byte a byte contra master (isla.js de b23997b interceptado)
  try {
    const gitShow = (rev) => require('child_process').execSync(`git -C "${REPO_ROOT}" show ${rev}:site/regalo/isla.js`, { encoding: 'utf8' });
    const master = gitShow('b23997b');
    const revert = gitShow('f71bfdf');
    const { p } = await open(browser, {
      intercept: async (pg) => {
        await pg.setRequestInterception(true);
        pg.on('request', (req) => {
          if (/\/regalo\/isla\.js(\?|$)/.test(req.url())) req.respond({ status: 200, contentType: 'application/javascript', body: master });
          else req.continue();
        });
      },
    });
    const a = await p.evaluate(() => document.querySelector('.isla__lienzo').toDataURL('image/png'));
    await p.close();
    const { p: p2 } = await open(browser, {
      intercept: async (pg) => {
        await pg.setRequestInterception(true);
        pg.on('request', (req) => {
          if (/\/regalo\/isla\.js(\?|$)/.test(req.url())) req.respond({ status: 200, contentType: 'application/javascript', body: revert });
          else req.continue();
        });
      },
    });
    const a2 = await p2.evaluate(() => document.querySelector('.isla__lienzo').toDataURL('image/png'));
    await p2.close();
    const cur = await open(browser);
    const b = await cur.p.evaluate(() => document.querySelector('.isla__lienzo').toDataURL('image/png'));
    rep.scenarios.restVsMaster = { identical: a === b, identicalRevert: a2 === b, masterEqualsRevert: a === a2, len: [a.length, b.length] };
    saveDataUrl(a, path.join(OUT, 'rest-master-canvas.png'));
    saveDataUrl(b, path.join(OUT, 'rest-current-canvas.png'));
    await cur.p.close();
  } catch (e) {
    rep.scenarios.restVsMaster = { error: String(e && e.message || e) };
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(rep, null, 2));
  console.log(JSON.stringify(rep, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
