/* El claro · vida de los detalles en alta resolución (T-20, fase 2).
   Se dibuja sobre la foto base nativa y debajo/encima de la capa viva de
   384×216: brillo de la piedra con el color de la estación, farol que
   parpadea y se refleja en el agua, vapor del picnic, las constelaciones
   de Géminis y Piscis al caer la noche, el barquito de papel y la botella
   con mensaje del arroyo, y notas de papel al tocar piedra, cofre, picnic,
   barquito o botella. Determinista (sin Math.random) y sin texto en reposo. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const TAU = Math.PI * 2;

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

  /* Géminis y Piscis reales: estrellas (RA/Dec J2000) y líneas del "stick
     figure" del catálogo de constelaciones de d3-celestial. Se proyectan al
     cielo lógico 384×216 con el norte arriba y el este a la izquierda, y se
     encajan sin deformar dentro de la abertura del dosel (elipse 292,45
     42×45) para que ningún astro quede cortado. */
  const GEMINIS_ESTRELLAS = [
    { ra: 93.7194, dec: 22.5068, s: 0.75 }, // η Propus
    { ra: 95.7401, dec: 22.5136, s: 0.75 }, // μ Tejat
    { ra: 100.983, dec: 25.1311, s: 0.85 }, // ε Mebsuta
    { ra: 107.7849, dec: 30.2452, s: 0.7 }, // τ
    { ra: 113.6494, dec: 31.8883, s: 1.15 }, // α Cástor
    { ra: 116.329, dec: 28.0262, s: 1.2 }, // β Pólux
    { ra: 113.9806, dec: 26.8957, s: 0.7 }, // υ
    { ra: 110.0307, dec: 21.9823, s: 0.85 }, // δ Wasat
    { ra: 106.0272, dec: 20.5703, s: 0.8 }, // ζ Mekbuda
    { ra: 99.4279, dec: 16.3993, s: 0.95 }, // γ Alhena
    { ra: 101.3224, dec: 12.8956, s: 0.75 }, // ξ
    { ra: 109.5232, dec: 16.5404, s: 0.75 }, // λ
  ];
  const GEMINIS_EDGES = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 10],
    [7, 11],
  ];

  const PISCES_ESTRELLAS = [
    { ra: 18.4373, dec: 24.5837, s: 0.8 }, // η (círculo del pez oeste)
    { ra: 17.9152, dec: 30.0896, s: 0.85 }, // γ
    { ra: 19.8666, dec: 27.2641, s: 0.8 }, // θ
    { ra: 17.8634, dec: 21.0347, s: 0.75 }, // ι
    { ra: 22.8709, dec: 15.3458, s: 0.75 }, // λ
    { ra: 26.3485, dec: 9.1577, s: 0.75 }, // κ
    { ra: 30.5118, dec: 2.7638, s: 1.05 }, // α Alrescha (el nudo)
    { ra: 28.389, dec: 3.1875, s: 0.7 }, // ο
    { ra: 25.3579, dec: 5.4876, s: 0.75 }, // ξ
    { ra: 22.5463, dec: 6.1438, s: 0.75 }, // ν
    { ra: 18.4329, dec: 7.5754, s: 0.75 }, // ε
    { ra: 15.7359, dec: 7.8901, s: 0.75 }, // δ
    { ra: 12.1706, dec: 7.5851, s: 0.75 }, // ω
    { ra: -0.1721, dec: 6.8633, s: 0.7 },
    { ra: -5.0123, dec: 5.6263, s: 0.7 },
    { ra: -8.0079, dec: 6.379, s: 0.7 },
    { ra: -9.9142, dec: 5.3813, s: 0.7 },
    { ra: -10.7086, dec: 3.2823, s: 0.7 },
    { ra: -8.2669, dec: 1.2556, s: 0.7 },
    { ra: -4.4883, dec: 1.78, s: 0.7 },
    { ra: -3.402, dec: 3.4868, s: 0.7 },
    { ra: -14.0308, dec: 3.82, s: 0.7 }, // cola del pez del este
  ];
  const PISCES_EDGES = [
    [0, 1],
    [1, 2],
    [2, 0],
    [0, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 10],
    [10, 11],
    [11, 12],
    [12, 13],
    [13, 14],
    [14, 15],
    [15, 16],
    [16, 17],
    [17, 18],
    [18, 19],
    [19, 20],
    [20, 14],
    [17, 21],
  ];

  /* Proyecta RA/Dec al cielo (norte arriba, este a la izquierda) y encaja el
     resultado, sin deformar, dentro de una caja lógica. */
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

  /* Abertura real del dosel, medida sobre la foto base (coordenadas 384×216):
     el cielo nocturno y las constelaciones se recortan a esta silueta para que
     nada se dibuje encima del árbol. */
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
  for (let i = 0; i < 26; i++) {
    POLEN.push({
      x: 200 + rp() * 132,
      y: 98 + rp() * 54,
      ph: rp() * TAU,
      sp: 0.35 + rp() * 0.5,
      a: 0.1 + rp() * 0.2,
    });
  }

  const PIEDRA = { x: 70, y: 179, r: 18 };
  const COFRE = { x: 130, y: 156, r: 15 };
  const PICNIC = { x: 84, y: 141, rx: 34, ry: 23 };
  /* Barquito de papel y botella con mensaje: ya están horneados en la foto
     base del arroyo; aquí solo se encienden al acercarse o al pulsarlos. */
  const BOTE = { x: 161, y: 196, r: 18 };
  const BOTELLA = { x: 203, y: 187, r: 15 };
  /* Campo de girasoles de la derecha: respira con la luz y se vuelve hacia
     el cursor (mirasol). Coordenadas lógicas 384×216. */
  const CAMPO = { x: 286, y: 118, r: 62 };

  let notaApi = null;
  let fondo = null;
  let reduced = false;
  let hoverPiedra = false;
  let hoverCielo = false;
  let hoverBote = false;
  let hoverBotella = false;
  let pulsoPiedra = 0;
  let pulsoBote = 0;
  let pulsoBotella = 0;
  let fotoNocheP = 0;
  let ultimo = { t: 0, snap: null, ptr: null, cfg: null };

  function init(opts) {
    const o = opts || {};
    fondo = o.fondo || null;
    reduced = !!o.reduced;
    if (R.mundoNota && o.root) {
      notaApi = R.mundoNota.init({ root: o.root, reduced: reduced });
    }
    return api;
  }

  function update(dt, t, snap, ptr, cfg, fotoNoche) {
    ultimo = { t: t, snap: snap || null, ptr: ptr || null, cfg: cfg || null };
    fotoNocheP = typeof fotoNoche === 'number' ? clamp01(fotoNoche) : 0;
    const paso = typeof dt === 'number' && dt > 0 ? dt : 0;
    pulsoPiedra = Math.max(0, pulsoPiedra - paso * 1.5);
    pulsoBote = Math.max(0, pulsoBote - paso * 1.2);
    pulsoBotella = Math.max(0, pulsoBotella - paso * 1.2);
    const dentro = !!(ptr && ptr.inside);
    hoverPiedra = dentro && Math.hypot(ptr.x - PIEDRA.x, ptr.y - PIEDRA.y) < 28;
    hoverBote = dentro && Math.hypot(ptr.x - BOTE.x, ptr.y - BOTE.y) < 22;
    hoverBotella = dentro && Math.hypot(ptr.x - BOTELLA.x, ptr.y - BOTELLA.y) < 20;
    const noche = snap && typeof snap.night === 'number' ? snap.night : 0;
    hoverCielo = dentro && ptr.x > 245 && ptr.x < 313 && ptr.y >= 1 && ptr.y < 104 && noche > 0.22;
  }

  function abrir(clave) {
    if (!notaApi || !R.mundoLetras) return false;
    const letras = R.mundoLetras[clave];
    if (!letras) return false;
    notaApi.open({ letras: letras });
    return true;
  }

  function pointerDown(x, y, tipo) {
    if (!notaApi || notaApi.isOpen()) return false;
    if (Math.hypot(x - PIEDRA.x, y - PIEDRA.y) <= PIEDRA.r) {
      pulsoPiedra = 1;
      return abrir('piedra');
    }
    if (Math.hypot(x - COFRE.x, y - COFRE.y) <= COFRE.r) return abrir('cofre');
    const dx = (x - PICNIC.x) / PICNIC.rx;
    const dy = (y - PICNIC.y) / PICNIC.ry;
    if (dx * dx + dy * dy <= 1) return abrir('picnic');
    if (Math.hypot(x - BOTE.x, y - BOTE.y) <= BOTE.r) {
      pulsoBote = 1;
      return abrir('bote');
    }
    if (Math.hypot(x - BOTELLA.x, y - BOTELLA.y) <= BOTELLA.r) {
      pulsoBotella = 1;
      return abrir('botella');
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
    const luces = 0.35 + 0.45 * clamp01((snap.wind || 1) - 0.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < POLEN.length; i++) {
      const p = POLEN[i];
      const x = p.x + Math.sin(t * p.sp + p.ph) * 3.2;
      const y = p.y + Math.cos(t * p.sp * 0.8 + p.ph) * 2.1;
      const a = p.a * luces * (0.6 + 0.4 * Math.sin(t * 0.9 + p.ph));
      if (a <= 0.01) continue;
      ctx.fillStyle = 'rgba(255, 222, 150,' + a.toFixed(3) + ')';
      const s = Math.max(1, 0.9 * k);
      ctx.fillRect(x * k - s / 2, y * k - s / 2, s, s);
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

    // halo muy tenue para que las estrellas se asienten en el cielo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const radio = (12 + (hover ? 3 : 0)) * k;
    const halo = ctx.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, radio);
    halo.addColorStop(0, 'rgba(' + rgb + ',' + (0.05 * vis * (hover ? 1.6 : 1)).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx * k - radio, cy * k - radio, radio * 2, radio * 2);
    ctx.restore();

    // líneas finas: apenas visibles en reposo, se encienden con el cursor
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

  function estrellas(ctx, t, snap, k, fotoNoche) {
    const noche = clamp01(snap.night || 0);
    const lluvia = clamp01(snap.rain || 0);
    const niebla = clamp01(snap.fog || 0);
    const foto = clamp01(fotoNoche || 0);
    // la foto nocturna ya trae el cielo estrellado y las constelaciones: el
    // dibujo procedural se apaga a medida que la foto toma el relevo.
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

    // Géminis y Piscis: pequeñas, tenues, y se encienden al pasar por el cielo
    constelacion(ctx, t, k, GEMINIS, GEMINIS_EDGES, '244, 231, 196', vis, hoverCielo);
    constelacion(ctx, t, k, PISCES, PISCES_EDGES, '198, 224, 255', vis, hoverCielo);

    // estrella fugaz ocasional (determinista, cada ~11 s)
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
    const luz = 0.34 * noche + 0.18 * lluvia + 0.08 * niebla;
    if (luz < 0.04) return;
    const viento = 0.6 + 0.4 * clamp01(snap.wind || 1);
    const balanceo = Math.sin(t * 0.9) * 0.9 * viento + Math.sin(t * 2.3) * 0.35;
    const fx = 222.5 + balanceo;
    const fy = 111;
    const parpadeo = 0.85 + 0.1 * Math.sin(t * 7.1) + 0.05 * Math.sin(t * 13.7 + 1.2);
    const a = luz * parpadeo;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const radio = (18 + 6 * noche) * k;
    const g = ctx.createRadialGradient(fx * k, fy * k, 0, fx * k, fy * k, radio);
    g.addColorStop(0, 'rgba(255, 220, 150,' + (0.38 * a).toFixed(3) + ')');
    g.addColorStop(0.4, 'rgba(255, 180, 90,' + (0.2 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx * k - radio, fy * k - radio, radio * 2, radio * 2);

    ctx.fillStyle = 'rgba(255, 236, 180,' + (0.5 * a).toFixed(3) + ')';
    ctx.fillRect((fx - 1) * k, (fy - 1.5) * k, 2 * k, 3 * k);

    // reflejo cálido en el agua, con brillos que se mueven
    const refl = 0.08 + 0.28 * noche + 0.16 * lluvia;
    for (let i = 0; i < 6; i++) {
      const yy = 145 + i * 5.5;
      const wob = Math.sin(t * 2.1 + i * 0.9) * 2.2;
      const aa = refl * (0.25 + 0.2 * Math.sin(t * 3.1 + i));
      if (aa <= 0.01) continue;
      ctx.fillStyle = 'rgba(255, 200, 120,' + aa.toFixed(3) + ')';
      ctx.fillRect((fx - 5 + wob) * k, yy * k, 10 * k, 1.2 * k);
    }
    ctx.restore();
  }

  function piedra(ctx, t, snap, k) {
    const noche = clamp01(snap.night || 0);
    const color = tonoEstacion(snap);
    const ambiente = 0.1 * noche;
    const a = (ambiente + (hoverPiedra ? 0.34 : 0) + pulsoPiedra * 0.25) * (0.8 + 0.2 * Math.sin(t * 1.6));
    if (a < 0.02) return;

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

  /* Barquito de papel y botella con mensaje: un halo cálido/frío y un anillo
     que late, solo cuando el cursor se acerca o al pulsarlos. En reposo no se
     dibuja nada, de modo que el still canónico del día claro no cambia. */
  function reliquia(ctx, t, k, obj, rgb, hover, pulso) {
    const a = (hover ? 0.34 : 0) + pulso * 0.4;
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const radio = (15 + (hover ? 7 : 0)) * k;
    const g = ctx.createRadialGradient(obj.x * k, obj.y * k, 0, obj.x * k, obj.y * k, radio);
    g.addColorStop(0, 'rgba(' + rgb + ',' + (a * 0.55).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(obj.x * k - radio, obj.y * k - radio, radio * 2, radio * 2);

    const fase = pulso > 0.04 ? 1 - pulso : 0.5 + 0.5 * Math.sin(t * 1.6);
    const rr = (6 + 11 * fase) * k;
    ctx.strokeStyle = 'rgba(' + rgb + ',' + ((hover ? 0.26 : 0.08) + pulso * 0.3).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1, 0.3 * k);
    ctx.beginPath();
    ctx.ellipse(obj.x * k, obj.y * k, rr, rr * 0.5, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  /* Girasoles del campo: respiran con la luz del día (nada en still/reduced,
     por eso el still canónico no cambia) y se vuelven hacia el cursor cuando
     pasa por encima, como un mirasol. Brillo aditivo, tenue. */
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
    const frio = clamp01(0.7 * lluvia + 0.5 * noche + 0.4 * niebla);
    if (frio < 0.08) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, 0.7 * k);
    for (let i = 0; i < 3; i++) {
      const a = frio * (0.3 + 0.15 * Math.sin(t * 1.7 + i));
      if (a <= 0.01) continue;
      ctx.strokeStyle = 'rgba(240, 244, 235,' + a.toFixed(3) + ')';
      const x = 99 + i * 3.2;
      const y = 135.5;
      const h = 8 + i * 2.2;
      ctx.beginPath();
      ctx.moveTo(x * k, y * k);
      ctx.bezierCurveTo(
        (x - 1.5 + Math.sin(t * 0.8 + i)) * k,
        (y - h * 0.35) * k,
        (x + 2 + Math.cos(t * 0.7 + i)) * k,
        (y - h * 0.7) * k,
        (x + Math.sin(t * 0.6 + i) * 1.6) * k,
        (y - h) * k,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBase(ctx, t, snap, ptr, w, h) {
    if (!fondo || !w || !h) return;
    const cfg = ultimo.cfg;
    if (cfg && (cfg.still || cfg.reduced)) return;
    const k = w / 384;
    polen(ctx, t, snap || {}, k);
  }

  function drawAire(ctx, t, snap, ptr, w, h) {
    if (!fondo || !w || !h) return;
    const s = snap || {};
    const k = w / 384;
    const cfg = ultimo.cfg;
    // reduced-motion y still congelan el parpadeo/estrellas: el claro queda quieto
    const tiempo = cfg && (cfg.reduced || cfg.still) ? 4.2 : t;
    estrellas(ctx, tiempo, s, k, fotoNocheP);
    farol(ctx, tiempo, s, k);
    piedra(ctx, tiempo, s, k);
    reliquia(ctx, tiempo, k, BOTE, '255, 231, 190', hoverBote, pulsoBote);
    reliquia(ctx, tiempo, k, BOTELLA, '198, 232, 255', hoverBotella, pulsoBotella);
    girasoles(ctx, tiempo, s, k);
    vapor(ctx, tiempo, s, k);
  }

  function state() {
    return {
      nota: notaApi ? notaApi.isOpen() : false,
      hoverCielo: hoverCielo,
      hoverPiedra: hoverPiedra,
      hoverBote: hoverBote,
      hoverBotella: hoverBotella,
      fotoNoche: fotoNocheP,
    };
  }

  /* Puntos ya proyectados al cielo (para tests/QA); solo lectura. */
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