/* QA de T-19 · El camino de los girasoles.
   Uso: node qa-camino.cjs [--out DIR] [--perf] [--mobile] [--reduced] [--quick]
   Recorre las 5 pistas (setas, arroyo, ardilla, ciervo, jardin), abre la carta
   (carta=1), comprueba still determinista, reduced (speed=0), sin scroll en
   1440×810, 390×844 y 768×1024, y mide rendimiento. Informa por stdout y
   termina con código 1 si algo falla. */
const puppeteer = require('/home/rpalencia/.local/lib/node_modules/capture-website-cli/node_modules/puppeteer');
const CHROME = '/home/rpalencia/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const fs = require('fs');
const crypto = require('crypto');

const args = process.argv.slice(2);
const has = (k) => args.includes(k);
const outIdx = args.indexOf('--out');
const outDir = outIdx >= 0 ? args[outIdx + 1] : '/tmp/opencode/qa/camino';
fs.mkdirSync(outDir, { recursive: true });

const BASE = process.env.QA_BASE || 'http://127.0.0.1:5176/regalo/';
const STILL = 'still=1&fade=0&hora=14&epoca=brisa&clima=despejado';
const url = (extra) => BASE + '?' + STILL + (extra ? '&' + extra : '');

const PISTAS = [
  { id: 'setas', x: 96, y: 176, gesto: 'tap' },
  { id: 'arroyo', x: 190, y: 170, gesto: 'drag' },
  { id: 'ardilla', x: 81, y: 126, gesto: 'hold' },
  { id: 'ciervo', x: 163, y: 116, gesto: 'hold' },
  { id: 'jardin', x: 288, y: 180, gesto: 'tap' },
];

const VISTAS = [
  { nombre: '1440x810', w: 1440, h: 810 },
  { nombre: '390x844', w: 390, h: 844 },
  { nombre: '768x1024', w: 768, h: 1024 },
];

const fallos = [];
const notas = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function anota(linea) {
  notas.push(linea);
  process.stdout.write(linea + '\n');
}

function falla(linea) {
  fallos.push(linea);
  process.stdout.write('FALLO: ' + linea + '\n');
}

function ignoraError(texto) {
  return /so-fine\.mp3|ERR_ABORTED|favicon/i.test(texto);
}

async function nuevaPagina(browser, { w, h, reduced = false } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const errores = [];
  page.on('pageerror', (e) => errores.push('pageerror: ' + String(e && e.message ? e.message : e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errores.push('console: ' + m.text());
  });
  page.on('requestfailed', (r) => {
    const t = r.failure() ? r.failure().errorText : '';
    if (!ignoraError(r.url() + ' ' + t)) errores.push('request: ' + r.url() + ' ' + t);
  });
  if (reduced) {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  }
  page.__errores = errores;
  return page;
}

async function listo(page) {
  await page.waitForFunction(
    () => !!(window.REGALO && window.REGALO.app && window.REGALO.camino && window.REGALO.camino.state),
    { timeout: 15000 },
  );
}

async function sinScroll(page, etiqueta) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    sh: document.documentElement.scrollHeight,
    iw: window.innerWidth,
    ih: window.innerHeight,
  }));
  if (m.sw > m.iw + 1 || m.sh > m.ih + 1) {
    falla(etiqueta + ': scroll ' + m.sw + 'x' + m.sh + ' > ' + m.iw + 'x' + m.ih);
  }
  return m;
}

function limpiaErrores(page, etiqueta) {
  const vivos = (page.__errores || []).filter((e) => !ignoraError(e));
  if (vivos.length) falla(etiqueta + ': errores ' + vivos.join(' | '));
  page.__errores = [];
}

async function foto(page, nombre) {
  const ruta = outDir + '/' + nombre + '.png';
  await page.screenshot({ path: ruta });
  return ruta;
}

async function geometria(page) {
  return page.evaluate(() => {
    const i = window.REGALO.app.info();
    return { fit: i.fit, artL: i.artL, artT: i.artT };
  });
}

function cliente(g, lx, ly) {
  return { x: g.artL + lx * g.fit, y: g.artT + ly * g.fit };
}

async function estado(page) {
  return page.evaluate(() => window.REGALO.camino.state());
}

