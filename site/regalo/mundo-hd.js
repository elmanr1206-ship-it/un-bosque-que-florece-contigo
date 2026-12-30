/* El claro · vida de los detalles en alta resolución y secretos del bosque.
   Incluye: constelaciones reales de Géminis y Piscis, piedra M+R con las 5
   chispas de progreso y la 6.ª carta oculta («Mar»), llave secreta del Arcón
   (piedra → farol → cofre), arranque musical al abrir la 1.ª carta, sinestesia
   con la música, salpicaduras de aguacero, arcoíris pixel-art tras la lluvia,
   barquito que se mece con las ondas del agua y reflejo nocturno de la
   estrella fugaz en el arroyo. Determinista y sin texto en reposo. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const TAU = Math.PI * 2;
  const CARTAS_KEY = 'regalo.cartas.v1';
  const CARTAS_BASE = ['piedra', 'cofre', 'picnic', 'bote', 'botella'];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function bay(x, y) {
    return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- cielo: estrellas, Géminis y Piscis (coordenadas 384×216) ---------- */
  const ESTRELLAS = [];
  const rs = rng(0x5eed20);
  for (let i = 0; i < 56; i++) {
    ESTRELLAS.push({
      x: 250 + rs() * 84,
      y: 3 + rs() * 90,
      r: 0.5 + rs() * 1.2,
      sp: 0.5 + rs() * 1.7,
      ph: rs() * TAU,
      a: 0.35 + rs() * 0.65,
    });
  }

  const GEMINIS_ESTRELLAS = [
    { ra: 93.7194, dec: 22.5068, s: 0.75 },
    { ra: 95.7401, dec: 22.5136, s: 0.75 },
    { ra: 100.983, dec: 25.1311, s: 0.85 },
    { ra: 107.7849, dec: 30.2452, s: 0.7 },
    { ra: 113.6494, dec: 31.8883, s: 1.15 },
    { ra: 116.329, dec: 28.0262, s: 1.2 },
    { ra: 113.9806, dec: 26.8957, s: 0.7 },
    { ra: 110.0307, dec: 21.9823, s: 0.85 },
    { ra: 106.0272, dec: 20.5703, s: 0.8 },
    { ra: 99.4279, dec: 16.3993, s: 0.95 },
    { ra: 101.3224, dec: 12.8956, s: 0.75 },
    { ra: 109.5232, dec: 16.5404, s: 0.75 },
  ];
  const GEMINIS_EDGES = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5],
    [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [7, 11],
  ];

  const PISCES_ESTRELLAS = [
    { ra: 18.4373, dec: 24.5837, s: 0.8 },
    { ra: 17.9152, dec: 30.0896, s: 0.85 },
    { ra: 19.8666, dec: 27.2641, s: 0.8 },
    { ra: 17.8634, dec: 21.0347, s: 0.75 },
    { ra: 22.8709, dec: 15.3458, s: 0.75 },
    { ra: 26.3485, dec: 9.1577, s: 0.75 },
    { ra: 30.5118, dec: 2.7638, s: 1.05 },
    { ra: 28.389, dec: 3.1875, s: 0.7 },
    { ra: 25.3579, dec: 5.4876, s: 0.75 },
    { ra: 22.5463, dec: 6.1438, s: 0.75 },
    { ra: 18.4329, dec: 7.5754, s: 0.75 },
    { ra: 15.7359, dec: 7.8901, s: 0.75 },
    { ra: 12.1706, dec: 7.5851, s: 0.75 },
    { ra: -0.1721, dec: 6.8633, s: 0.7 },
    { ra: -5.0123, dec: 5.6263, s: 0.7 },
    { ra: -8.0079, dec: 6.379, s: 0.7 },
    { ra: -9.9142, dec: 5.3813, s: 0.7 },
    { ra: -10.7086, dec: 3.2823, s: 0.7 },
    { ra: -8.2669, dec: 1.2556, s: 0.7 },
    { ra: -4.4883, dec: 1.78, s: 0.7 },
    { ra: -3.402, dec: 3.4868, s: 0.7 },
    { ra: -14.0308, dec: 3.82, s: 0.7 },
  ];
  const PISCES_EDGES = [
    [0, 1], [1, 2], [2, 0], [0, 3], [3, 4], [4, 5], [5, 6], [6, 7],
    [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14],
    [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20], [20, 14], [17, 21],
  ];

  function esculpir(estrellas, caja) {
    let raMin = Infinity;
    let raMax = -Infinity;
    let decMin = Infinity;
    let decMax = -Infinity;
    for (let i = 0; i < estrellas.length; i++) {
      const e = estrellas[i];
      if (e.ra < raMin) raMin = e.ra;
      if (e.ra > raMax) raMax = e.ra;
      if (e.dec < decMin) decMin = e.dec;
      if (e.dec > decMax) decMax = e.dec;
    }
    const spanX = Math.max(1e-6, raMax - raMin);
    const spanY = Math.max(1e-6, decMax - decMin);
    const esc = Math.min(caja.w / spanX, caja.h / spanY);
    const x0 = caja.x + (caja.w - spanX * esc) / 2;
    const y0 = caja.y + (caja.h - spanY * esc) / 2;
    return estrellas.map(function (e) {
      return {
        x: x0 + (raMax - e.ra) * esc,
        y: y0 + (decMax - e.dec) * esc,
        s: e.s,
      };
    });
  }

  const CIELO = [
    [250, 8], [252, 2], [266, 1], [281, 5], [294, 13], [303, 21],
    [311, 31], [315, 43], [316, 56], [314, 68], [309, 80], [304, 92],
    [302, 101], [290, 106], [272, 107], [256, 106], [247, 100], [242, 90],
    [240, 78], [241, 64], [243, 50], [246, 38], [251, 27], [256, 18],
  ];

  const GEMINIS = esculpir(GEMINIS_ESTRELLAS, { x: 257, y: 12, w: 36, h: 27 });
  const PISCES = esculpir(PISCES_ESTRELLAS, { x: 268, y: 46, w: 42, h: 24 });

  const POLEN = [];
  const rp = rng(0x51ac);
  for (let i = 0; i < 36; i++) {
    POLEN.push({
      x: 165 + rp() * 195,
      y: 78 + rp() * 88,
      ph: rp() * TAU,
      sp: 0.35 + rp() * 0.55,
      a: 0.12 + rp() * 0.24,
      big: i % 3 === 0,
    });
  }

  const BRISA_MOTAS = [];
  const rb = rng(0x7e7a1);
  for (let i = 0; i < 16; i++) {
    BRISA_MOTAS.push({
      x0: rb() * 384,
      y0: 54 + rb() * 136,
      vx: 5 + rb() * 8,
      amp: 4 + rb() * 7,
      ph: rb() * TAU,
      sp: 0.6 + rb() * 0.8,
      petal: i % 3 === 0,
    });
  }

  const AGUA_BRILLOS = [];
  const rw = rng(0x4a60a);
  for (let i = 0; i < 24; i++) {
    const y = 128 + rw() * 82;
    const tY = (y - 128) / 82;
    const cx = 206 - tY * 32;
    const hw = 7 + tY * 44;
    AGUA_BRILLOS.push({
      x: cx + (rw() * 2 - 1) * hw * 0.72,
      y: y,
      w: 2.2 + rw() * 4.5 * (0.5 + 0.5 * tY),
      ph: rw() * TAU,
      sp: 1.6 + rw() * 2.4,
    });
  }

  /* Puntos donde salpican las gotas en aguacero (piedra, puente y arroyo) */
  const SALPICADURAS = [];
  const rSp = rng(0x5a1bc);
  for (let i = 0; i < 22; i++) {
    let sx;
    let sy;
    if (i < 5) {
      sx = 61 + rSp() * 19;
      sy = 169 + rSp() * 8;
    } else if (i < 9) {
      sx = 192 + rSp() * 30;
      sy = 111 + rSp() * 5;
    } else {
      sy = 136 + rSp() * 74;
      const tY = (sy - 128) / 82;
      sx = (206 - tY * 32) + (rSp() * 2 - 1) * (6 + tY * 36);
    }
    SALPICADURAS.push({ x: sx, y: sy, ph: rSp() * TAU, sp: 3.2 + rSp() * 2.8 });
  }

  /* Pétalos dorados para la celebración de las 5 cartas («Mar») */
  const LLUVIA_DORADA = [];
  const rGd = rng(0x901dc);
  for (let i = 0; i < 28; i++) {
    LLUVIA_DORADA.push({
      x0: 18 + rGd() * 348,
      y0: -12 - rGd() * 90,
      vy: 14 + rGd() * 11,
      amp: 5 + rGd() * 7,
      ph: rGd() * TAU,
      warm: i % 3 !== 0,
    });
  }

  /* 5 runas/chispas 1×1 alrededor de la piedra M+R (una por carta leída) */
  const RUNAS_PIEDRA = [
    [60, 174],
    [65, 168],
    [72, 167],
    [78, 170],
    [81, 176],
  ];

  const CHISPAS = [];
  for (let i = 0; i < 56; i++) {
    CHISPAS.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, rgb: '255, 232, 168' });
  }
  let chispaIdx = 0;
  const rc = rng(0x91c3);

  function lanzarChispas(x, y, rgb, n) {
    for (let i = 0; i < n; i++) {
      const c = CHISPAS[chispaIdx];
      chispaIdx = (chispaIdx + 1) % CHISPAS.length;
      const ang = (i / n) * TAU + rc() * 0.5;
      const sp = 5 + rc() * 15;
      c.on = true;
      c.x = x + (rc() - 0.5) * 4;
      c.y = y + (rc() - 0.5) * 4;
      c.vx = Math.cos(ang) * sp;
      c.vy = Math.sin(ang) * sp - 7;
      c.age = 0;
      c.life = 0.65 + rc() * 0.6;
      c.rgb = rgb;
    }
  }

  const PIEDRA = { x: 70, y: 179, r: 18 };
  const ESTRELLA_MAR = { x: 70, y: 160, r: 8 };
  const COFRE = { x: 130, y: 156, r: 15 };
  const PICNIC = { x: 84, y: 141, rx: 34, ry: 23 };
  const FAROL = { x: 222.5, y: 111, r: 14 };
  const BOTE = { x: 161, y: 196, r: 18 };
  const BOTELLA = { x: 203, y: 187, r: 15 };
  const CAMPO = { x: 286, y: 118, r: 62 };

  let notaApi = null;
  let fondo = null;
  let reduced = false;
  let onFirstNote = null;
  let primeraCartaAbierta = false;

  let cartasLeidas = new Set();
  let celebracionPendiente = false;
  let celebracionMar = 0; // segundos restantes de lluvia dorada
  let llavePaso = 0; // secuencia secreta: 1=piedra, 2=farol → cofre abre arconFuturo
  let llaveTimer = 0;
  let arconSecretoVisto = false;

  let hoverPiedra = false;
  let hoverEstrellaMar = false;
  let hoverCofre = false;
  let hoverPicnic = false;
  let hoverCielo = false;
  let hoverBote = false;
  let hoverBotella = false;
  let pulsoPiedra = 0;
  let pulsoCofre = 0;
  let pulsoPicnic = 0;
  let pulsoBote = 0;
  let pulsoBotella = 0;
  let pulsoFarol = 0;
  let mecidoBote = 0;

  let lluviaReciente = 0;
  let arcoirisTimer = 0;
  let musica = { playing: false, level: 0, react: 0 };
  let notaMusicalCooldown = 0;

  let fotoNocheP = 0;
  let ultimo = { t: 0, snap: null, ptr: null, cfg: null };

  function cargarCartas() {
    cartasLeidas = new Set();
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(CARTAS_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i++) {
        if (CARTAS_BASE.indexOf(arr[i]) >= 0) cartasLeidas.add(arr[i]);
      }
    } catch (e) {
      /* sin persistencia */
    }
  }

  function guardarCartas() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(CARTAS_KEY, JSON.stringify(Array.from(cartasLeidas)));
    } catch (e) {
      /* sin persistencia */
    }
  }

  function todasLeidas() {
    return cartasLeidas.size >= CARTAS_BASE.length;
  }

  function arconPorFecha() {
    const af = R.mundoLetras && R.mundoLetras.arconFuturo;
    if (!af || !af.desbloqueadoDesde) return false;
    const ts = Date.parse(af.desbloqueadoDesde);
    return isFinite(ts) && Date.now() >= ts;
  }

  function init(opts) {
    const o = opts || {};
    fondo = o.fondo || null;
    reduced = !!o.reduced;
    onFirstNote = typeof o.onFirstNote === 'function' ? o.onFirstNote : null;
    primeraCartaAbierta = false;
    celebracionPendiente = false;
    celebracionMar = 0;
    llavePaso = 0;
    llaveTimer = 0;
    arconSecretoVisto = false;
    mecidoBote = 0;
    lluviaReciente = 0;
    arcoirisTimer = 0;
    musica = { playing: false, level: 0, react: 0 };
    notaMusicalCooldown = 0;
    cargarCartas();
    if (R.mundoNota && o.root) {
      notaApi = R.mundoNota.init({ root: o.root, reduced: reduced });
    }
    return api;
  }

  function update(dt, t, snap, ptr, cfg, fotoNoche, musicInfo) {
    ultimo = { t: t, snap: snap || null, ptr: ptr || null, cfg: cfg || null };
    fotoNocheP = typeof fotoNoche === 'number' ? clamp01(fotoNoche) : 0;
    const paso = typeof dt === 'number' && dt > 0 ? dt : 0;
    pulsoPiedra = Math.max(0, pulsoPiedra - paso * 1.5);
    pulsoCofre = Math.max(0, pulsoCofre - paso * 1.2);
    pulsoPicnic = Math.max(0, pulsoPicnic - paso * 1.2);
    pulsoBote = Math.max(0, pulsoBote - paso * 1.2);
    pulsoBotella = Math.max(0, pulsoBotella - paso * 1.2);
    pulsoFarol = Math.max(0, pulsoFarol - paso * 0.9);
    mecidoBote = Math.max(0, mecidoBote - paso * 0.32);
    if (llaveTimer > 0) {
      llaveTimer = Math.max(0, llaveTimer - paso);
      if (llaveTimer <= 0) llavePaso = 0;
    }
    if (celebracionMar > 0) {
      celebracionMar = Math.max(0, celebracionMar - paso);
    }

    // Sinestesia musical
    if (musicInfo && typeof musicInfo === 'object') {
      musica.playing = !!musicInfo.playing;
      musica.level = clamp01(musicInfo.level || 0);
      musica.react = clamp01(musicInfo.react || 0);
    }
    notaMusicalCooldown = Math.max(0, notaMusicalCooldown - paso);
    if (paso > 0 && musica.playing && (musica.react > 0.25 || musica.level > 0.18) && notaMusicalCooldown <= 0) {
      notaMusicalCooldown = 0.85 + rc() * 0.75;
      const c = CHISPAS[chispaIdx];
      chispaIdx = (chispaIdx + 1) % CHISPAS.length;
      c.on = true;
      c.x = 184 + rc() * 16;
      c.y = 20 + rc() * 4;
      c.vx = (rc() - 0.5) * 9;
      c.vy = 6 + rc() * 7;
      c.age = 0;
      c.life = 1.6 + rc() * 0.9;
      c.rgb = rc() < 0.5 ? '255, 224, 146' : '255, 244, 198';
    }

    // Memoria de lluvia → arcoíris al despejar de día
    const rainNow = snap && typeof snap.rain === 'number' ? snap.rain : 0;
    const nightNow = snap && typeof snap.night === 'number' ? snap.night : 0;
    if (rainNow > 0.28) {
      lluviaReciente = Math.min(1, lluviaReciente + paso * 0.35);
    } else if (lluviaReciente > 0.35 && rainNow < 0.14 && nightNow < 0.45) {
      arcoirisTimer = 25;
      lluviaReciente = 0;
    } else if (paso > 0) {
      lluviaReciente = Math.max(0, lluviaReciente - paso * 0.04);
    }
    if (arcoirisTimer > 0 && paso > 0) {
      arcoirisTimer = Math.max(0, arcoirisTimer - paso);
      if (rainNow > 0.35 || nightNow > 0.65) arcoirisTimer = Math.max(0, arcoirisTimer - paso * 3);
    }

    if (paso > 0) {
      for (let i = 0; i < CHISPAS.length; i++) {
        const c = CHISPAS[i];
        if (!c.on) continue;
        c.age += paso;
        if (c.age >= c.life) {
          c.on = false;
          continue;
        }
        c.x += c.vx * paso;
        c.y += c.vy * paso;
        c.vx *= 0.95;
        c.vy = c.vy * 0.95 - 3.2 * paso;
      }
    }

    const dentro = !!(ptr && ptr.inside);
    hoverEstrellaMar = dentro && todasLeidas() && Math.hypot(ptr.x - ESTRELLA_MAR.x, ptr.y - ESTRELLA_MAR.y) <= ESTRELLA_MAR.r + 3;
    hoverPiedra = dentro && !hoverEstrellaMar && Math.hypot(ptr.x - PIEDRA.x, ptr.y - PIEDRA.y) < 28;
    hoverCofre = dentro && Math.hypot(ptr.x - COFRE.x, ptr.y - COFRE.y) < 20;
    const pdx = dentro ? (ptr.x - PICNIC.x) / PICNIC.rx : 2;
    const pdy = dentro ? (ptr.y - PICNIC.y) / PICNIC.ry : 2;
    hoverPicnic = dentro && pdx * pdx + pdy * pdy <= 1;
    hoverBote = dentro && Math.hypot(ptr.x - BOTE.x, ptr.y - BOTE.y) < 22;
    hoverBotella = dentro && Math.hypot(ptr.x - BOTELLA.x, ptr.y - BOTELLA.y) < 20;
    hoverCielo = dentro && ptr.x > 245 && ptr.x < 313 && ptr.y >= 1 && ptr.y < 104 && nightNow > 0.22;
  }

  function dispararCelebracionMar() {
    celebracionMar = 10;
    pulsoFarol = Math.max(pulsoFarol, 0.85);
    pulsoPiedra = 1;
    lanzarChispas(PIEDRA.x, PIEDRA.y - 8, '255, 232, 152', 18);
  }

  function abrir(clave, extra) {
    if (!notaApi || !R.mundoLetras) return false;
    const letras = R.mundoLetras[clave];
    if (!letras) return false;

    if (!primeraCartaAbierta) {
      primeraCartaAbierta = true;
      if (onFirstNote) onFirstNote();
    }

    const eraCompleta = todasLeidas();
    if (CARTAS_BASE.indexOf(clave) >= 0) {
      cartasLeidas.add(clave);
      guardarCartas();
      if (!eraCompleta && todasLeidas()) {
        celebracionPendiente = true;
      }
    }

    const optsNota = {
      letras: letras,
      especial: clave === 'mar' || clave === 'arconFuturo',
      accion: extra && extra.accion ? extra.accion : null,
      onClose: function () {
        if (celebracionPendiente) {
          celebracionPendiente = false;
          dispararCelebracionMar();
        }
      },
    };

    // Si abre M + R cuando las 5 cartas ya fueron leídas, ofrece el sello «✦ Mar»
    if (clave === 'piedra' && todasLeidas() && R.mundoLetras.mar && !optsNota.accion) {
      optsNota.accion = {
        texto: '✦ Mar',
        onClick: function () {
          dispararCelebracionMar();
          abrir('mar');
        },
      };
    }

    notaApi.open(optsNota);
    return true;
  }

  function pointerDown(x, y, tipo) {
    if (!notaApi || notaApi.isOpen()) return false;

    // Estrella dorada sobre la piedra M+R cuando las 5 cartas están completas
    if (todasLeidas() && Math.hypot(x - ESTRELLA_MAR.x, y - ESTRELLA_MAR.y) <= ESTRELLA_MAR.r) {
      dispararCelebracionMar();
      return abrir('mar');
    }

    if (Math.hypot(x - PIEDRA.x, y - PIEDRA.y) <= PIEDRA.r) {
      pulsoPiedra = 1;
      llavePaso = 1;
      llaveTimer = 18;
      lanzarChispas(PIEDRA.x, PIEDRA.y, '196, 240, 210', 10);
      return abrir('piedra');
    }
    if (Math.hypot(x - COFRE.x, y - COFRE.y) <= COFRE.r) {
      pulsoCofre = 1;
      if ((llavePaso === 2 && llaveTimer > 0) || arconPorFecha()) {
        llavePaso = 0;
        llaveTimer = 0;
        arconSecretoVisto = true;
        lanzarChispas(COFRE.x, COFRE.y, '255, 232, 142', 18);
        return abrir('arconFuturo');
      }
      llavePaso = 0;
      lanzarChispas(COFRE.x, COFRE.y, '255, 222, 146', 10);
      return abrir('cofre');
    }
    const dx = (x - PICNIC.x) / PICNIC.rx;
    const dy = (y - PICNIC.y) / PICNIC.ry;
    if (dx * dx + dy * dy <= 1) {
      pulsoPicnic = 1;
      llavePaso = 0;
      lanzarChispas(x, y, '255, 236, 192', 9);
      return abrir('picnic');
    }
    if (Math.hypot(x - BOTE.x, y - BOTE.y) <= BOTE.r) {
      pulsoBote = 1;
      mecidoBote = Math.max(mecidoBote, 0.8);
      llavePaso = 0;
      lanzarChispas(BOTE.x, BOTE.y, '255, 231, 190', 10);
      return abrir('bote');
    }
    if (Math.hypot(x - BOTELLA.x, y - BOTELLA.y) <= BOTELLA.r) {
      pulsoBotella = 1;
      llavePaso = 0;
      lanzarChispas(BOTELLA.x, BOTELLA.y, '198, 232, 255', 10);
      return abrir('botella');
    }
    if (Math.hypot(x - FAROL.x, y - FAROL.y) <= FAROL.r) {
      pulsoFarol = 1;
      if (llavePaso === 1 && llaveTimer > 0) {
        llavePaso = 2;
        llaveTimer = 18;
        lanzarChispas(FAROL.x, FAROL.y, '255, 238, 156', 16);
      } else {
        llavePaso = 0;
        lanzarChispas(FAROL.x, FAROL.y, '255, 214, 132', 12);
      }
      return true;
    }

    // Tocar el agua cerca del barquito lo mece con reflejos sin consumir el clic
    // (así vida.js también dibuja la onda del arroyo y el pez reacciona).
    const dBote = Math.hypot(x - BOTE.x, y - BOTE.y);
    if (dBote > BOTE.r && dBote < 46 && y >= 170) {
      mecidoBote = 1;
    }
    return false;
  }

  function tonoEstacion(snap) {
    const epoch = snap && snap.epoch;
    if (epoch === 'lluvia') return [150, 205, 255];
    if (epoch === 'seca') return [255, 170, 100];
    if (epoch === 'remanso') return [255, 215, 130];
    return [150, 235, 160];
  }

  function polen(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const luces = (0.36 + 0.42 * clamp01((snap.wind || 1) - 0.7) + musica.react * 0.22) * (1 - 0.45 * noche);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < POLEN.length; i++) {
      const p = POLEN[i];
      const x = Math.round(p.x + Math.sin(t * p.sp + p.ph) * 3.4);
      const y = Math.round(p.y + Math.cos(t * p.sp * 0.8 + p.ph) * 2.2);
      const tw = 0.5 + 0.5 * Math.sin(t * 1.1 + p.ph);
      const a = p.a * luces * tw;
      if (a <= 0.02) continue;
      ctx.fillStyle = 'rgba(255, 236, 178,' + Math.min(0.85, a * 1.15).toFixed(3) + ')';
      ctx.fillRect(x * k, y * k, k, k);
      if (p.big && tw > 0.68) {
        ctx.fillStyle = 'rgba(255, 218, 134,' + (a * 0.35).toFixed(3) + ')';
        ctx.fillRect((x - 1) * k, y * k, k, k);
        ctx.fillRect((x + 1) * k, y * k, k, k);
        ctx.fillRect(x * k, (y - 1) * k, k, k);
        ctx.fillRect(x * k, (y + 1) * k, k, k);
      }
    }
    ctx.restore();
  }

  function constelacion(ctx, t, k, puntos, aristas, rgb, vis, hover) {
    if (vis < 0.02) return;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < puntos.length; i++) {
      cx += puntos[i].x;
      cy += puntos[i].y;
    }
    cx /= puntos.length;
    cy /= puntos.length;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const radio = (12 + (hover ? 3 : 0)) * k;
    const halo = ctx.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, radio);
    halo.addColorStop(0, 'rgba(' + rgb + ',' + (0.05 * vis * (hover ? 1.6 : 1)).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx * k - radio, cy * k - radio, radio * 2, radio * 2);
    ctx.restore();

    ctx.strokeStyle = 'rgba(' + rgb + ',' + (vis * (hover ? 0.62 : 0.26)).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1, 0.3 * k);
    ctx.beginPath();
    for (let i = 0; i < aristas.length; i++) {
      const a = puntos[aristas[i][0]];
      const b = puntos[aristas[i][1]];
      ctx.moveTo(a.x * k, a.y * k);
      ctx.lineTo(b.x * k, b.y * k);
    }
    ctx.stroke();

    for (let i = 0; i < puntos.length; i++) {
      const p = puntos[i];
      const tw = 0.75 + 0.25 * Math.sin(t * 1.4 + i * 1.9);
      const a = vis * (hover ? 0.95 : 0.62) * p.s * tw;
      if (a <= 0.02) continue;
      const size = Math.max(1.2, p.s * k);
      ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')';
      ctx.fillRect(p.x * k - size / 2, p.y * k - size / 2, size, size);
    }
  }

  /* Arcoíris pixel-art con dithering Bayer cacheado en un mini-canvas (74×87) */
  let arcoirisCv = null;
  function obtenerArcoirisCv() {
    if (arcoirisCv) return arcoirisCv;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    const cv = document.createElement('canvas');
    cv.width = 74;
    cv.height = 87;
    const c = cv.getContext && cv.getContext('2d');
    if (!c) return null;
    const bandas = ['#ff9aa2', '#ffc48c', '#fff0a6', '#a8ebc2', '#9ad4ff', '#c6afff'];
    const cx = 252;
    const cy = 108;
    const rBase = 56;
    for (let y = 18; y <= 104; y++) {
      const fadeEdge = Math.sin(((y - 18) / 86) * Math.PI);
      for (let x = 242; x <= 315; x++) {
        const d = Math.hypot(x - cx, (y - cy) * 1.06);
        const idx = Math.floor((rBase - d) / 1.6);
        if (idx < 0 || idx >= bandas.length) continue;
        if (bay(x, y) > fadeEdge * 0.78) continue;
        c.fillStyle = bandas[idx];
        c.fillRect(x - 242, y - 18, 1, 1);
      }
    }
    arcoirisCv = cv;
    return arcoirisCv;
  }

  function arcoirisClaro(ctx, snap, k) {
    const nativo = snap && typeof snap.rainbow === 'number' ? snap.rainbow : 0;
    const post = arcoirisTimer > 0
      ? Math.min(1, arcoirisTimer / 4) * Math.min(1, (25 - arcoirisTimer + 0.8) / 3.5)
      : 0;
    const vis = Math.max(nativo * 0.85, post * 0.62) * (1 - clamp01(snap.night || 0));
    if (vis < 0.03) return;
    const cv = obtenerArcoirisCv();
    if (!cv) return;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < CIELO.length; i++) {
      const p = CIELO[i];
      if (i === 0) ctx.moveTo(p[0] * k, p[1] * k);
      else ctx.lineTo(p[0] * k, p[1] * k);
    }
    ctx.closePath();
    ctx.clip();

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.45, vis * 0.68);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, 242 * k, 18 * k, 74 * k, 87 * k);
    ctx.restore();
  }

  /* Reflejo nocturno de la estrella fugaz cruzando el agua del arroyo */
  function reflejoEstrellaAgua(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    if (noche < 0.38 || lluvia > 0.35) return;

    const ciclo = Math.floor(t / 11);
    const fase = t - ciclo * 11;
    if (fase >= 1.15) return;

    const r = rng(0x9e37 + (ciclo >>> 0))();
    const r2 = rng(0x51ed + (ciclo >>> 0))();
    const p = fase / 1.15;
    const wx0 = 158 + r * 26;
    const wy0 = 172 + r2 * 14;
    const wx = wx0 + p * 22;
    const wy = wy0 + p * 11;
    const a = Math.sin(p * Math.PI) * 0.36 * noche;
    if (a <= 0.02) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const px = Math.round(wx - i * 2.1 + Math.sin(t * 5 + i) * 0.8);
      const py = Math.round(wy - i * 1.0);
      const ka = a * (1 - i / 6);
      ctx.fillStyle = 'rgba(202, 228, 255,' + ka.toFixed(3) + ')';
      ctx.fillRect(px * k, py * k, 2 * k, k);
    }
    ctx.restore();
  }

  function estrellas(ctx, t, snap, k, fotoNoche) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const niebla = clamp01(snap.fog || 0);
    const foto = clamp01(fotoNoche || 0);
    const vis = clamp01((noche - 0.18) / 0.45) * (1 - 0.6 * lluvia) * (1 - 0.45 * niebla) * (1 - foto);
    if (vis < 0.02) return;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < CIELO.length; i++) {
      const p = CIELO[i];
      if (i === 0) ctx.moveTo(p[0] * k, p[1] * k);
      else ctx.lineTo(p[0] * k, p[1] * k);
    }
    ctx.closePath();
    ctx.clip();

    for (let i = 0; i < ESTRELLAS.length; i++) {
      const s = ESTRELLAS[i];
      const a = vis * s.a * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph)));
      if (a <= 0.02) continue;
      ctx.fillStyle = 'rgba(224, 236, 255,' + a.toFixed(3) + ')';
      const size = Math.max(1, s.r * k * 0.45);
      ctx.fillRect(s.x * k - size / 2, s.y * k - size / 2, size, size);
    }

    constelacion(ctx, t, k, GEMINIS, GEMINIS_EDGES, '244, 231, 196', vis, hoverCielo);
    constelacion(ctx, t, k, PISCES, PISCES_EDGES, '198, 224, 255', vis, hoverCielo);

    const ciclo = Math.floor(t / 11);
    const fase = t - ciclo * 11;
    if (fase < 1.15) {
      const r = rng(0x9e37 + (ciclo >>> 0))();
      const r2 = rng(0x51ed + (ciclo >>> 0))();
      const x0 = 245 + r * 42;
      const y0 = 8 + r2 * 20;
      const ang = 0.32 + r * 0.28;
      const len = 22 + r2 * 18;
      const p = fase / 1.15;
      const xa = x0 + Math.cos(ang) * len * p;
      const ya = y0 + Math.sin(ang) * len * p;
      const a = Math.sin(p * Math.PI) * 0.55 * vis;
      ctx.strokeStyle = 'rgba(232, 242, 255,' + a.toFixed(3) + ')';
      ctx.lineWidth = Math.max(1, 0.45 * k);
      ctx.beginPath();
      ctx.moveTo(xa * k, ya * k);
      ctx.lineTo((xa - Math.cos(ang) * 8) * k, (ya - Math.sin(ang) * 8) * k);
      ctx.stroke();
    }

    ctx.restore();
  }

  function farol(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const niebla = clamp01(snap.fog || 0);
    const pulsoMusical = musica.playing ? musica.react * 0.22 : 0;
    const luz =
      0.34 * noche +
      0.26 * lluvia +
      0.08 * niebla +
      pulsoFarol * 0.55 +
      pulsoMusical +
      (celebracionMar > 0 ? 0.28 : 0);
    if (luz < 0.04) return;
    const viento = 0.6 + 0.4 * clamp01(snap.wind || 1) + pulsoFarol * 1.1;
    const balanceo = Math.sin(t * 0.9) * 0.9 * viento + Math.sin(t * 2.3) * 0.35;
    const fx = 222.5 + balanceo;
    const fy = 111;
    const parpadeo = 0.85 + 0.1 * Math.sin(t * 7.1) + 0.05 * Math.sin(t * 13.7 + 1.2);
    const a = luz * parpadeo;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const radio = (20 + 7 * noche + 5 * lluvia + pulsoFarol * 12 + pulsoMusical * 10) * k;
    const g = ctx.createRadialGradient(fx * k, fy * k, 0, fx * k, fy * k, radio);
    g.addColorStop(0, 'rgba(255, 234, 176,' + (0.44 * a).toFixed(3) + ')');
    g.addColorStop(0.32, 'rgba(255, 192, 102,' + (0.24 * a).toFixed(3) + ')');
    g.addColorStop(0.68, 'rgba(255, 156, 68,' + (0.08 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255, 140, 56, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx * k - radio, fy * k - radio, radio * 2, radio * 2);

    ctx.fillStyle = 'rgba(255, 242, 198,' + (0.58 * a).toFixed(3) + ')';
    ctx.fillRect((fx - 1) * k, (fy - 1.5) * k, 2 * k, 3 * k);

    const refl = 0.09 + 0.3 * noche + 0.22 * lluvia + pulsoMusical * 0.2;
    for (let i = 0; i < 7; i++) {
      const yy = 144 + i * 5.2;
      const wob = Math.sin(t * 2.1 + i * 0.9) * (2.4 + pulsoMusical * 2.5);
      const wSpan = (11 - i * 0.7 + lluvia * 2) * k;
      const aa = refl * (0.26 + 0.22 * Math.sin(t * 3.1 + i));
      if (aa <= 0.01) continue;
      ctx.fillStyle = 'rgba(255, 208, 128,' + aa.toFixed(3) + ')';
      ctx.fillRect((fx - (11 - i * 0.7) / 2 + wob) * k, yy * k, wSpan, 1.2 * k);
    }
    ctx.restore();
  }

  function piedra(ctx, t, snap, k, quieto) {
    const noche = clamp01(snap.night || 0);
    const color = tonoEstacion(snap);
    const ambiente = 0.1 * noche + (celebracionMar > 0 ? 0.28 : 0);
    const a = (ambiente + (hoverPiedra ? 0.34 : 0) + pulsoPiedra * 0.25) * (0.8 + 0.2 * Math.sin(t * 1.6));
    if (a >= 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const radio = (16 + (hoverPiedra ? 10 : 0) + 6 * noche) * k;
      const g = ctx.createRadialGradient(PIEDRA.x * k, PIEDRA.y * k, 0, PIEDRA.x * k, PIEDRA.y * k, radio);
      g.addColorStop(0, 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',' + (a * 0.6).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(PIEDRA.x * k - radio, PIEDRA.y * k - radio, radio * 2, radio * 2);

      if (hoverPiedra || pulsoPiedra > 0.05) {
        const puntos = [
          [66, 171],
          [70, 175],
          [74, 170],
          [68, 180],
          [72, 183],
        ];
        const s = Math.max(1, 0.75 * k);
        for (let i = 0; i < puntos.length; i++) {
          const aa = (hoverPiedra ? 0.55 : 0.25) * (0.6 + 0.4 * Math.sin(t * 3 + i));
          ctx.fillStyle = 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',' + aa.toFixed(3) + ')';
          ctx.fillRect(puntos[i][0] * k - s / 2, puntos[i][1] * k - s / 2, s, s);
        }
      }
      ctx.restore();
    }

    // Chispas doradas 1×1 por cada carta descubierta + estrella «Mar» al completar las 5
    if (!quieto && cartasLeidas.size > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const n = Math.min(RUNAS_PIEDRA.length, cartasLeidas.size);
      for (let i = 0; i < n; i++) {
        const rp2 = RUNAS_PIEDRA[i];
        const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.3));
        ctx.fillStyle = 'rgba(255, 224, 138,' + (0.45 + 0.4 * tw).toFixed(3) + ')';
        ctx.fillRect(rp2[0] * k, rp2[1] * k, k, k);
      }

      if (todasLeidas()) {
        const sy = Math.round(ESTRELLA_MAR.y + Math.sin(t * 1.8) * 1.1);
        const sx = ESTRELLA_MAR.x;
        const pulse = 0.65 + 0.35 * Math.sin(t * 3.1);
        const hR = (hoverEstrellaMar ? 13 : 8) * k;
        const sg = ctx.createRadialGradient((sx + 0.5) * k, (sy + 0.5) * k, 0, (sx + 0.5) * k, (sy + 0.5) * k, hR);
        sg.addColorStop(0, 'rgba(255, 238, 174,' + ((hoverEstrellaMar ? 0.65 : 0.38) * pulse).toFixed(3) + ')');
        sg.addColorStop(1, 'rgba(255, 200, 96, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect((sx + 0.5) * k - hR, (sy + 0.5) * k - hR, hR * 2, hR * 2);

        ctx.fillStyle = '#fff9df';
        ctx.fillRect(sx * k, sy * k, k, k);
        ctx.fillStyle = 'rgba(255, 222, 132,' + (0.55 + 0.4 * pulse).toFixed(3) + ')';
        ctx.fillRect((sx - 1) * k, sy * k, k, k);
        ctx.fillRect((sx + 1) * k, sy * k, k, k);
        ctx.fillRect(sx * k, (sy - 1) * k, k, k);
        ctx.fillRect(sx * k, (sy + 1) * k, k, k);
      }
      ctx.restore();
    }
  }

  function reliquia(ctx, t, k, obj, rgb, hover, pulso) {
    const a = (hover ? 0.38 : 0) + pulso * 0.42;
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const breathe = 0.9 + 0.1 * Math.sin(t * 2.2);
    const radio = (18 + (hover ? 8 : 0) + pulso * 5) * k;
    const g = ctx.createRadialGradient(obj.x * k, obj.y * k, 0, obj.x * k, obj.y * k, radio);
    g.addColorStop(0, 'rgba(' + rgb + ',' + (a * 0.62 * breathe).toFixed(3) + ')');
    g.addColorStop(0.42, 'rgba(' + rgb + ',' + (a * 0.26 * breathe).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(obj.x * k - radio, obj.y * k - radio, radio * 2, radio * 2);

    for (let i = 0; i < 4; i++) {
      const ang = t * (0.7 + i * 0.18) + i * 1.57;
      const dist = (4.5 + (i % 2) * 3.5) * (0.85 + 0.15 * Math.sin(t * 1.9 + i));
      const mx = Math.round(obj.x + Math.cos(ang) * dist);
      const my = Math.round(obj.y + Math.sin(ang) * dist * 0.65 - (hover ? 1.5 : 0));
      const ma = a * (0.4 + 0.45 * Math.sin(t * 3.2 + i * 2.1));
      if (ma <= 0.03) continue;
      ctx.fillStyle = 'rgba(' + rgb + ',' + Math.min(0.85, ma).toFixed(3) + ')';
      ctx.fillRect(mx * k, my * k, k, k);
    }
    ctx.restore();
  }

  /* Reflejos vivos del barquito cuando las ondas del agua lo mecen */
  function barquitoVivo(ctx, t, k) {
    if (mecidoBote <= 0.03) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rock = Math.sin(t * 6.2) * 2.2 * mecidoBote;
    const bx = Math.round(BOTE.x + rock);
    const by = BOTE.y;
    for (let i = -2; i <= 2; i++) {
      const rx = bx + i * 3;
      const ry = by + 3 + Math.abs(i);
      const aa = mecidoBote * (0.38 - Math.abs(i) * 0.08) * (0.6 + 0.4 * Math.sin(t * 7 + i));
      if (aa <= 0.02) continue;
      ctx.fillStyle = 'rgba(255, 242, 206,' + aa.toFixed(3) + ')';
      ctx.fillRect(rx * k, ry * k, 2 * k, k);
    }
    ctx.restore();
  }

  function girasoles(ctx, t, snap, k) {
    const cfg = ultimo.cfg;
    const quieto = !!(cfg && (cfg.still || cfg.reduced));
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const niebla = clamp01(snap.fog || 0);
    let a = 0;
    if (!quieto) {
      const calido = clamp01(1 - noche) * (1 - 0.45 * lluvia) * (1 - 0.3 * niebla);
      a += calido * (0.03 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.6)));
      if (musica.playing) {
        a += musica.react * 0.14 * clamp01(1 - 0.5 * noche);
      }
    }
    const ptr = ultimo.ptr;
    if (ptr && ptr.inside && ptr.x > 232 && ptr.x < 334 && ptr.y > 94 && ptr.y < 150) {
      a += 0.18 * clamp01(1 - Math.hypot(ptr.x - CAMPO.x, ptr.y - CAMPO.y) / 62);
    }
    if (a < 0.015) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const radio = CAMPO.r * k;
    const g = ctx.createRadialGradient(CAMPO.x * k, CAMPO.y * k, 0, CAMPO.x * k, CAMPO.y * k, radio);
    g.addColorStop(0, 'rgba(255, 214, 120,' + (a * 0.5).toFixed(3) + ')');
    g.addColorStop(0.6, 'rgba(255, 196, 96,' + (a * 0.22).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = g;
    ctx.fillRect((CAMPO.x - CAMPO.r) * k, (CAMPO.y - CAMPO.r) * k, CAMPO.r * 2 * k, CAMPO.r * 2 * k);
    ctx.restore();
  }

  function vapor(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const niebla = clamp01(snap.fog || 0);
    const frio = clamp01(0.82 * lluvia + 0.5 * noche + 0.42 * niebla);
    if (frio < 0.08) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, (0.7 + lluvia * 0.35) * k);
    const hebras = lluvia > 0.5 ? 4 : 3;
    for (let i = 0; i < hebras; i++) {
      const a = frio * (0.32 + 0.16 * Math.sin(t * 1.8 + i));
      if (a <= 0.01) continue;
      ctx.strokeStyle = 'rgba(242, 246, 238,' + Math.min(0.75, a).toFixed(3) + ')';
      const x = 98.5 + i * 2.8;
      const y = 135.5;
      const h = 8.5 + i * 2.2 + lluvia * 3.5;
      ctx.beginPath();
      ctx.moveTo(x * k, y * k);
      ctx.bezierCurveTo(
        (x - 1.5 + Math.sin(t * 0.85 + i)) * k,
        (y - h * 0.35) * k,
        (x + 2.2 + Math.cos(t * 0.75 + i)) * k,
        (y - h * 0.7) * k,
        (x + Math.sin(t * 0.65 + i) * 1.8) * k,
        (y - h) * k,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  /* Salpicaduras pixel-art 3×1 al caer aguacero sobre piedra, puente y agua */
  function salpicadurasLluvia(ctx, t, snap, k) {
    const lluvia = clamp01(snap.rain || 0);
    if (lluvia < 0.38) return;
    const noche = clamp01(snap.night || 0);
    const rgb = noche > 0.5 ? '176, 208, 242' : '226, 242, 252';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.floor(SALPICADURAS.length * clamp01((lluvia - 0.3) / 0.7));
    for (let i = 0; i < n; i++) {
      const s = SALPICADURAS[i];
      const fase = (t * s.sp + s.ph) % 1;
      if (fase > 0.42) continue;
      const p = fase / 0.42;
      const px = Math.round(s.x);
      const py = Math.round(s.y);
      const a = (1 - p) * 0.48 * lluvia;
      ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')';
      if (p < 0.45) {
        ctx.fillRect(px * k, (py - 1) * k, k, k);
      } else {
        ctx.fillRect((px - 1) * k, py * k, k, k);
        ctx.fillRect((px + 1) * k, py * k, k, k);
        ctx.fillRect(px * k, (py - 1) * k, k, k);
      }
    }
    ctx.restore();
  }

  /* Lluvia dorada de celebración al completar las 5 cartas («Mar») */
  function lluviaCelebracion(ctx, t, k) {
    if (celebracionMar <= 0.02) return;
    const env = Math.min(1, celebracionMar / 2.2) * Math.min(1, (10 - celebracionMar + 0.5) / 1.5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < LLUVIA_DORADA.length; i++) {
      const p = LLUVIA_DORADA[i];
      const elapsed = 10 - celebracionMar;
      const py = Math.round(((p.y0 + elapsed * p.vy) % 228 + 228) % 228 - 6);
      const px = Math.round(p.x0 + Math.sin(t * 1.6 + p.ph) * p.amp);
      if (py < 0 || py >= 216) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * 3.4 + p.ph);
      const a = env * tw * 0.85;
      ctx.fillStyle = p.warm
        ? 'rgba(255, 232, 146,' + a.toFixed(3) + ')'
        : 'rgba(255, 248, 214,' + a.toFixed(3) + ')';
      ctx.fillRect(px * k, py * k, (p.warm ? 2 : 1) * k, k);
    }
    ctx.restore();
  }

  function rayosSol(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const niebla = clamp01(snap.fog || 0);
    const vis = clamp01(1 - noche * 1.15) * (1 - 0.65 * lluvia) * (1 - 0.35 * niebla);
    if (vis < 0.04) return;
    const h = typeof snap.hour === 'number' ? snap.hour : 14;
    const calido = h > 16 || h < 8 ? 1 : 0;
    const rgb = calido ? '255, 206, 134' : '255, 240, 198';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const topX = 256 + i * 16 + Math.sin(t * 0.28 + i * 1.4) * 3.5;
      const botX = topX - 78 - i * 10 + Math.cos(t * 0.22 + i) * 4;
      const wTop = (8 + (i % 2) * 5) * k;
      const wBot = (26 + (i % 2) * 10) * k;
      const a = vis * (0.042 + 0.022 * Math.sin(t * 0.55 + i * 1.9));
      const g = ctx.createLinearGradient(topX * k, 0, botX * k, 188 * k);
      g.addColorStop(0, 'rgba(' + rgb + ',' + (a * 1.25).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(' + rgb + ',' + (a * 0.55).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + rgb + ', 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(topX * k - wTop * 0.5, 0);
      ctx.lineTo(topX * k + wTop * 0.5, 0);
      ctx.lineTo(botX * k + wBot * 0.5, 190 * k);
      ctx.lineTo(botX * k - wBot * 0.5, 190 * k);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function brillosAgua(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const boost = (musica.playing ? musica.react * 0.24 : 0) + (celebracionMar > 0 ? 0.25 : 0);
    const vis = (0.42 + 0.32 * (1 - lluvia) + boost) * (1 - 0.25 * clamp01(snap.fog || 0));
    if (vis < 0.05) return;
    const rgb = celebracionMar > 0 ? '255, 236, 168' : noche > 0.45 ? '190, 222, 255' : '255, 246, 212';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < AGUA_BRILLOS.length; i++) {
      const b = AGUA_BRILLOS[i];
      const wave = 0.5 + 0.5 * Math.sin(t * b.sp + b.ph);
      if (wave < 0.54) continue;
      const a = Math.min(0.85, vis * (wave - 0.54) * 0.72);
      const px = Math.round(b.x + Math.sin(t * 1.8 + b.ph) * 2.0);
      const py = Math.round(b.y);
      const bw = Math.max(1, Math.round(b.w * (0.55 + 0.45 * wave)));
      ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')';
      ctx.fillRect((px - (bw >> 1)) * k, py * k, bw * k, k);
    }
    ctx.restore();
  }

  function brisaViva(ctx, t, snap, k) {
    const wind = Math.max(0.5, snap.wind || 1);
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const vis = (1 - 0.5 * noche) * (1 - 0.65 * lluvia);
    if (vis < 0.06) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < BRISA_MOTAS.length; i++) {
      const m = BRISA_MOTAS[i];
      const px = Math.round(((m.x0 + t * m.vx * wind) % 396) - 6);
      const py = Math.round(m.y0 + Math.sin(t * m.sp + m.ph) * m.amp);
      const a = vis * (0.28 + 0.24 * Math.sin(t * 1.4 + m.ph));
      ctx.fillStyle = m.petal
        ? 'rgba(255, 224, 152,' + a.toFixed(3) + ')'
        : 'rgba(248, 250, 232,' + a.toFixed(3) + ')';
      ctx.fillRect(px * k, py * k, (m.petal ? 2 : 1) * k, k);
    }
    ctx.restore();
  }

  function brumaArroyo(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const niebla = clamp01(snap.fog || 0);
    const lluvia = clamp01(snap.rain || 0);
    const bruma = clamp01(0.28 * noche + 0.52 * niebla + 0.16 * lluvia);
    if (bruma <= 0.05) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 3; i++) {
      const mx = (176 + Math.sin(t * (0.2 + i * 0.06) + i * 2.1) * 24) * k;
      const my = (164 + i * 16) * k;
      const rx = (52 + i * 14) * k;
      const ry = (12 + i * 4) * k;
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(rx, ry);
      const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      mg.addColorStop(0, 'rgba(176, 206, 236,' + (0.07 * bruma).toFixed(3) + ')');
      mg.addColorStop(1, 'rgba(140, 180, 220, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    ctx.restore();
  }

  function chispasVivas(ctx, k) {
    let any = false;
    for (let i = 0; i < CHISPAS.length; i++) {
      if (CHISPAS[i].on) {
        any = true;
        break;
      }
    }
    if (!any) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < CHISPAS.length; i++) {
      const c = CHISPAS[i];
      if (!c.on) continue;
      const p = 1 - c.age / c.life;
      const px = Math.round(c.x);
      const py = Math.round(c.y);
      ctx.fillStyle = 'rgba(' + c.rgb + ',' + (p * 0.9).toFixed(3) + ')';
      ctx.fillRect(px * k, py * k, k, k);
      if (p > 0.65) {
        ctx.fillStyle = 'rgba(' + c.rgb + ',' + (p * 0.35).toFixed(3) + ')';
        ctx.fillRect((px - 1) * k, py * k, k, k);
        ctx.fillRect((px + 1) * k, py * k, k, k);
      }
    }
    ctx.restore();
  }

  function drawBase(ctx, t, snap, ptr, w, h) {
    if (!fondo || !w || !h) return;
    const cfg = ultimo.cfg;
    if (cfg && (cfg.still || cfg.reduced)) return;
    const k = w / 384;
    const s = snap || {};
    arcoirisClaro(ctx, s, k);
    rayosSol(ctx, t, s, k);
    brillosAgua(ctx, t, s, k);
    reflejoEstrellaAgua(ctx, t, s, k);
    polen(ctx, t, s, k);
  }

  function drawAire(ctx, t, snap, ptr, w, h) {
    if (!fondo || !w || !h) return;
    const s = snap || {};
    const k = w / 384;
    const cfg = ultimo.cfg;
    const quieto = !!(cfg && (cfg.reduced || cfg.still));
    const tiempo = quieto ? 4.2 : t;
    estrellas(ctx, tiempo, s, k, fotoNocheP);
    farol(ctx, tiempo, s, k);
    piedra(ctx, tiempo, s, k, quieto);
    reliquia(ctx, tiempo, k, COFRE, llavePaso === 2 ? '255, 236, 152' : '255, 214, 134', hoverCofre || llavePaso === 2, pulsoCofre);
    reliquia(ctx, tiempo, k, PICNIC, '255, 232, 186', hoverPicnic, pulsoPicnic);
    reliquia(ctx, tiempo, k, BOTE, '255, 231, 190', hoverBote, pulsoBote);
    reliquia(ctx, tiempo, k, BOTELLA, '198, 232, 255', hoverBotella, pulsoBotella);
    girasoles(ctx, tiempo, s, k);
    vapor(ctx, tiempo, s, k);
    if (!quieto) {
      barquitoVivo(ctx, t, k);
      salpicadurasLluvia(ctx, t, s, k);
      brisaViva(ctx, t, s, k);
      brumaArroyo(ctx, t, s, k);
      lluviaCelebracion(ctx, t, k);
      chispasVivas(ctx, k);
    }
  }

  function state() {
    return {
      nota: notaApi ? notaApi.isOpen() : false,
      cartasLeidas: cartasLeidas.size,
      todasLeidas: todasLeidas(),
      celebracionMar: celebracionMar,
      llavePaso: llavePaso,
      arconSecretoVisto: arconSecretoVisto,
      primeraCartaAbierta: primeraCartaAbierta,
      mecidoBote: mecidoBote,
      arcoiris: arcoirisTimer,
      hoverCielo: hoverCielo,
      hoverPiedra: hoverPiedra,
      hoverEstrellaMar: hoverEstrellaMar,
      hoverCofre: hoverCofre,
      hoverPicnic: hoverPicnic,
      hoverBote: hoverBote,
      hoverBotella: hoverBotella,
      fotoNoche: fotoNocheP,
    };
  }

  function constelaciones() {
    return {
      geminis: GEMINIS,
      geminisAristas: GEMINIS_EDGES,
      pisces: PISCES,
      piscesAristas: PISCES_EDGES,
      cielo: CIELO,
    };
  }

  const api = {
    init: init,
    update: update,
    drawBase: drawBase,
    drawAire: drawAire,
    pointerDown: pointerDown,
    state: state,
    constelaciones: constelaciones,
  };

  R.mundoVivo = api;
})();