/* ---------- carril: cada etapa del camino con ?camino=N ---------- */
async function carril(browser, w, h, etiqueta) {
  for (let n = 0; n <= 5; n++) {
    const page = await nuevaPagina(browser, { w, h });
    await page.goto(url('camino=' + n), { waitUntil: 'load' });
    await listo(page);
    await sleep(120);
    const s = await estado(page);
    if (s.etapa !== n) falla(etiqueta + ' camino=' + n + ': etapa ' + s.etapa);
    if (n === 0 && s.pista) falla(etiqueta + ': pista visible en reposo');
    if (n === 5 && !s.sobre.visible) falla(etiqueta + ': sobre oculto en etapa 5');
    const cam = await page.evaluate(() => window.REGALO.app.info().camino);
    if (!cam || typeof cam.zoom !== 'number') falla(etiqueta + ' camino=' + n + ': cámara ausente');
    // la cámara solo empuja durante un momento o en el final; en reposo queda base
    if (n === 5) {
      if (!cam.activa || cam.zoom <= 1) falla(etiqueta + ' camino=5: cámara final inactiva');
    } else if (cam.activa) {
      falla(etiqueta + ' camino=' + n + ': cámara activa sin momento');
    }
    await foto(page, etiqueta + '-camino-' + n);
    await sinScroll(page, etiqueta + ' camino=' + n);
    limpiaErrores(page, etiqueta + ' camino=' + n);
    await page.close();
  }

  // la carta preseteada se abre, se lee y se cierra con Escape
  const page = await nuevaPagina(browser, { w, h });
  await page.goto(url('camino=5&carta=1'), { waitUntil: 'load' });
  await listo(page);
  await sleep(150);
  const abierta = await page.evaluate(() => {
    const el = document.querySelector('.carta');
    return !!el && !el.hidden;
  });
  if (!abierta) falla(etiqueta + ': carta=1 no abrió el diálogo');
  const s1 = await estado(page);
  if (!s1.carta) falla(etiqueta + ': estado.carta falso con carta=1');
  await foto(page, etiqueta + '-carta');
  await sinScroll(page, etiqueta + ' carta=1');
  await page.keyboard.press('Escape');
  await sleep(120);
  const cerrada = await page.evaluate(() => {
    const el = document.querySelector('.carta');
    return !!el && el.hidden;
  });
  if (!cerrada) falla(etiqueta + ': Escape no cerró la carta');
  const s2 = await estado(page);
  if (s2.carta) falla(etiqueta + ': estado.carta sigue abierto tras Escape');
  limpiaErrores(page, etiqueta + ' carta=1');
  await page.close();
}

/* ---------- gestos: las cinco pistas en orden, en vivo ---------- */
async function gestos(browser, w, h) {
  const etiqueta = 'gestos';
  const page = await nuevaPagina(browser, { w, h });
  await page.goto(BASE + '?fade=0&hora=14&epoca=brisa&clima=despejado', { waitUntil: 'load' });
  await listo(page);
  await sleep(200);
  const g = await geometria(page);

  for (let i = 0; i < PISTAS.length; i++) {
    const p = PISTAS[i];
    const c = cliente(g, p.x, p.y);
    if (p.gesto === 'tap') {
      await page.mouse.click(c.x, c.y);
    } else if (p.gesto === 'drag') {
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      await sleep(80);
      const destino = cliente(g, p.x + 46, p.y);
      await page.mouse.move(destino.x, destino.y, { steps: 8 });
      await sleep(80);
      await page.mouse.up();
    } else {
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      await sleep(1500);
      await page.mouse.up();
    }
    try {
      await page.waitForFunction((n) => window.REGALO.camino.state().etapa >= n, { timeout: 9000 }, i + 1);
      await page.waitForFunction(() => !window.REGALO.camino.state().momento, { timeout: 12000 });
    } catch (e) {
      falla(etiqueta + ': ' + p.id + ' no completó (' + String(e && e.message ? e.message : e) + ')');
      break;
    }
    await foto(page, etiqueta + '-pista-' + (i + 1) + '-' + p.id);
    anota(etiqueta + ': ' + p.id + ' completada');
  }

  const s = await estado(page);
  if (s.etapa !== 5 || !s.sobre.visible) falla(etiqueta + ': final incompleto (etapa ' + s.etapa + ')');

  if (s.sobre.visible) {
    const c = cliente(g, 318, 190);
    await page.mouse.click(c.x, c.y);
    await sleep(200);
    const cart = await page.evaluate(() => {
      const el = document.querySelector('.carta');
      return { open: !!el && !el.hidden, texto: el ? el.textContent : '' };
    });
    if (!cart.open) falla(etiqueta + ': clic en el sobre no abrió la carta');
    if (!/Mariana/.test(cart.texto)) falla(etiqueta + ': la carta no saluda a Mariana');
    await foto(page, etiqueta + '-sobre-carta');
    await page.keyboard.press('Escape');
    await sleep(150);
    const cerrado = await page.evaluate(() => window.REGALO.camino.state().carta);
    if (cerrado) falla(etiqueta + ': la carta no cerró con Escape');
  }
  await sinScroll(page, etiqueta);
  limpiaErrores(page, etiqueta);
  await page.close();
}

/* ---------- reduced / still / móvil / perf ---------- */
async function reduced(browser) {
  const page = await nuevaPagina(browser, { w: 1440, h: 810, reduced: true });
  await page.goto(url('camino=1'), { waitUntil: 'load' });
  await listo(page);
  await sleep(150);
  const m = await page.evaluate(() => ({
    reduced: window.REGALO.app.cfg.reduced,
    speed: window.REGALO.app.state.speed,
  }));
  if (m.reduced !== true) falla('reduced: cfg.reduced falso');
  if (m.speed !== 0) falla('reduced: speed=' + m.speed);
  await foto(page, 'reduced-1440x810');
  await sinScroll(page, 'reduced');
  limpiaErrores(page, 'reduced');
  await page.close();
}

async function stillDeterminista(browser) {
  const hash = async () => {
    const page = await nuevaPagina(browser, { w: 1440, h: 810 });
    await page.goto(url('camino=5'), { waitUntil: 'load' });
    await listo(page);
    await sleep(250);
    const buf = await page.screenshot();
    const t = await page.evaluate(() => window.REGALO.app.t);
    if (t !== 4.2) falla('still: t=' + t + ' (esperado 4.2)');
    limpiaErrores(page, 'still');
    await page.close();
    return crypto.createHash('sha1').update(buf).digest('hex');
  };
  const a = await hash();
  const b = await hash();
  if (a !== b) falla('still: capturas distintas ' + a.slice(0, 10) + ' vs ' + b.slice(0, 10));
  else anota('still determinista: ' + a.slice(0, 10));
}

async function movil(browser, vista) {
  const page = await nuevaPagina(browser, { w: vista.w, h: vista.h });
  await page.goto(url('camino=5&carta=1'), { waitUntil: 'load' });
  await listo(page);
  await sleep(200);
  await foto(page, 'movil-' + vista.nombre);
  await sinScroll(page, 'movil ' + vista.nombre);
  const papel = await page.evaluate(() => {
    const el = document.querySelector('.carta__papel');
    return el ? el.getBoundingClientRect().height : 0;
  });
  if (!papel) falla('movil ' + vista.nombre + ': carta no abierta');
  if (papel >= vista.h) falla('movil ' + vista.nombre + ': papel no cabe');
  limpiaErrores(page, 'movil ' + vista.nombre);
  await page.close();
}

async function rendimiento(browser) {
  const page = await nuevaPagina(browser, { w: 1440, h: 810 });
  await page.goto(BASE + '?fade=0&hora=14&epoca=brisa&clima=despejado&camino=5', { waitUntil: 'load' });
  await listo(page);
  await sleep(300);
  await page.evaluate(() => window.REGALO.app.resetPerf());
  await sleep(4000);
  const perf = await page.evaluate(() => window.REGALO.app.perf());
  anota('perf 1440x810: frames=' + perf.frames + ' avgDrawMs=' + perf.avgDrawMs.toFixed(2));
  if (perf.frames < 40) falla('perf: solo ' + perf.frames + ' frames en 4 s');
  if (perf.avgDrawMs > 8) falla('perf: avgDrawMs ' + perf.avgDrawMs.toFixed(2) + ' > 8');
  limpiaErrores(page, 'perf');
  await page.close();
  return perf;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'],
  });
  const resumen = { out: outDir, base: BASE, fallos, notas };
  try {
    await carril(browser, 1440, 810, 'carril');
    if (!has('--quick')) await gestos(browser, 1440, 810);
    if (!has('--quick') || has('--reduced')) await reduced(browser);
    if (!has('--quick')) await stillDeterminista(browser);
    if (!has('--quick') || has('--mobile')) {
      for (const v of VISTAS.slice(1)) await movil(browser, v);
    }
    if (!has('--quick') || has('--perf')) resumen.perf = await rendimiento(browser);
  } catch (e) {
    falla('excepción: ' + String(e && e.stack ? e.stack : e));
  } finally {
    await browser.close();
  }
  if (fallos.length) {
    process.stdout.write('QA camino: ' + fallos.length + ' fallo(s)\n');
    process.exitCode = 1;
  } else {
    process.stdout.write('QA camino: todo en orden (' + notas.length + ' comprobaciones)\n');
  }
  process.stdout.write(JSON.stringify(resumen, null, 2) + '\n');
})();
