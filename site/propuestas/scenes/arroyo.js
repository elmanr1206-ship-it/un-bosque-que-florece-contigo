/* Propuesta 5 · «Arroyo del bosque» — luz de tarde entre los troncos, agua y musgo.
   Inspiración: los interiores de bosque de Mark Ferrari y la luz de Eastward. */
(function () {
  'use strict';
  const S = window.SOLAZ;
  const W = S.W;
  const H = S.H;
  const Y_FAR = 112;
  const GAP = { x: 286, y: 12 };
  const SUN_W = { x: 196, y: 176 };
  const hex = S.hex;
  const clamp = S.clamp;
  const TAU = S.TAU;

  /* ---------- geometría del arroyo ---------- */
  function streamAt(y) {
    const k = clamp((y - Y_FAR) / (H - Y_FAR), 0, 1);
    const bend = Math.sin(k * 4.9 + 0.1);
    const wob = (S.fbm2(y * 0.085 + 2.3, 7.3, 2) - 0.5) * 7 * S.smooth(clamp(k * 3, 0, 1));
    const cx = 196 + 18 * bend - 6 * k + wob;
    const hw = (1.2 + Math.pow(k, 1.55) * 76) * (0.94 + 0.12 * S.fbm2(y * 0.06 + 3.1, 1.7, 2));
    return { cx, hw };
  }

  function groundTopAt(x) {
    const n = S.fbm2(x * 0.03 + 5.1, 9.7, 3) - 0.5;
    const dip = Math.exp(-Math.pow((x - 196) / 34, 2));
    return Math.round(120 + n * 16 - dip * 9);
  }

  function gapLight(x, y) {
    return Math.exp(-Math.pow((x - GAP.x) / 74, 2)) * Math.exp(-Math.pow((y - 26) / 84, 2));
  }

  function sunPatchAt(x, y) {
    const g = Math.exp(-Math.pow((x - SUN_W.x) / 23, 2) - Math.pow((y - SUN_W.y) / 13, 2));
    if (g < 0.015) return 0;
    // borde roto: el parche de sol no es un disco perfecto
    const wob = 0.64 + 0.74 * S.fbm2(x * 0.115 + 4.1, y * 0.19 + 2.7, 2);
    const hole = S.noise2(x * 0.41 + 1.3, y * 0.5 + 8.2);
    return g * wob * (hole < 0.3 ? 0.62 : 1);
  }

  function dappleAt(x, y) {
    const a = Math.exp(-Math.pow((x - 250) / 18, 2) - Math.pow((y - 168) / 11, 2));
    const b = 0.92 * Math.exp(-Math.pow((x - 112) / 25, 2) - Math.pow((y - 190) / 14, 2));
    const c = 0.62 * Math.exp(-Math.pow((x - 62) / 12, 2) - Math.pow((y - 150) / 8, 2));
    const g = Math.max(a, b, c);
    if (g < 0.02) return 0;
    return g * (0.64 + 0.66 * S.fbm2(x * 0.16 + 2.3, y * 0.22 + 6.1, 2));
  }

  /* ---------- tronco: silueta con raíces, corteza, musgo y luz rota ---------- */
  const TRUNK_RAMP_MID = ['#041318', '#06191d', '#0a2123', '#0d2927', '#11322c', '#183d32'];
  const TRUNK_RAMP_FG = ['#031014', '#05161a', '#081d1f', '#0a2425', '#0e2d2b', '#153c35'];
  function drawTrunk(ctx, x, w, yTop, yBot, opts) {
    const o = opts || {};
    const toHex = (c) => (typeof c === 'string' ? c : 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')');
    const ramp = (o.ramp || TRUNK_RAMP_MID).map(S.hex);
    const nR = ramp.length;
    const litLeft = o.litSide === 'left';
    const glow = o.glow == null ? 1 : o.glow;
    const warmA = S.hex(o.warmA || '#e2cf88');
    const warmB = S.hex(o.warmB || '#a89c5c');
    const rimC = S.hex(o.rimC || '#2c5643');
    const mossC = (o.mossC || ['#0d2826', '#16382e', '#274c38']).map(S.hex);
    const mossH = o.moss || 0;
    const flare = o.flare || 0;
    const bend = o.bend || 0;
    const taper = o.taper == null ? 0.18 : o.taper;
    const seed = o.seed == null ? x * 0.137 + w * 0.31 + 3.7 : o.seed;
    const curve = o.curve == null ? 1.2 : o.curve;
    const yFade = o.yFade == null ? 165 : o.yFade;
    const rimTop = o.rimTop || 0;
    const rimFade = o.rimTopFade == null ? 30 : o.rimTopFade;
    const hgt = Math.max(1, yBot - yTop);
    const lefts = new Int16Array(hgt);
    const rights = new Int16Array(hgt);
    const rampS = ramp.map(toHex);
    const warmAS = toHex(warmA), warmBS = toHex(warmB), rimCS = toHex(rimC);
    const rimCS2 = toHex(S.mixRgb(rimC, ramp[nR - 1], 0.38));
    const mossS = mossC.map(toHex);
    const lichenWarm = 'rgb(206,195,136)';
    const lichenCool = 'rgb(112,130,100)';
    const rimProfAt = (y) => clamp((y - rimTop) / rimFade, 0, 1) * clamp((yBot - y - 2) / 12, 0, 1);

    // silueta: centro con leve curvatura, afinado hacia arriba y ensanche de raíces
    for (let i = 0; i < hgt; i++) {
      const y = yTop + i;
      const k = i / hgt;
      const ctr = x + w * 0.5 + bend * Math.pow(1 - k, 1.5)
        + Math.sin(k * 5.2 + seed * 2.1) * curve * Math.sin(Math.PI * Math.min(1, k * 1.02));
      const half = w * 0.5 * (1 - taper * (1 - Math.pow(k, 0.8)));
      const rootK = flare > 0 ? Math.pow(clamp((k - 0.74) / 0.26, 0, 1), 1.8) : 0;
      const flL = rootK * flare * (0.68 + 0.55 * S.noise2(seed * 3 + 1.1, y * 0.12));
      const flR = rootK * flare * (0.68 + 0.55 * S.noise2(seed * 3 + 7.3, y * 0.12));
      lefts[i] = Math.round(ctr - half - flL);
      rights[i] = Math.round(ctr + half + flR);
    }

    // sombra de contacto en la base
    if (o.baseShadow !== false && flare > 0) {
      const L0 = lefts[hgt - 1], R0 = rights[hgt - 1];
      const cxb = (L0 + R0) / 2;
      const halfB = (R0 - L0) / 2 + w * 0.42;
      const yB = yBot - 2;
      for (let yy = -1; yy <= 3; yy++) {
        const sp = halfB + 1.5 - Math.abs(yy - 1) * 1.7;
        if (sp <= 0.5) continue;
        ctx.fillStyle = 'rgba(2,9,12,' + (0.5 - Math.abs(yy - 0.5) * 0.09).toFixed(2) + ')';
        ctx.fillRect(Math.round(cxb - sp), Math.round(yB + yy), Math.max(1, Math.round(sp * 2)), 1);
      }
    }

    // corteza, luz y musgo píxel a píxel
    for (let i = 0; i < hgt; i++) {
      const y = yTop + i;
      const k = i / hgt;
      const L = lefts[i];
      const R = rights[i];
      const ww = R - L;
      if (ww < 1) continue;
      const rimProf = rimProfAt(y);
      const yFadeK = clamp(1 - y / yFade, 0.06, 1);
      for (let px = L; px <= R; px++) {
        const u = (px - L) / ww;
        const distLit = litLeft ? u : 1 - u;
        const lum = Math.pow(1 - distLit, 1.15);
        let ti = 0.2 + lum * (nR - 0.7);
        // placas grandes de corteza
        ti += (S.fbm2(px * 0.11 + seed * 3.1, y * 0.035 + seed, 2) - 0.5) * 1.25;
        // fisuras verticales y crestas
        const groove = S.noise2(px * 0.52 + seed * 5.7, y * 0.038 + seed * 1.9);
        if (groove < 0.33) ti -= ((0.33 - groove) / 0.33) * 1.55;
        else if (groove > 0.68) ti += ((groove - 0.68) / 0.32) * 0.75;
        // vetas finas
        ti += (S.noise2(px * 1.31 + seed * 2.3, y * 0.09 + 4.1) - 0.5) * 0.62;
        // grietas horizontales cortas
        const crack = S.noise2(px * 0.1 + seed * 4.7, y * 0.74 + 1.3);
        if (crack > 0.8) ti -= (crack - 0.8) * 6.0;
        const idx = Math.max(0, Math.min(nR - 1, Math.floor(ti + 0.45)));
        let colS = rampS[idx];
        // liquen: motas pálidas dispersas
        const hs = Math.sin(px * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
        const hf = hs - Math.floor(hs);
        if (hf > (o.lichen == null ? 0.994 : 1 - o.lichen)) {
          colS = rimProf > 0.3 && glow > 0.55 && distLit < 0.55 ? lichenWarm : lichenCool;
        }
        // musgo: base irregular y, si se pide, manchas altas
        if (mossH > 0) {
          const mEdge = (k - (1 - mossH)) / Math.max(0.06, mossH);
          const mz = S.fbm2(px * 0.2 + seed * 7.1, y * 0.16 + seed * 2.9, 2);
          let cov = mEdge + (mz - 0.5) * 1.15;
          if (o.mossPatches) {
            const mp = S.fbm2(px * 0.13 + seed * 2.2, y * 0.085 + 8.4, 2);
            cov = Math.max(cov, (mp - (0.76 - o.mossPatches * 0.22)) * 5);
          }
          if (cov > 0.34 && distLit > 0.1) {
            const ml = clamp((1 - distLit) * 1.12 + (mz - 0.5) * 0.85 + (k - 0.5) * 0.15, 0, 1);
            colS = ml > 0.66 ? mossS[2] : ml > 0.36 ? mossS[1] : mossS[0];
          }
        }
        // luz de borde: fragmentos, no una línea continua
        const edge = litLeft ? px - L : R - px;
        if (rimProf > 0.04 && edge <= 1) {
          const rn = S.noise2(y * 0.31 + seed * 6.1, px * 0.12 + 1.7);
          const rn2 = S.noise2(y * 0.67 + seed * 2.3, 3.3);
          const warm = clamp(glow * rimProf * yFadeK * (0.3 + 1.05 * rn) * (0.55 + 0.85 * rn2), 0, 1.2);
          if (edge === 0) {
            if (warm > 0.86 && rn2 > 0.26) colS = warmAS;
            else if (warm > 0.6 && rn2 > 0.2) colS = warmBS;
            else if (rn > 0.36 && rimProf > 0.14) colS = rimCS;
          } else if (rn > 0.58 && rimProf > 0.22) {
            colS = warm > 0.72 ? warmBS : rimCS2;
          }
        }
        ctx.fillStyle = colS;
        ctx.fillRect(px, y, 1, 1);
      }
    }

    const sampleRow = (frac) => {
      const i = Math.max(0, Math.min(hgt - 1, Math.round(frac * (hgt - 1))));
      return { L: lefts[i], R: rights[i], y: yTop + i };
    };

    // ramas cortas / muñones que rompen la silueta de poste
    if (o.branches) {
      for (const br of o.branches) {
        const row = sampleRow(br.k);
        const side = br.side || -1;
        const dirLit = ((side < 0 && litLeft) || (side > 0 && !litLeft)) && br.lit !== false;
        const baseX = side < 0 ? row.L + 1 : row.R - 1;
        const len = br.len || 6;
        const rise = br.rise == null ? 0.55 : br.rise;
        const rp = rimProfAt(row.y);
        for (let j = 0; j < len; j++) {
          const t = j / Math.max(1, len - 1);
          const px = Math.round(baseX + side * j);
          const py = Math.round(row.y - j * rise - t * t * 1.8);
          const th = Math.max(1, Math.round(2.3 * (1 - t) + 0.55));
          for (let q = 0; q < th; q++) {
            let c = q === 0 ? rampS[Math.min(nR - 1, 2)] : rampS[0];
            if (q === 0 && dirLit && j > 1 && rp > 0.12) c = glow > 0.62 ? warmBS : rimCS2;
            if (q === th - 1 && th > 1) c = rampS[0];
            ctx.fillStyle = c;
            ctx.fillRect(px, py + q - (th > 1 ? 1 : 0), 1, 1);
          }
          if (j === len - 1) {
            ctx.fillStyle = dirLit && rp > 0.18 ? warmBS : 'rgb(32,70,52)';
            ctx.fillRect(px, py - 1, 1, 1);
            ctx.fillRect(px + side, py, 1, 1);
            ctx.fillRect(px - side * 0, py + 1, 1, 1);
          }
        }
      }
    }

    // nudos: abultamiento oval con anillo de corteza y sombra interior
    if (o.knots) {
      for (const kn of o.knots) {
        const row = sampleRow(kn.k);
        const uu = litLeft ? 1 - kn.u : kn.u;
        const kx = Math.round(row.L + (row.R - row.L) * clamp(uu, 0.25, 0.75));
        const ky = row.y;
        const kr = kn.r || 2;
        const rx = kr + 0.6, ry = kr * 0.86 + 0.4;
        const rp = rimProfAt(ky);
        for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
          for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
            const q = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
            if (q > 1.18) continue;
            const top = (-dy / ry) * 0.6 + ((litLeft ? -dx : dx) / rx) * 0.4;
            let c;
            if (q > 0.7) c = top > 0.22 ? (rp > 0.2 ? rimCS2 : rampS[nR - 2]) : rampS[1];
            else if (q > 0.28) c = rampS[Math.min(nR - 1, 1)];
            else c = rampS[0];
            ctx.fillStyle = c;
            ctx.fillRect(kx + dx, ky + dy, 1, 1);
          }
        }
        ctx.fillStyle = rampS[0];
        ctx.fillRect(kx, ky + Math.ceil(ry), 1, 2);
      }
    }

    // raíces que se abren sobre el suelo
    if (flare > 0 && o.roots !== false) {
      const rndR = S.rng(Math.floor(seed * 977) + 13);
      const yBase = yBot - 2;
      const Lr = lefts[Math.max(0, hgt - 3)];
      const Rr = rights[Math.max(0, hgt - 3)];
      const nRoots = o.rootCount || 4;
      for (let j = 0; j < nRoots; j++) {
        const side = j % 2 === 0 ? -1 : 1;
        const x0 = side < 0 ? Lr + 1 : Rr - 1;
        const len = (3.6 + rndR() * 4.8) * (0.55 + flare / 6) * (o.rootLen || 1);
        const drop = 0.4 + rndR() * 0.5;
        const steps = Math.max(3, Math.round(len));
        const wave = 0.6 + rndR() * 0.8;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const px = Math.round(x0 + side * s);
          const py = Math.round(yBase + t * drop * 6 + Math.sin(t * 2.4 + j * 1.7) * wave);
          const th = Math.max(1, Math.round((flare > 6 ? 2.7 : 2.1) * (1 - t) + 0.5));
          const topLit = rimProfAt(py) > 0.1 && ((side < 0 && litLeft) || (side > 0 && !litLeft)) && o.rootLit !== false;
          for (let q = 0; q < th; q++) {
            ctx.fillStyle = q === 0
              ? (topLit && s > 0 ? (glow > 0.6 ? warmBS : rimCS2) : rampS[1])
              : rampS[0];
            ctx.fillRect(px, py + q, 1, 1);
          }
        }
      }
    }
    return { lefts, rights, x, w, yTop, yBot, seed };
  }

  /* ---------- rocas (volumen facetado, musgo en la coronilla, brillo roto) ---------- */
  function drawRock(ctx, cx, cy, rx, ry, opts) {
    const o = opts || {};
    const pal = (o.pal || ['#0a2026', '#10292e', '#193a3b', '#285046', '#3e6a52']).map(S.hex);
    const moss = o.moss ? o.moss.map(S.hex) : null;
    const mossAmt = o.mossAmt == null ? 0.45 : o.mossAmt;
    const hi = S.hex(o.hi || '#c9bd7c');
    const hiThr = o.hiThr == null ? 0.86 : o.hiThr;
    // sombra de contacto: el canto se apoya en el mantillo
    if (o.shadow !== false) {
      const sy = Math.round(cy + ry);
      const sw = Math.round(rx * 1.12);
      for (let x = -sw; x <= sw; x++) {
        const e = 1 - Math.abs(x) / sw;
        if (e <= 0.04) continue;
        const wob = Math.round(Math.sin(x * 0.7 + cx * 0.4) * 0.6);
        ctx.fillStyle = 'rgba(2,10,13,' + (0.26 + e * 0.36).toFixed(2) + ')';
        ctx.fillRect(Math.round(cx + x), sy - 1 + wob, 1, e > 0.42 ? 2 : 1);
      }
    }
    const rxs = Math.ceil(rx) + 1;
    const rys = Math.ceil(ry) + 1;
    const seedA = cx * 0.137 + cy * 0.071 + 2.3;
    // contorno irregular: 7 radios suavizados
    const lobes = [];
    for (let i = 0; i < 7; i++) lobes.push(0.84 + 0.26 * S.noise2(cx * 0.31 + i * 1.7, cy * 0.27 + 4.1));
    for (let y = -rys; y <= rys; y++) {
      for (let x = -rxs; x <= rxs; x++) {
        const ang = Math.atan2(y / ry, x / rx);
        const ai = ((ang + Math.PI) / TAU) * 7;
        const i0 = Math.floor(ai) % 7;
        const i1 = (i0 + 1) % 7;
        const af = S.smooth(ai - Math.floor(ai));
        const rad = lobes[i0] * (1 - af) + lobes[i1] * af;
        const d = Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry));
        if (d > rad) continue;
        const px = Math.round(cx + x);
        const py = Math.round(cy + y);
        const up = -y / ry;
        const rt = x / rx;
        // caras: plano inclinado + facetas de ruido; luz desde arriba-derecha
        const face = S.fbm2(px * 0.17 + seedA, py * 0.15 + seedA * 0.7, 2);
        const fine = S.noise2(px * 0.52 + 1.3, py * 0.48 + 7.1);
        const grain = S.noise2(px * 1.13 + seedA, py * 1.04 + 2.2);
        const sc = up * 0.62 + rt * 0.58 + (face - 0.5) * 0.95 + (fine - 0.5) * 0.28;
        let ci = sc > 0.74 ? 4 : sc > 0.4 ? 3 : sc > 0.04 ? 2 : sc > -0.34 ? 1 : 0;
        // grieta / arista entre facetas
        if (Math.abs(fine - 0.48) < 0.035 && sc > -0.34) ci = Math.max(0, ci - 1);
        // grano mineral
        if (grain > 0.8 && ci < 4) ci = Math.min(4, ci + 1);
        else if (grain < 0.18 && ci > 0) ci = ci - 1;
        // bisel inferior: rebote frío del suelo o del agua
        if (up < -0.5 && rt > -0.1 && grain > 0.5) ci = Math.min(4, ci + 1);
        let col = pal[ci];
        // brillo cálido roto en la coronilla (nunca una franja entera)
        const topness = up * 0.7 + rt * 0.55;
        const bk = S.noise2(px * 0.44 + 5.7, py * 0.52 + 1.9);
        if (topness > hiThr && bk > 0.4) {
          const f = clamp((topness - hiThr) * 4.4 + (bk - 0.4) * 1.15, 0, 1);
          col = S.mixRgb(pal[Math.max(3, ci)], hi, f * 0.78);
        } else if (topness > hiThr - 0.1 && bk > 0.64 && ci >= 3) {
          col = S.mixRgb(pal[ci], hi, 0.3);
        }
        // musgo irregular pegado a la coronilla
        if (moss) {
          const mn = S.fbm2(px * 0.27 + 3.7, py * 0.23 + 8.1, 2);
          const cov = (up * 0.8 + rt * 0.32) * 0.8 + (mn - 0.5) * 1.08 - (1 - mossAmt) * 0.4;
          if (cov > 0.3) {
            const ml = clamp((cov - 0.3) * 2.5 + (fine - 0.5) * 0.35, 0, 0.999);
            const mi = Math.min(moss.length - 1, Math.floor(ml * moss.length));
            col = cov < 0.37 ? S.mixRgb(pal[Math.max(0, ci - 1)], moss[0], 0.7) : moss[mi];
          }
        }
        ctx.fillStyle = S.rgb(col);
        ctx.fillRect(px, py, 1, 1);
      }
    }
    // liquen: motas claras sobre las caras que miran a la luz
    if (o.lichen !== false) {
      const rnd = S.rng(Math.floor(cx * 131 + cy * 57) + 5);
      const n = Math.max(2, Math.round(rx * 0.6));
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU;
        const rr = 0.22 + rnd() * 0.58;
        const ox = Math.cos(a) * rx * rr;
        const oy = Math.sin(a) * ry * rr - ry * 0.12;
        const face = (-oy / ry) * 0.62 + (ox / rx) * 0.58;
        if (face < 0.16) continue;
        ctx.fillStyle = S.rgb(S.mixRgb(pal[3], hi, 0.45));
        ctx.fillRect(Math.round(cx + ox), Math.round(cy + oy), 1, 1);
      }
    }
  }

  /* ---------- arbusto: racimos de lóbulos con luz definida ---------- */
  function drawBush(ctx, cx, cy, rx, ry, seed, pal) {
    if (pal.shadow) {
      ctx.fillStyle = pal.shadow;
      const sy = cy + ry * 0.7;
      const sw = rx * 1.0;
      for (let x = -Math.floor(sw); x <= sw; x++) {
        const e = 1 - Math.pow(Math.abs(x) / sw, 1.6);
        if (e <= 0.02) continue;
        ctx.fillRect(Math.round(cx + x), Math.round(sy - ry * 0.1 * (1 - e)), 1, Math.max(1, Math.round(ry * 0.24 * e)));
      }
    }
    const rnd = S.rng(Math.floor(seed * 9973) + 17);
    const lobes = [];
    const n = 10 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (rnd() - 0.5) * 0.5;
      const rr = 0.6 + rnd() * 0.44;
      lobes.push({
        x: cx + Math.cos(a) * rx * 0.58 * rr,
        y: cy + Math.sin(a) * ry * 0.5 * rr - ry * 0.12,
        rx: rx * (0.2 + rnd() * 0.16),
        ry: ry * (0.27 + rnd() * 0.2),
      });
    }
    lobes.push({ x: cx - rx * 0.04, y: cy - ry * 0.1, rx: rx * 0.5, ry: ry * 0.58 });
    lobes.push({ x: cx + rx * 0.22, y: cy - ry * 0.3, rx: rx * 0.34, ry: ry * 0.4 });
    const x0 = Math.floor(cx - rx - 3);
    const x1 = Math.ceil(cx + rx + 3);
    const y0 = Math.floor(cy - ry - 3);
    const y1 = Math.ceil(cy + ry + 3);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let f = 0;
        for (let i = 0; i < lobes.length; i++) {
          const b = lobes[i];
          const dx = (x - b.x) / b.rx;
          const dy = (y - b.y) / b.ry;
          const q = 1 - dx * dx - dy * dy;
          if (q > 0) f += q;
        }
        if (f <= 0.1) continue;
        // contorno orgánico: el ruido muerde el borde para que no parezca una elipse
        const edgeN = S.noise2(x * 0.47 + seed * 5.1, y * 0.5 + seed * 2.3);
        if (f < 0.16 + edgeN * 0.3) continue;
        const lx = (x - cx) / rx;
        const ly = (y - cy) / ry;
        const light = lx * 0.4 - ly * 0.88;
        const nz = S.fbm2(x * 0.26 + seed * 3.1, y * 0.25 + seed * 1.7, 2);
        const fine = S.noise2(x * 0.78 + 2.1, y * 0.74 + seed);
        // huecos de sombra entre racimos de hojas
        const pocket = S.fbm2(x * 0.17 + 4.4, y * 0.21 + seed * 2.9, 2);
        let s = light * 0.8 + (nz - 0.5) * 0.68 + (fine - 0.5) * 0.28 + (f < 0.32 ? 0.05 : 0);
        if (pocket < 0.34) s -= (0.34 - pocket) * 1.55;
        let col;
        if (s > 0.5 && nz > 0.5 && fine > 0.44) col = pal.rim;
        else if (s > 0.28) col = pal.lit || pal.mid;
        else if (s > 0.06) col = pal.mid || pal.base;
        else if (s > -0.22) col = pal.base;
        else col = pal.dark;
        // hojas sueltas que reciben luz entre la masa
        if (s > 0.12 && s <= 0.5 && fine > 0.68 && nz > 0.46) col = pal.rim;
        if (f < 0.24 && s < 0.18) col = pal.dark;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  /* ---------- helecho: frondas curvas con foliolos ---------- */
  function drawFern(ctx, bx, by, size, dir, seed, dark) {
    const rnd = S.rng(seed * 131 + 7);
    const pal = dark
      ? { stem: '#0a2527', leaf: '#0f302c', lit: '#163d32', tip: '#1f4b38' }
      : { stem: '#194431', leaf: '#1b4c35', lit: '#2d6341', tip: '#6f8c55' };
    const fronds = 4;
    for (let i = 0; i < fronds; i++) {
      const t = i / (fronds - 1);
      const ang = -Math.PI / 2 + dir * (t - 0.42) * 1.45 + (rnd() - 0.5) * 0.1;
      const L = size * (0.7 + 0.32 * Math.sin(t * Math.PI) + rnd() * 0.08);
      const droop = (0.2 + t * 0.8) * size * 0.16;
      const steps = Math.max(6, Math.round(L));
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = -sa;
      const ny = ca;
      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        const px = Math.round(bx + ca * L * u);
        const py = Math.round(by + sa * L * u + droop * u * u);
        if (s % 2 === 0 && s < steps - 1 && u > 0.14) {
          const ll = Math.max(1, Math.round(size * 0.15 * Math.sin(Math.PI * Math.pow(u, 0.85))));
          for (let side = -1; side <= 1; side += 2) {
            const upSide = ny * side < 0;
            for (let k = 1; k <= ll; k++) {
              const fx = Math.round(px + nx * side * k);
              const fy = Math.round(py + ny * side * k - k * 0.35);
              const leafTip = k === ll && upSide && ll > 1 && (i + s) % 4 === 0 && u < 0.86;
              ctx.fillStyle = leafTip ? pal.tip : upSide ? pal.lit : pal.leaf;
              ctx.fillRect(fx, fy, 1, 1);
            }
          }
        }
        ctx.fillStyle = u > 0.84 ? pal.lit : pal.stem;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  /* ---------- mata de hierba ---------- */
  function drawGrassClump(ctx, x, y, h, n, seed, lit, dark) {
    const rnd = S.rng(seed * 77 + 3);
    const stems = dark
      ? ['#05171a', '#092123', '#103127']
      : ['#0b2425', '#14382c', '#26533a'];
    for (let i = 0; i < n; i++) {
      const bx = x + Math.round((rnd() - 0.5) * (n * 1.9));
      const bh = Math.max(2, Math.round(h * (0.55 + rnd() * 0.55)));
      const lean = (rnd() - 0.5) * 4.2 + (rnd() < 0.2 ? 1.6 : 0);
      const isLit = lit && rnd() < 0.6;
      for (let k = 0; k < bh; k++) {
        const u = k / bh;
        const px = Math.round(bx + lean * u * u);
        const py = y - k;
        let col = k === 0 ? stems[0] : stems[k > bh * 0.6 ? 2 : 1];
        if (isLit && k > bh * 0.58) col = k === bh - 1 ? '#7d9457' : '#356342';
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  /* ---------- tréboles ---------- */
  function drawClover(ctx, cx, cy, r, seed, lit) {
    const rnd = S.rng(Math.floor(seed * 53) + 11);
    const n = Math.max(5, Math.round(r * 0.66));
    const dark = '#0f3028';
    const base = '#1c4736';
    const mid = '#285d3f';
    const hi = lit ? '#4f7d4a' : '#356643';
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * r;
      const px = Math.round(cx + Math.cos(a) * d * 1.25);
      const py = Math.round(cy + Math.sin(a) * d * 0.58);
      const rr = 1 + Math.floor(rnd() * 2);
      ctx.fillStyle = base;
      ctx.fillRect(px - rr, py, rr * 2 + 1, 1);
      ctx.fillRect(px - rr, py + 1, rr * 2 + 1, 1);
      if (rr > 1) {
        ctx.fillRect(px - rr + 1, py - 1, rr * 2 - 1, 1);
        ctx.fillRect(px - rr + 1, py + 2, rr * 2 - 1, 1);
      }
      ctx.fillStyle = mid;
      ctx.fillRect(px - rr + 1, py, Math.max(1, rr * 2 - 2), 1);
      if (rnd() < 0.32) {
        ctx.fillStyle = hi;
        ctx.fillRect(px + (rr > 1 ? 1 : 0), py - (rr > 1 ? 1 : 0) + 1, 1, 1);
      }
      if (rnd() < 0.45) {
        ctx.fillStyle = dark;
        ctx.fillRect(px - rr + 1, py + (rr > 1 ? 2 : 1), Math.max(1, rr * 2 - 1), 1);
      }
    }
  }

  /* ---------- flores silvestres ---------- */
  function drawFlower(ctx, x, y, h, col, shade, center) {
    let hx = x;
    for (let k = 0; k < h; k++) {
      const px = Math.round(x + Math.sin(k * 0.55 + x) * 0.8);
      if (k > 0) {
        ctx.fillStyle = k < 2 ? '#19422f' : '#2b6040';
        ctx.fillRect(px, y - k, 1, 1);
      }
      if (k === 2 || k === h - 3) {
        ctx.fillStyle = '#2f6642';
        ctx.fillRect(px + 1, y - k, 2, 1);
      }
      if (k === h - 1) hx = px;
    }
    const hy = y - h;
    // flor silvestre: roseta de 3 filas (petalos claros, base en sombra, centro calido)
    ctx.fillStyle = shade;
    ctx.fillRect(hx - 2, hy, 5, 1);
    ctx.fillRect(hx - 1, hy + 1, 3, 1);
    ctx.fillStyle = col;
    ctx.fillRect(hx - 1, hy - 1, 3, 1);
    ctx.fillRect(hx - 2, hy, 2, 1);
    ctx.fillRect(hx + 1, hy, 2, 1);
    ctx.fillStyle = center;
    ctx.fillRect(hx, hy, 1, 1);
  }

  /* ---------- hongos ---------- */
  function drawMushrooms(ctx, x, y, seed) {
    const rnd = S.rng(seed * 89 + 5);
    const n = 3 + Math.floor(rnd() * 2);
    const items = [];
    for (let i = 0; i < n; i++) {
      const r = 2 + Math.floor(rnd() * 2);
      items.push({
        x: x + Math.round((rnd() - 0.5) * 14),
        y: y + Math.round((rnd() - 0.5) * 4),
        r,
        stem: 2 + Math.floor(rnd() * 2),
      });
    }
    items.sort((a, b) => a.y - b.y);
    for (let i = 0; i < items.length; i++) {
      const m = items[i];
      const r = m.r;
      const cb = m.y - m.stem; // fila inferior del sombrero
      ctx.fillStyle = '#d9cfa6';
      ctx.fillRect(m.x, cb + 1, 1, m.stem);
      ctx.fillStyle = '#9a8e6c';
      ctx.fillRect(m.x + 1, cb + 1, 1, m.stem);
      ctx.fillStyle = '#b8473a';
      ctx.fillRect(m.x - r, cb - 1, r * 2 + 1, 2);
      ctx.fillRect(m.x - r + 1, cb - 2, r * 2 - 1, 1);
      if (r > 2) ctx.fillRect(m.x - r + 2, cb - 3, r * 2 - 3, 1);
      ctx.fillStyle = '#e8c27c';
      ctx.fillRect(m.x + r - 2, cb - 2, Math.min(2, r - 1), 1);
      ctx.fillRect(m.x + r - 1, cb - 1, 1, 1);
      ctx.fillStyle = '#f5ead0';
      ctx.fillRect(m.x - r + 2, cb - 2, 1, 1);
      if (r > 2) ctx.fillRect(m.x, cb - 3, 1, 1);
      if (r > 1) {
        ctx.fillStyle = '#6e322c';
        ctx.fillRect(m.x - r + 1, cb + 1, r - 1, 1);
        ctx.fillRect(m.x + 2, cb + 1, r - 1, 1);
      }
    }
  }

  /* ---------- tronco caído con musgo ---------- */
  function drawLog(ctx, x0, y0, len, rad, seed, lit) {
    const ramp = ['#071a1a', '#0f2621', '#193629', '#254a33', '#365f40'].map(S.hex);
    const moss = ['#234c36', '#3c6a41', '#6d8a4d'].map(S.hex);
    const litTop = ['#8d9158', '#b3a868'].map(S.hex);
    // sombra de contacto
    for (let i = -2; i <= len + 2; i++) {
      const wy = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((i - len / 2) / (len / 2 + 1.5), 2))) * (rad + 1));
      ctx.fillStyle = 'rgba(3,11,13,0.42)';
      ctx.fillRect(x0 + i, y0 + wy, 1, 2);
    }
    for (let i = 0; i < len; i++) {
      const u = i / Math.max(1, len - 1);
      const taper = Math.pow(Math.sin(Math.PI * clamp(u * 0.92 + 0.05, 0, 1)), 0.35);
      const rr = rad * (0.62 + 0.38 * taper);
      const cy = y0 + Math.sin(u * 2.2 + seed) * 1.3;
      for (let dy = Math.ceil(-rr); dy <= Math.ceil(rr); dy++) {
        const q = dy / rr;
        if (Math.abs(q) > 1.02) continue;
        const nz = S.noise2(i * 0.31 + seed * 3.1, dy * 0.6 + seed * 1.7);
        let ti = clamp((1 - Math.abs(q)) * 0.6 + (-q + 1) * 0.28 + (nz - 0.5) * 0.42, 0, 0.999);
        // surcos de la corteza a lo largo
        if (S.noise2(i * 0.17 + seed, dy * 1.4 + 4.2) < 0.3) ti -= 0.16;
        let col = ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(ti * ramp.length)))];
        const top = q < -0.34;
        const mp = S.fbm2(i * 0.17 + seed * 2.3, dy * 0.4 + 7.1, 2);
        if (top && mp > 0.5) {
          const mi = clamp((-q - 0.3) * 1.3 + (mp - 0.5) * 1.6, 0, 0.999);
          col = moss[Math.max(0, Math.min(2, Math.floor(mi * 3)))];
        }
        if (top && q > -0.62 && lit && S.noise2(i * 0.45 + seed, 8.8) > 0.56) col = litTop[S.noise2(i * 0.8, 4.4) > 0.5 ? 1 : 0];
        ctx.fillStyle = S.rgb(col);
        ctx.fillRect(x0 + i, Math.round(cy + dy), 1, 1);
      }
    }
    // corte en la testa izquierda
    const er = rad * 0.6;
    for (let dy = -Math.ceil(er); dy <= Math.ceil(er); dy++) {
      for (let dx = 0; dx <= 2; dx++) {
        const q = Math.pow((dx - 0.8) / 2.1, 2) + Math.pow(dy / er, 2);
        if (q > 1) continue;
        ctx.fillStyle = q > 0.55 ? '#3b4a32' : (dx === 0 ? '#5e5a3c' : '#8a7c50');
        ctx.fillRect(x0 + dx, Math.round(y0 + dy), 1, 1);
      }
    }
  }

  /* ---------- dedaleras / campanillas altas ---------- */
  function drawFoxglove(ctx, x, y, h, seed, lit) {
    const rnd = S.rng(seed * 131 + 7);
    const stem = ['#183a2c', '#265339', '#3a6c45'];
    const bell = lit ? ['#9a5f9e', '#c98bc4', '#f0d2ea'] : ['#4f3b63', '#6d5486', '#9379a3'];
    const lean = (rnd() - 0.5) * 4;
    // hojas basales
    for (let i = 0; i < 5; i++) {
      const a = -1.3 + i * 0.62 + rnd() * 0.2;
      const lx = Math.round(x + Math.cos(a) * (3 + rnd() * 3));
      const ly = Math.round(y - 1 - Math.sin(a + 1.1) * 1.8);
      ctx.fillStyle = lit && i % 2 === 0 ? '#3f7048' : '#1c4634';
      ctx.fillRect(Math.min(x, lx), ly, Math.abs(lx - x) + 2, 1);
      ctx.fillStyle = '#123326';
      ctx.fillRect(Math.min(x, lx) + 1, ly + 1, Math.abs(lx - x) + 1, 1);
    }
    let tx = x, ty = y;
    for (let k = 1; k <= h; k++) {
      const u = k / h;
      tx = Math.round(x + lean * u * u + Math.sin(u * 5 + seed) * 0.7);
      ty = y - k;
      ctx.fillStyle = stem[k < h * 0.4 ? 0 : k < h * 0.75 ? 1 : 2];
      ctx.fillRect(tx, ty, 1, 1);
      if (k >= Math.round(h * 0.38) && k < h - 1) {
        const side = k % 2 === 0 ? 1 : -1;
        const bloom = k > h * 0.52 ? 2 : 1;
        const bx = tx + side;
        // campanilla colgante de 2-3 px
        ctx.fillStyle = S.rgb(bell[Math.min(2, bloom)]);
        ctx.fillRect(bx, ty, 2, 1);
        ctx.fillRect(bx + (side > 0 ? 1 : 0), ty + 1, 1, 1);
        ctx.fillStyle = S.rgb(bell[0]);
        ctx.fillRect(bx + (side > 0 ? 1 : 0), ty + 2, 1, 1);
        if (lit && k > h * 0.66) {
          ctx.fillStyle = S.rgb(bell[2]);
          ctx.fillRect(bx + (side > 0 ? 1 : 0), ty, 1, 1);
        }
      }
    }
    // punta de capullos
    ctx.fillStyle = S.rgb(bell[lit ? 1 : 0]);
    ctx.fillRect(tx, ty - 1, 1, 1);
    ctx.fillRect(tx + 1, ty, 1, 1);
  }

  function build() {
    const bg = S.canvas(W, H);
    const bgc = S.ctx2d(bg);

    /* ---------- tablas del arroyo ---------- */
    const SCX = new Float32Array(H);
    const SHW = new Float32Array(H);
    for (let y = 0; y < H; y++) {
      const s = streamAt(y);
      SCX[y] = s.cx;
      SHW[y] = s.hw;
    }
    const gy = new Int16Array(W);
    for (let x = 0; x < W; x++) gy[x] = groundTopAt(x);

    function onLand(x, y, margin) {
      const m = margin == null ? 2 : margin;
      const xi = Math.max(0, Math.min(W - 1, Math.round(x)));
      if (y < gy[xi] + 1) return false;
      if (y >= Y_FAR) {
        if (y >= H) return false;
        const yi = Math.round(y);
        if (Math.abs(x - SCX[yi]) <= SHW[yi] + m) return false;
      }
      return true;
    }

    function lightAt(x, y) {
      return Math.max(gapLight(x, y), sunPatchAt(x, y) * 1.15);
    }

    /* ---------- 1. fondo: luz atmosférica entre la arboleda lejana ---------- */
    (function paintBackdrop() {
      const RAMP = [
        '#03101a', '#05161f', '#071c26', '#0a232e', '#0c2b35', '#0f343d', '#123e45', '#15484b',
        '#1a5451', '#206056', '#286d5a', '#327a5e', '#3f8862', '#4f9567', '#61a06b', '#75aa70',
        '#8ab276', '#9eb97c', '#b1bf82', '#c2c489', '#d1c88f', '#ddca95', '#e7cd9b', '#efd2a2',
        '#f4d8a9', '#f8ddb0', '#fae2b8', '#fce8c0', '#fdeec9', '#fef3d2', '#fff8dc', '#fffce8',
      ].map(S.hex);
      const nR = RAMP.length;
      const img = bgc.createImageData(W, H);
      const d = img.data;
      const SUNX = 293, SUNY = 8, SL = -0.549;
      // abanico de haces que salen del sol; [inclinación extra, amplitud, ancho base]
      const RAYS = [
        [-0.26, 0.25, 5.2], [-0.12, 0.2, 4.2], [0.02, 0.3, 5.0],
        [0.15, 0.24, 4.4], [0.30, 0.2, 5.0], [-0.48, 0.16, 6.0], [0.52, 0.12, 6.4],
      ];
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          // resplandor del claro: luz cálida que se cuela arriba a la derecha
          const gx = (x - 288 + y * 0.10) / 78;
          const gy = (y - 14) / 106;
          const glow = Math.exp(-gx * gx - gy * gy);
          const cx0 = x - (SUNX + y * 0.10);
          const cy0 = (y - SUNY) / 22;
          const core = Math.exp(-(cx0 * cx0) / 620 - (cy0 * cy0) * 0.55);
          const disc = Math.exp(-((x - SUNX) * (x - SUNX) + (y - SUNY) * (y - SUNY) * 1.4) / 95);
          // neblina horizontal del fondo, rota en jirones
          const hzN = 0.6 + 0.6 * S.fbm2(x * 0.028 + 6.3, y * 0.052 + 1.9, 2);
          const hz = Math.exp(-Math.pow((y - 97) / 19, 2)) * (0.3 + 0.7 * Math.exp(-Math.pow((x - 246) / 150, 2))) * hzN;
          // nubes altas muy suaves, estiradas en horizontal, sólo cerca del claro
          const cld = S.fbm2(x * 0.016 + 2.6, y * 0.085 + 5.2, 2);
          const cldMask = Math.exp(-Math.pow((x - 292) / 68, 2) - Math.pow((y - 34) / 34, 2));
          // haces: abanico desde el sol, con borde suave y polvo
          let rays = 0;
          for (let i = 0; i < RAYS.length; i++) {
            const rd = RAYS[i];
            const slope = SL + rd[0];
            const dist = Math.max(0, y - SUNY);
            const off = SUNX + slope * dist;
            const wr = rd[2] + dist * 0.13;
            const dx = x - off;
            if (dx > wr * 2.6 || dx < -wr * 2.6) continue;
            rays += rd[1] * Math.exp(-(dx * dx) / (wr * wr)) * Math.exp(-dist / 165) * clamp(dist / 9, 0, 1);
          }
          rays *= 0.92 + 0.2 * S.noise2(x * 0.09 + 2.2, y * 0.055 + 6.4);
          // masas de follaje lejano en sombra + grano fino
          const md = S.fbm2(x * 0.024 + 3.1, y * 0.03 + 1.7, 2) - 0.5;
          const fine = S.noise2(x * 0.07 + 7.7, y * 0.08 + 2.2) - 0.5;
          let L = 0.03 + 0.58 * glow + 0.2 * core + 0.2 * disc + 0.16 * hz + 0.46 * rays + md * 0.1 + fine * 0.045;
          L += (cld - 0.5) * 0.16 * cldMask;
          // crepúsculo verde-azulado en el borde superior del claro
          const open = Math.exp(-Math.pow((x - 290 + y * 0.12) / 52, 2));
          L -= 0.05 * open * Math.exp(-Math.pow(y / 16, 2));
          // colina lejana azulada dentro de la abertura, con borde de luz
          const ridge = 89 + Math.sin(x * 0.05 + 1.2) * 3.2 + (S.fbm2(x * 0.036 + 2.2, 3.3, 2) - 0.5) * 9 - Math.exp(-Math.pow((x - 288) / 46, 2)) * 5;
          let ridgeMix = 0, ridgeRim = 0;
          if (x > 238 && x < 334 && y > ridge - 2) {
            ridgeMix = clamp((y - ridge + 1) / 3.5, 0, 1) * (0.5 + 0.3 * S.noise2(x * 0.12 + 1.1, 4.4));
            ridgeRim = clamp(1 - Math.abs(y - ridge) / 1.6, 0, 1) * clamp(1 - Math.abs(x - 286) / 48, 0, 1);
          }
          L *= 0.78 + 0.22 * Math.exp(-Math.pow((x - 264) / 188, 2));
          L *= 1 - 0.16 * clamp((y - 118) / 90, 0, 1);
          L = clamp(L, 0, 1) * (nR - 1);
          const lo = Math.floor(L);
          const idx = Math.min(nR - 1, lo + (L - lo > S.bayer(x, y) ? 1 : 0));
          const c = RAMP[idx];
          let rr = c[0], gg = c[1], bb = c[2];
          if (ridgeMix > 0) {
            // la colina lejana se funde con la neblina dorada
            const rm = ridgeMix * 0.55;
            rr = rr * (1 - rm) + 66 * rm;
            gg = gg * (1 - rm) + 112 * rm;
            bb = bb * (1 - rm) + 104 * rm;
            if (ridgeRim > 0.2) {
              const rimA = ridgeRim * 0.5;
              rr = rr * (1 - rimA) + 222 * rimA;
              gg = gg * (1 - rimA) + 208 * rimA;
              bb = bb * (1 - rimA) + 152 * rimA;
            }
          }
          const o = (y * W + x) * 4;
          d[o] = Math.round(rr); d[o + 1] = Math.round(gg); d[o + 2] = Math.round(bb); d[o + 3] = 255;
        }
      }
      bgc.putImageData(img, 0, 0);
    })();

    /* ---------- 2. bosque lejano por planos: copas, troncos, neblina, matorral ---------- */
    function drawFarTrunk(x, w, yTop, yBot, o) {
      const seed = o.seed == null ? x * 0.37 + 1.3 : o.seed;
      const litRight = o.litRight != null ? o.litRight : x + w * 0.5 < GAP.x;
      const body = o.body || [20, 56, 61];
      const dark = o.dark || [11, 38, 45];
      const mid = o.mid || [27, 68, 68];
      const lit = o.lit || [86, 116, 92];
      const warm = o.warm || [178, 168, 112];
      const glow = o.glow == null ? 0.55 : o.glow;
      const alpha = o.alpha == null ? 0.94 : o.alpha;
      const bend = o.bend == null ? (S.noise2(seed, 4.2) - 0.5) * 4 : o.bend;
      const taper = o.taper == null ? 0.3 : o.taper;
      const flare = o.flare == null ? Math.max(1, w * 0.55) : o.flare;
      const hgt = yBot - yTop;
      for (let i = 0; i < hgt; i++) {
        const y = yTop + i;
        const k = i / Math.max(1, hgt - 1);
        const ctr = x + w * 0.5 + bend * Math.pow(1 - k, 1.6) + Math.sin(k * 4.6 + seed) * 0.7;
        const hw = Math.max(0.7, w * 0.5 * (1 - taper * (1 - Math.pow(k, 0.85))));
        const rk = Math.pow(clamp((k - 0.72) / 0.28, 0, 1), 1.7);
        const flL = rk * flare * (0.55 + 0.5 * S.noise2(seed * 2.3, y * 0.17));
        const flR = rk * flare * (0.55 + 0.5 * S.noise2(seed * 2.9 + 4, y * 0.15));
        const L = Math.round(ctr - hw - flL);
        const R = Math.round(ctr + hw + flR);
        const mist = clamp((y - (yBot - 30)) / 30, 0, 1);
        const fade = (1 - mist * 0.5) * alpha;
        // luz de borde en tramos coherentes (no puntos sueltos)
        const runA = S.noise2(y * 0.085 + seed * 1.7, 3.1);
        const runB = S.noise2(y * 0.23 + seed * 3.3, 8.4);
        const rimOn = k < 0.8 && runA > 0.3 && runB > 0.2;
        for (let px = L; px <= R; px++) {
          const d = (px - ctr) / hw;
          const flarePx = Math.abs(d) > 1.02;
          let col;
          if (flarePx) {
            // ensanche de raíces: queda en sombra, con hebras de musgo oscuro
            col = S.noise2(px * 0.42 + seed * 2.7, y * 0.3) > 0.62 ? [17, 52, 53] : dark;
          } else if (d < -0.34) {
            col = litRight ? dark : mid;
          } else if (d > 0.34) {
            col = litRight ? mid : dark;
          } else {
            col = body;
          }
          const edge = litRight ? R - px : px - L;
          if (!flarePx && edge === 0 && rimOn) {
            col = glow > 0.8 && runA > 0.66 && runB > 0.5 ? warm : lit;
          } else if (!flarePx && edge === 1 && rimOn && runB > 0.5) {
            col = lit;
          }
          bgc.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (fade * (1 - rk * 0.24)).toFixed(2) + ')';
          bgc.fillRect(px, y, 1, 1);
        }
        // una ramita corta y quiebreada, del color del tronco (nunca dorada)
        if (o.branches && o.branches.indexOf(i) >= 0 && k < 0.72) {
          const side = litRight ? 1 : -1;
          const bx = side > 0 ? Math.round(ctr + hw) - 1 : Math.round(ctr - hw) + 1;
          const bl = 3 + (i % 3);
          for (let j = 1; j <= bl; j++) {
            const px = bx + side * Math.round(j * 0.9);
            const py = y - Math.round(j * 0.7 + j * j * 0.07);
            const bc = j === bl ? mid : dark;
            bgc.fillStyle = 'rgba(' + bc[0] + ',' + bc[1] + ',' + bc[2] + ',' + (fade * 0.9).toFixed(2) + ')';
            bgc.fillRect(px, py, 1, 1);
            if (j === bl - 1) bgc.fillRect(px, py + 1, 1, 1);
          }
        }
      }
    }

    // 2a. copas lejanas (masas azul-verdosas con borde encendido hacia el claro)
    (function paintFarCanopy() {
      const rnd = S.rng(5120);
      const blobs = [];
      const add = (x, y, rx, ry, a) => blobs.push({ x, y, rx, ry, a: a == null ? 1 : a });
      for (let x = -18; x < 214; x += 15 + rnd() * 9) add(x, 34 + rnd() * 15, 17 + rnd() * 8, 13 + rnd() * 6);
      for (let x = -10; x < 236; x += 17 + rnd() * 10) add(x, 56 + rnd() * 12, 14 + rnd() * 7, 10 + rnd() * 5, 0.8 + rnd() * 0.2);
      for (let x = 115; x < 246; x += 18 + rnd() * 10) add(x, 72 + rnd() * 8, 12 + rnd() * 6, 7 + rnd() * 4, 0.72 + rnd() * 0.2);
      // copas que enmarcan el claro
      add(243, 44, 12, 10, 0.95);
      add(250, 27, 10, 9, 0.9);
      add(232, 22, 12, 9, 0.85);
      // lado derecho del claro
      for (let x = 327; x < W + 20; x += 14 + rnd() * 8) add(x, 22 + rnd() * 13, 16 + rnd() * 8, 12 + rnd() * 6);
      for (let x = 336; x < W + 16; x += 16 + rnd() * 9) add(x, 48 + rnd() * 10, 13 + rnd() * 7, 9 + rnd() * 5, 0.82 + rnd() * 0.2);
      add(332, 34, 11, 9, 0.92);
      add(324, 50, 10, 8, 0.82);
      // apenas unas briznas de copa lejana pegadas al borde de la masa (nada flotando en el claro)
      add(240, 52, 9, 7, 0.8);
      const CANF = {
        deep: hex('#0c2c36'), dark: hex('#10353e'), base: hex('#153f45'), mid: hex('#1a494a'),
        leaf: hex('#20554e'), light: hex('#2c6353'), rimC: hex('#567f62'), rimB: hex('#8b9a6b'),
        rimA: hex('#c2b77c'), rimHi: hex('#ead79a'),
      };
      for (let y = 6; y < 86; y++) {
        for (let x = 0; x < W; x++) {
          let f = 0, gxv = 0, gyv = 0;
          for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const dx = (x - b.x) / b.rx;
            const dy = (y - b.y) / b.ry;
            const q = 1 - dx * dx - dy * dy;
            if (q > 0) {
              const wq = q * b.a;
              f += wq;
              gxv += (-2 * dx / b.rx) * wq;
              gyv += (-2 * dy / b.ry) * wq;
            }
          }
          if (f <= 0.08) continue;
          const gm = Math.sqrt(gxv * gxv + gyv * gyv) || 1;
          const nx = -gxv / gm, ny = -gyv / gm;
          const edge = clamp(1 - (f - 0.08) / 0.34, 0, 1);
          const leaf = S.fbm2(x * 0.17 + 2.2, y * 0.2 + 5.1, 2);
          const fine = S.noise2(x * 0.44 + 1.3, y * 0.47 + 6.7);
          let col;
          if (f > 0.9) col = leaf > 0.52 ? CANF.base : CANF.mid;
          else if (f > 0.5) col = leaf > 0.5 ? CANF.mid : CANF.base;
          else col = leaf > 0.45 ? CANF.leaf : CANF.base;
          if (leaf < 0.34) col = f > 0.6 ? CANF.dark : CANF.deep;
          // luz del claro y borde
          const dxg = GAP.x - x, dyg = 16 - y;
          const dg = Math.sqrt(dxg * dxg + dyg * dyg) || 1;
          const facing = clamp((nx * dxg + ny * dyg) / dg * 0.95 - ny * 0.14, 0, 1);
          const gl = Math.exp(-Math.pow((x - GAP.x) / 86, 2) - Math.pow((y - 22) / 52, 2));
          const strength = edge * facing * clamp(gl * 1.55, 0, 1);
          if (strength > 0.14) {
            const brk = S.noise2(x * 0.4 + 1.7, y * 0.46 + 3.3);
            if (brk > 0.7 - strength * 0.36) {
              if (strength > 0.58 && fine > 0.48) col = CANF.rimHi;
              else if (strength > 0.47) col = fine > 0.5 ? CANF.rimA : CANF.rimB;
              else if (strength > 0.33) col = fine > 0.52 ? CANF.rimB : CANF.rimC;
              else if (strength > 0.22) col = fine > 0.55 ? CANF.rimC : CANF.light;
              else col = CANF.leaf;
            } else if (edge > 0.5) col = CANF.base;
          } else if (edge > 0.42) col = ny > 0.12 ? CANF.base : (leaf > 0.54 ? CANF.mid : CANF.leaf);
          bgc.fillStyle = S.rgb(col);
          bgc.fillRect(x, y, 1, 1);
        }
      }
    })();

    // 2b. troncos muy lejanos (plano A)
    {
      const farA = [
        [6, 2, 34, 110, 0.35], [16, 3, 30, 108, 0.4], [30, 2, 36, 111, 0.45], [43, 3, 28, 108, 0.42],
        [56, 2, 34, 110, 0.5], [70, 3, 26, 111, 0.46], [83, 2, 33, 108, 0.4], [97, 3, 29, 110, 0.52],
        [111, 2, 35, 109, 0.44], [127, 3, 28, 111, 0.5], [140, 2, 34, 108, 0.46], [155, 3, 30, 110, 0.55],
        [170, 2, 27, 109, 0.48], [185, 3, 33, 111, 0.54], [201, 2, 30, 109, 0.5], [217, 3, 27, 111, 0.58],
        [232, 2, 32, 110, 0.6], [246, 2, 25, 107, 0.7],
        [331, 3, 24, 110, 0.72], [346, 2, 30, 108, 0.58], [360, 3, 26, 111, 0.6], [373, 2, 32, 109, 0.52], [382, 3, 25, 111, 0.5],
      ];
      for (let i = 0; i < farA.length; i++) {
        const t = farA[i];
        const near = Math.exp(-Math.pow((t[0] - GAP.x) / 86, 2));
        drawFarTrunk(t[0], t[1], t[2], t[3], {
          seed: i * 2.37 + 1.1,
          glow: t[4],
          alpha: 0.62 + near * 0.25,
          bend: (S.noise2(i * 1.7, 2.2) - 0.5) * 5,
          taper: 0.34,
          flare: 1.1,
          body: near > 0.4 ? [24, 60, 62] : [18, 48, 55],
          dark: [10, 34, 42], mid: [30, 68, 67],
          lit: [78, 108, 90], warm: [186, 172, 118],
          litRight: t[0] < GAP.x,
        });
      }
    }

    // 2c. cortinas de neblina que separan los planos del bosque
    function paintMist(y0, y1, strength, seed, warmBias) {
      for (let y = y0; y <= y1; y++) {
        for (let x = 0; x < W; x++) {
          const wob = (S.noise2(x * 0.035 + seed, y * 0.09 + seed * 1.7) - 0.5) * 14;
          const band = Math.exp(-Math.pow((y - (y0 + y1) * 0.5 - wob) / ((y1 - y0) * 0.34), 2));
          if (band < 0.03) continue;
          const wisps = S.fbm2(x * 0.028 + seed * 2.1, y * 0.1 + seed, 2);
          const a = band * clamp(wisps * 1.5 - 0.38, 0, 1) * strength;
          if (a < 0.02) continue;
          const wg = Math.exp(-Math.pow((x - GAP.x + 18) / 92, 2));
          const wm = clamp(wg * warmBias, 0, 1);
          // color: turquesa fría lejos del claro, crema cálida cerca
          const r = Math.round(112 + 122 * wm);
          const g = Math.round(150 + 62 * wm);
          const b = Math.round(146 + 8 * wm);
          bgc.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
          bgc.fillRect(x, y, 1, 1);
        }
      }
    }
    paintMist(66, 120, 0.5, 3.1, 0.82);

    // 2d. troncos lejanos cercanos (plano B)
    {
      const farB = [
        [22, 4, 28, 119, 0.62, -1.6, [0.4, 0.72]], [38, 3, 36, 117, 0.55, 1.3, [0.5, 0.78]],
        [67, 5, 24, 122, 0.78, 2.1, [0.42, 0.7]], [92, 3, 31, 118, 0.56, -1.2, [0.48, 0.8]],
        [121, 4, 26, 120, 0.7, 1.7, [0.44, 0.68]], [151, 3, 34, 117, 0.54, -0.9, [0.52, 0.76]],
        [179, 4, 29, 121, 0.66, 1.9, [0.4, 0.74]], [213, 3, 32, 118, 0.58, -1.4, [0.46, 0.78]],
        [232, 5, 27, 121, 0.8, 1.0, [0.42, 0.7]],
        [316, 4, 30, 120, 0.74, 1.4, [0.44, 0.72]], [337, 3, 34, 118, 0.6, -1.1, [0.5, 0.76]],
        [366, 5, 25, 122, 0.64, 2.0, [0.42, 0.7]], [382, 3, 29, 119, 0.56, 1.2, [0.48, 0.74]],
      ];
      for (let i = 0; i < farB.length; i++) {
        const t = farB[i];
        drawFarTrunk(t[0], t[1], t[2], t[3], {
          seed: i * 3.11 + 7.7, glow: t[4], bend: t[5], taper: 0.3, flare: 1.8,
          branches: [Math.round((t[3] - t[2]) * t[6][0]), Math.round((t[3] - t[2]) * t[6][1])],
          body: [13, 42, 49], dark: [8, 28, 36], mid: [19, 54, 58],
          lit: [62, 100, 86], warm: [186, 172, 118], alpha: 0.97,
          litRight: t[0] + t[1] * 0.5 < GAP.x,
        });
      }
    }

    // 2e. matorral lejano que funde los troncos con el suelo
    (function paintFarUndergrowth() {
      const prof = new Float32Array(W);
      for (let x = 0; x < W; x++) {
        const a = S.fbm2(x * 0.045 + 1.3, 2.2, 2) - 0.5;
        const b = S.noise2(x * 0.16 + 5.1, 4.7) - 0.5;
        const c = S.noise2(x * 0.42 + 2.3, 8.1) - 0.5;
        let h = 106 + Math.round(a * 12 + b * 5 + c * 2);
        if (x > 248 && x < 326) h += 2;
        prof[x] = h;
      }
      for (let x = 0; x < W; x++) {
        const top = prof[x];
        const gl = Math.exp(-Math.pow((x - (GAP.x - 14)) / 74, 2));
        for (let y = top; y < 128; y++) {
          if (y >= gy[Math.min(W - 1, x)] + 1) break;
          const d = y - top;
          const nz = S.noise2(x * 0.21 + 3.4, y * 0.27 + 1.6);
          const leaf = S.noise2(x * 0.55 + 1.1, y * 0.6 + 4.2);
          let col;
          if (d < 2) col = gl > 0.34 && nz > 0.4 ? [104, 130, 92] : [30, 74, 70];
          else if (d < 5) col = gl > 0.24 && nz > 0.52 ? [66, 102, 84] : (nz > 0.45 ? [23, 60, 62] : [16, 47, 54]);
          else col = nz > 0.56 ? [18, 52, 56] : leaf > 0.46 ? [12, 40, 47] : [9, 32, 40];
          if (leaf < 0.22 && d < 8) col = [36, 80, 74];
          bgc.fillStyle = S.rgb(col);
          bgc.fillRect(x, y, 1, 1);
        }
      }
      // matas y helechos lejanos que sobresalen de la línea
      const rndU = S.rng(8123);
      for (let i = 0; i < 46; i++) {
        const x = 4 + Math.floor(rndU() * (W - 8));
        if (x > 252 && x < 318 && rndU() < 0.7) continue;
        const y = Math.round(prof[x]) + 1;
        const h = 2 + Math.floor(rndU() * 5);
        const gl = Math.exp(-Math.pow((x - (GAP.x - 14)) / 70, 2));
        for (let k = 0; k < h; k++) {
          const px = x + Math.round(Math.sin(k * 0.8 + i) * 1.3);
          bgc.fillStyle = k === h - 1 && gl > 0.3 && rndU() < 0.7 ? 'rgb(122,142,98)' : k > h * 0.4 ? 'rgb(25,66,64)' : 'rgb(14,45,52)';
          bgc.fillRect(px, y - k, 1, 1);
        }
      }
    })();

    // 2f. segunda neblina, baja y dorada, delante del plano B
    paintMist(92, 126, 0.34, 7.3, 0.95);
    paintMist(78, 112, 0.16, 9.9, 0.6);

    /* ---------- 3. arbustos del horizonte ---------- */
    const palHorizon = { dark: '#071c20', base: '#0a2526', mid: '#0f3129', lit: '#1a4432', rim: '#3d6b45', shadow: 'rgba(4,14,18,0.32)' };
    const horizonBushes = [
      [30, 134, 26, 11, 1],
      [74, 128, 22, 10, 2],
      [120, 131, 18, 8, 3],
      [154, 126, 13, 7, 4],
      [236, 128, 15, 7, 5],
      [266, 134, 20, 9, 6],
      [310, 130, 24, 10, 7],
      [350, 136, 24, 10, 8],
    ];
    for (const b of horizonBushes) {
      drawBush(bgc, b[0], b[1], b[2], b[3], b[4], palHorizon);
    }

    /* ---------- 4. troncos medios ---------- */
    const midTrunks = [
      { x: 14, w: 11, flare: 4.4, glow: 0.46, side: 'right', rimTop: 16, bend: 1.6, seed: 2.3,
        branches: [{ k: 0.4, side: 1, len: 5, rise: 0.5, lit: false }, { k: 0.62, side: -1, len: 4, rise: 0.55 }],
        knots: [{ k: 0.5, u: 0.62, r: 2 }], moss: 0.3, mossPatches: 0.34 },
      { x: 63, w: 8, flare: 3.4, glow: 0.52, side: 'right', rimTop: 18, bend: -1.2, seed: 5.1,
        branches: [{ k: 0.3, side: -1, len: 4, rise: 0.55 }, { k: 0.56, side: 1, len: 5, rise: 0.48 }],
        knots: [{ k: 0.44, u: 0.58, r: 2 }], moss: 0.32, mossPatches: 0.4 },
      { x: 108, w: 10, flare: 4.2, glow: 0.74, side: 'right', rimTop: 18, bend: -1.8, seed: 8.4,
        branches: [{ k: 0.34, side: 1, len: 6, rise: 0.46 }, { k: 0.58, side: 1, len: 4, rise: 0.5 }, { k: 0.48, side: -1, len: 4, rise: 0.55 }],
        knots: [{ k: 0.52, u: 0.6, r: 2 }, { k: 0.7, u: 0.42, r: 1 }], moss: 0.34, mossPatches: 0.42, lichen: 0.02 },
      { x: 236, w: 8, flare: 3.8, glow: 1.02, side: 'right', rimTop: 20, bend: 1.3, seed: 11.7,
        branches: [{ k: 0.28, side: 1, len: 6, rise: 0.5 }, { k: 0.5, side: 1, len: 4, rise: 0.46 }, { k: 0.4, side: -1, len: 4, rise: 0.52 }],
        knots: [{ k: 0.62, u: 0.56, r: 2 }], moss: 0.36, mossPatches: 0.46, lichen: 0.025 },
      { x: 328, w: 10, flare: 5, glow: 1.05, side: 'left', rimTop: 34, bend: -1.6, seed: 14.2,
        branches: [{ k: 0.24, side: -1, len: 7, rise: 0.46 }, { k: 0.44, side: -1, len: 5, rise: 0.5 }, { k: 0.36, side: 1, len: 5, rise: 0.52 }],
        knots: [{ k: 0.56, u: 0.6, r: 2 }], moss: 0.3, mossPatches: 0.38, lichen: 0.02 },
      { x: 344, w: 8, flare: 3.2, glow: 0.8, side: 'left', rimTop: 36, bend: 1.1, seed: 17.9,
        branches: [{ k: 0.34, side: -1, len: 5, rise: 0.5 }, { k: 0.6, side: -1, len: 4, rise: 0.55 }],
        knots: [{ k: 0.46, u: 0.44, r: 2 }], moss: 0.3, mossPatches: 0.3 },
    ];
    for (const t of midTrunks) {
      const bot = gy[Math.min(W - 1, t.x + (t.w >> 1))] + 12;
      drawTrunk(bgc, t.x, t.w, -2, bot, {
        glow: t.glow,
        litSide: t.side,
        moss: t.moss,
        mossPatches: t.mossPatches,
        lichen: t.lichen,
        flare: t.flare,
        rimTop: t.rimTop,
        bend: t.bend,
        taper: 0.22,
        seed: t.seed,
        branches: t.branches,
        knots: t.knots,
        rootCount: 4,
        rootLen: 1.05,
      });
    }

    /* ---------- 5. suelo del bosque ---------- */
    const G_RAMP = ['#1e4635', '#1a4032', '#163a2f', '#12342c', '#0f2d2a', '#0c2828', '#0a2325', '#081f22', '#061b1f', '#05181c', '#04151a'].map(S.hex);
    const nGG = G_RAMP.length;
    // sombras alargadas de los troncos medios (la luz viene del claro, arriba a la derecha)
    const SHADOW_SLOPE = 0.54;
    const trunkShadows = midTrunks.map((t) => [t.x + t.w * 0.5 + 1, t.w * 0.6 + 1.6]);
    // franja de luz que cae del claro hacia el parche de sol
    const BLX = SUN_W.x - GAP.x, BLY = SUN_W.y - 112;
    const BL2 = BLX * BLX + BLY * BLY, BL = Math.sqrt(BL2);
    for (let x = 0; x < W; x++) {
      const top = gy[x];
      for (let y = top; y < H; y++) {
        const k = clamp((y - top) / (H - top), 0, 1);
        const yy = y - top;
        let g = Math.pow(k, 0.86) * (nGG - 1);
        // bandas amplias de luz y sombra del dosel, estiradas hacia el observador
        const band = S.fbm2((x + SHADOW_SLOPE * yy) * 0.02 + 3.7, yy * 0.075 + 1.1, 2);
        g += (band - 0.5) * 3.2;
        g += (S.fbm2(x * 0.026 + 1.9, y * 0.05 + 3.3, 2) - 0.5) * 1.55;
        g += (S.noise2(x * 0.15 + 3.1, y * 0.19 + 5.4) - 0.5) * 1.15;
        // mantillo: grano fino de hojas y tierra
        g += (S.noise2(x * 0.55 + 7.7, y * 0.62 + 1.3) - 0.5) * 0.72;
        // sombra proyectada de los troncos
        let sh = 0;
        for (const q of trunkShadows) {
          const d = Math.abs(x + SHADOW_SLOPE * yy - q[0]) - (q[1] + yy * 0.034);
          if (d < 4.5) {
            const e = d < 0 ? 1 : 1 - d / 4.5;
            const fl = 0.7 + 0.3 * S.noise2(x * 0.23 + 4.4, y * 0.14 + 1.9);
            sh = Math.max(sh, e * fl * Math.exp(-yy / 92));
          }
        }
        g += sh * 2.15;
        // luz cálida derramada por el claro a lo largo de su franja
        const rx0 = x - GAP.x, ry0 = y - 112;
        const a = (rx0 * BLX + ry0 * BLY) / BL2;
        const b = (rx0 * -BLY + ry0 * BLX) / BL;
        if (a > -0.1 && a < 1.7) {
          const wid = 17 + Math.max(0, a) * 26;
          const pool = Math.exp(-Math.pow((a - 0.86) / 0.62, 2) - Math.pow(b / wid, 2));
          const pn = 0.42 + 0.75 * S.fbm2(x * 0.055 + 2.2, y * 0.085 + 5.9, 2);
          g -= pool * pn * 1.75;
        }
        const idx = Math.max(0, Math.min(nGG - 1, Math.floor(g + 0.35)));
        let c = S.rgb(G_RAMP[idx]);
        if (y >= Y_FAR - 8) {
          const dp = dappleAt(x, y);
          if (dp > 0.05) {
            const dn = S.fbm2(x * 0.16 + 4.2, y * 0.24 + 1.8, 2);
            const fineHole = S.noise2(x * 0.7 + 9.1, y * 0.85 + 2.4);
            let df = dp + (dn - 0.5) * 0.42 + (S.noise2(x * 0.3 + 1.3, y * 0.36 + 6.1) - 0.5) * 0.24;
            if (fineHole < 0.32) df -= (0.32 - fineHole) * 0.78;
            if (df > 0.84) c = '#8f9358';
            else if (df > 0.65) c = '#6a8750';
            else if (df > 0.47) c = '#4a7647';
            else if (df > 0.31) c = '#356043';
            else if (df > 0.2) c = '#284e3b';
          }
        }
        if (y >= Y_FAR) {
          const distW = Math.abs(x - SCX[y]) - SHW[y];
          if (distW > 0 && distW < 15) {
            const mn = S.noise2(x * 0.17 + 3.1, y * 0.21 + 7.7);
            const mf = (1 - distW / 15) * (0.62 + 0.55 * mn);
            const dp = dappleAt(x, y);
            if (distW <= 1.6) c = '#0b2527';
            else if (distW <= 3.2) c = mn > 0.52 ? '#173a30' : '#0d2828';
            else if (mf > 0.62) c = dp > 0.24 && mf > 0.74 ? '#5c7f4a' : '#3a6846';
            else if (mf > 0.42) c = '#29553f';
            else if (mf > 0.26) c = '#1e4437';
          }
        }
        bgc.fillStyle = c;
        bgc.fillRect(x, y, 1, 1);
      }
    }

    // --- riqueza del suelo: deriva de hojas, flores diminutas, musgo y raíces ---
    {
      const rndLf = S.rng(9221);
      // deriva de hojas caídas (cálida en los parches de sol, fría en sombra)
      const drifts = [
        [92, 170, 46, 9], [150, 190, 30, 7], [264, 160, 34, 7],
        [312, 186, 44, 10], [56, 142, 30, 6], [246, 206, 34, 6],
        [180, 142, 26, 5], [346, 158, 24, 5],
      ];
      for (const dr of drifts) {
        const dx = dr[0], dy = dr[1], spread = dr[2], n = dr[3];
        for (let i = 0; i < n * 6; i++) {
          const a = rndLf() * TAU, d = Math.sqrt(rndLf());
          const x = Math.round(dx + Math.cos(a) * d * spread);
          const y = Math.round(dy + Math.sin(a) * d * spread * 0.34);
          if (x < 2 || x >= W - 2 || y < 126 || y >= H - 1 || !onLand(x, y, 2)) continue;
          if (rndLf() < d * 0.5) continue;
          const dp = dappleAt(x, y), gl = gapLight(x, y);
          const wn = S.noise2(x * 0.21 + 1.4, y * 0.31 + 7.7);
          const r = rndLf();
          let c;
          if (dp > 0.2 || gl > 0.4) {
            c = wn > 0.66 ? '#b59a58' : wn > 0.44 ? '#8f6c3c' : '#6b4c2e';
            if (r > 0.86) c = '#d6bc74';
          } else {
            c = wn > 0.62 ? '#54432c' : wn > 0.36 ? '#403527' : '#2c2a23';
          }
          bgc.fillStyle = c;
          bgc.fillRect(x, y, r > 0.62 ? 2 : 1, 1);
          if (r > 0.8) bgc.fillRect(x + 1, y - 1, 1, 1);
          if (r < 0.16) { bgc.fillStyle = '#0a1f21'; bgc.fillRect(x, y + 1, 2, 1); }
        }
      }
      // flores diminutas de pradera: motas de color (azul, crema, rosa, malva)
      const specks = ['#a9c7d8', '#e9e2c2', '#e3b2ae', '#f2d796', '#c3b2dd', '#e9e2c2'];
      for (let i = 0; i < 520; i++) {
        const x = 4 + Math.floor(rndLf() * (W - 8));
        const y = 128 + Math.floor(rndLf() * (H - 132));
        if (!onLand(x, y, 3)) continue;
        const cl = S.fbm2(x * 0.06 + 3.3, y * 0.1 + 1.3, 2);
        if (rndLf() > 0.16 + (cl - 0.38) * 1.15) continue;
        const lit = dappleAt(x, y) > 0.24 || gapLight(x, y) > 0.36;
        if (!lit && rndLf() < 0.6) continue;
        const c = specks[Math.floor(rndLf() * specks.length)];
        if (rndLf() < 0.42) {
          bgc.fillStyle = '#1c4433';
          bgc.fillRect(x, y, 1, 2);
          bgc.fillStyle = c;
          bgc.fillRect(x - 1, y - 1, 3, 1);
          bgc.fillRect(x, y - 2, 1, 1);
        } else {
          bgc.fillStyle = c;
          bgc.fillRect(x, y, 1, 1);
          if (rndLf() < 0.3) { bgc.fillStyle = '#1c4433'; bgc.fillRect(x, y + 1, 1, 1); }
        }
      }
      // raíces que salen de los troncos medios y recorren el mantillo
      const groundRoot = (x0, y0, x1, y1, lit, seed) => {
        const dx = x1 - x0, dy = y1 - y0;
        const steps = Math.max(8, Math.round(Math.sqrt(dx * dx + dy * dy) * 1.5));
        const arch = Math.sin(seed * 2.7) * 2.2;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const sf = Math.sin(u * Math.PI);
          const px = Math.round(x0 + dx * u + Math.sin(u * 3.4 + seed * 1.9) * 0.9 * sf);
          const py = Math.round(y0 + dy * Math.pow(u, 1.15) + arch * sf);
          if (py < 0 || py >= H || px < 0 || px >= W || !onLand(px, py, 1)) continue;
          const th = Math.max(1, Math.round(3.8 * Math.pow(1 - u, 1.25) + 0.6));
          // sombra de contacto
          if (th < H - py - 1) {
            bgc.fillStyle = '#05191c';
            bgc.fillRect(px, py + th, 1, 1);
          }
          // cuerpo oscuro con flanco inferior más frío
          bgc.fillStyle = '#0a2425';
          bgc.fillRect(px, py, 1, th);
          if (th > 1) {
            bgc.fillStyle = '#05181c';
            bgc.fillRect(px, py + th - 1, 1, 1);
          }
          // luz superior rota (sólo algunos tramos)
          const ln = S.noise2(px * 0.33 + 2.7, py * 0.41 + seed);
          if (lit && ln > 0.4) {
            bgc.fillStyle = ln > 0.7 ? '#60854f' : '#35614a';
            bgc.fillRect(px, py, 1, 1);
          } else if (!lit && ln > 0.64) {
            bgc.fillStyle = '#1d4638';
            bgc.fillRect(px, py, 1, 1);
          }
        }
      };
      groundRoot(104, 131, 76, 141, true, 1.3);
      groundRoot(113, 131, 142, 143, true, 2.6);
      groundRoot(109, 133, 96, 148, false, 3.8);
      groundRoot(239, 130, 216, 139, true, 5.2);
      groundRoot(233, 131, 208, 137, true, 6.4);
      groundRoot(62, 126, 84, 132, false, 7.9);
      groundRoot(20, 128, 48, 136, true, 9.1);
      // troncos caídos con musgo
      drawLog(bgc, 48, 153, 30, 4.2, 2.1, dappleAt(62, 153) > 0.3);
      drawLog(bgc, 294, 171, 32, 4.6, 5.3, gapLight(310, 171) > 0.3);
    }

    // flequillo de hierba en el linde del suelo (densidad irregular)
    {
      const rndGr = S.rng(3210);
      for (let x = 2; x < W - 2; x++) {
        if (x > 182 && x < 210) continue;
        const dens = S.fbm2(x * 0.05 + 1.3, 5.7, 2);
        if (dens < 0.4) continue;
        const clump = S.noise2(x * 0.21 + 7.3, 2.2);
        if (clump < 0.44 || rndGr() > dens * 1.15) continue;
        const top = gy[Math.min(W - 1, x)];
        const h = 1 + Math.floor(rndGr() * (1.2 + dens * 4.4));
        const lean = (rndGr() - 0.35) * 3.2;
        const lit = gapLight(x, top) > 0.26 && rndGr() < 0.5;
        for (let k = 0; k < h; k++) {
          const u = k / Math.max(1, h);
          const px = Math.round(x + lean * u * u);
          const py = top - k + 1;
          bgc.fillStyle = k === h - 1 && lit ? '#9da267' : k > h * 0.5 ? (lit ? '#3d6945' : '#1c4434') : '#0d2827';
          bgc.fillRect(px, py, 1, 1);
        }
      }
    }

    // hojarasca: hojas secas y ramitas dispersas sobre el suelo
    {
      const rndLit = S.rng(6161);
      let placed = 0;
      for (let guard = 0; guard < 1100 && placed < 230; guard++) {
        const x = 4 + Math.floor(rndLit() * (W - 8));
        const y = 126 + Math.floor(rndLit() * (H - 130));
        if (y < gy[x] + 2 || !onLand(x, y, 2)) continue;
        const dens = S.noise2(x * 0.045 + 1.3, y * 0.08 + 4.2);
        if (rndLit() > 0.22 + dens * 0.9) continue;
        const dp = dappleAt(x, y);
        const warm = dp > 0.28 || gapLight(x, y) > 0.34;
        const r = rndLit();
        const len = r > 0.62 ? 2 : 1;
        if (r < 0.14) {
          // ramita
          bgc.fillStyle = warm ? '#655a3c' : '#2b2a22';
          bgc.fillRect(x, y, len + 2, 1);
          bgc.fillRect(x + (len > 1 ? 2 : 1), y - 1, 1, 1);
        } else {
          bgc.fillStyle = warm
            ? (r > 0.55 ? '#8a7846' : r > 0.32 ? '#6b5d3a' : '#55492f')
            : (r > 0.55 ? '#4a4330' : r > 0.3 ? '#38352a' : '#2c2b23');
          bgc.fillRect(x, y, len + 1, 1);
          if (r > 0.84) bgc.fillRect(x, y - 1, 1, 1);
          else if (r > 0.72) bgc.fillRect(x + len, y + 1, 1, 1);
        }
        placed++;
      }
    }

    // musgo, piedrecillas y brotes: vida extra sobre el mantillo
    {
      const rndGd = S.rng(7642);
      // mantos de musgo: manchitas suaves y rotas
      for (let i = 0; i < 140; i++) {
        const x = 6 + Math.floor(rndGd() * (W - 12));
        const y = 124 + Math.floor(rndGd() * (H - 128));
        if (y < gy[x] + 3 || !onLand(x, y, 3)) continue;
        const m = S.fbm2(x * 0.045 + 2.1, y * 0.09 + 7.3, 2);
        if (rndGd() > 0.2 + m * 0.95) continue;
        const lit = dappleAt(x, y) > 0.22 || gapLight(x, y) > 0.32;
        const len = 2 + Math.floor(rndGd() * 4);
        const c1 = lit ? (m > 0.56 ? '#5d8050' : '#436c46') : (m > 0.5 ? '#29523d' : '#1c4136');
        const c2 = lit ? '#7f9658' : '#346044';
        bgc.fillStyle = c1;
        bgc.fillRect(x, y, len, 1);
        bgc.fillRect(x + 1, y + 1, Math.max(1, len - 2), 1);
        if (rndGd() < 0.5) {
          bgc.fillStyle = c2;
          bgc.fillRect(x + 1, y - 1, 1, 1);
          bgc.fillRect(x + len - 1, y, 1, 1);
        }
      }
      // piedrecillas, hojas caídas y brotes
      for (let i = 0; i < 110; i++) {
        const x = 6 + Math.floor(rndGd() * (W - 12));
        const y = 126 + Math.floor(rndGd() * (H - 130));
        if (y < gy[x] + 3 || !onLand(x, y, 3)) continue;
        const lit = dappleAt(x, y) > 0.2 || gapLight(x, y) > 0.34;
        const r = rndGd();
        if (r < 0.42) {
          bgc.fillStyle = lit ? '#8f9160' : '#3d5c4d';
          bgc.fillRect(x, y, 2, 1);
          bgc.fillStyle = '#0b2225';
          bgc.fillRect(x, y + 1, 2, 1);
        } else if (r < 0.8) {
          bgc.fillStyle = lit ? (r > 0.68 ? '#a3945c' : '#7d7345') : (r > 0.68 ? '#4c4a32' : '#3a3c2c');
          bgc.fillRect(x, y, 2, 1);
          if (r > 0.72) bgc.fillRect(x + 1, y - 1, 1, 1);
        } else {
          bgc.fillStyle = lit ? '#a5b06c' : '#4a7449';
          bgc.fillRect(x, y, 1, 1);
          bgc.fillRect(x + 1, y - 1, 1, 1);
        }
      }
    }

    /* ---------- 6. el arroyo ---------- */
    const W_RAMP = ['#071f2f', '#0a293a', '#0d3648', '#114656', '#175a64', '#1f7074', '#2b8482'];
    const nW = W_RAMP.length;
    for (let y = Y_FAR; y < H; y++) {
      const cx = SCX[y];
      const hw = SHW[y];
      const k = (y - Y_FAR) / (H - Y_FAR);
      const L = Math.floor(cx - hw);
      const R = Math.ceil(cx + hw);
      const shadeEdge = 0.56 + 0.07 * Math.sin(y * 0.42 + 0.8) + (S.noise2(y * 0.22 + 3.1, 1.4) - 0.5) * 0.14;
      for (let x = L; x <= R; x++) {
        const dxn = clamp((x - cx) / Math.max(0.6, hw), -1, 1);
        const depth = 1 - Math.abs(dxn);
        let t = 0.14 + 0.66 * Math.pow(depth, 0.7) + (1 - k) * 0.14;
        if (dxn > 0.3) t += (dxn - 0.3) * 0.16 * Math.sin(y * 0.5 + x * 0.15);
        if (dxn > shadeEdge && sunPatchAt(x, y) < 0.3) t -= (dxn - shadeEdge) * 0.85;
        const ti = clamp(t, 0, 0.999) * (nW - 1);
        let c = W_RAMP[Math.max(0, Math.min(nW - 1, Math.round(ti)))];
        if (depth < 0.05) c = '#061b29';
        bgc.fillStyle = c;
        bgc.fillRect(x, y, 1, 1);
      }
    }

    // guijarros sumergidos y vetas de corriente en los bordes someros
    {
      const rndW = S.rng(4147);
      for (let i = 0; i < 84; i++) {
        const y = Y_FAR + 8 + Math.floor(rndW() * (H - Y_FAR - 10));
        const cx = SCX[y], hw = SHW[y];
        if (hw < 4) continue;
        const side = rndW() < 0.5 ? -1 : 1;
        const off = 0.58 + rndW() * 0.34;
        const x = Math.round(cx + side * off * hw);
        const sp = sunPatchAt(x, y);
        if (sp > 0.5) continue;
        const len = rndW() < 0.34 ? 2 : 1;
        bgc.fillStyle = rndW() < 0.5 ? '#0a2c3c' : '#134555';
        bgc.fillRect(x, y, len + 1, 1);
        bgc.fillStyle = sp > 0.2 ? '#9fb48e' : '#256273';
        bgc.fillRect(x + 1, y - 1, len, 1);
        if (len > 1) {
          bgc.fillStyle = '#061c28';
          bgc.fillRect(x, y + 1, len + 1, 1);
        }
      }
    }
    // línea de agua en la orilla: brillo húmedo en los tramos iluminados
    for (let y = Y_FAR + 6; y < H - 1; y++) {
      const cx = SCX[y], hw = SHW[y];
      if (hw < 3) continue;
      const n = S.noise2(y * 0.13 + 4.2, 2.7);
      if (n < 0.46) continue;
      const lx0 = Math.round(cx - hw) + 1;
      const sun = sunPatchAt(lx0, y) > 0.24;
      bgc.fillStyle = sun ? 'rgba(250,236,178,0.62)' : 'rgba(126,196,182,0.32)';
      bgc.fillRect(lx0, y, 1, 1);
      if (sun && n > 0.66) bgc.fillRect(lx0 + 1, y, 1, 1);
    }

    // espejo del claro y de las orillas: reflejos verticales que rompen el cauce
    {
      const SKY = ['#f9ecbb', '#eedba6', '#d2d2a2', '#9ec8b4', '#69aba9', '#3f8b95'].map(S.hex);
      for (let y = Y_FAR + 1; y < 166; y++) {
        const cx = SCX[y], hw = SHW[y];
        if (hw < 2.5) continue;
        const kf = clamp(1 - (y - Y_FAR) / 60, 0, 1);
        const wob = Math.sin(y * 0.52 + 1.1) * 1.6 + Math.sin(y * 0.21 + 3.4) * 1.1;
        const rcx = cx + hw * (0.14 + 0.08 * Math.sin(y * 0.17)) + wob;
        const rw = Math.max(1.4, hw * (0.26 + 0.16 * kf));
        for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
          const dx = (x - rcx) / rw;
          if (dx < -1 || dx > 1) continue;
          const depth = 1 - Math.abs(x - cx) / Math.max(0.6, hw);
          if (depth < 0.06) continue;
          const col = Math.exp(-dx * dx * 1.8);
          // franjas horizontales de reflejo, rotas por el oleaje
          const stripe = Math.sin(y * 1.26 + Math.sin(y * 0.31 + 0.6) * 2.3 + Math.sin(x * 0.07) * 0.6);
          const rip = 0.5 + 0.5 * stripe;
          const brk = S.noise2(x * 0.09 + 2.3, y * 0.34 + 4.1);
          let f = kf * col * (0.22 + 0.78 * Math.pow(rip, 1.6)) * (0.46 + 0.72 * brk) * clamp(depth * 2.6, 0, 1);
          if (f < 0.12) continue;
          f *= 1.38;
          const q = clamp(f, 0, 0.999) * (SKY.length - 1);
          const i0 = Math.floor(q);
          const idx = clamp(i0 + (q - i0 > S.bayer(x, y) ? 1 : 0), 0, SKY.length - 1);
          const c = SKY[idx];
          // mezcla suave con lo pintado para no romper la textura del agua
          bgc.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(0.1 + f * 0.52, 0, 0.7).toFixed(2) + ')';
          bgc.fillRect(x, y, 1, 1);
        }
      }
      // reflejos oscuros de la vegetación de ambas orillas
      for (let y = Y_FAR + 5; y < H; y++) {
        const cx = SCX[y], hw = SHW[y];
        if (hw < 4) continue;
        const spRow = Math.abs(y - SUN_W.y) < 18;
        for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
          const dxn = (x - cx) / hw;
          const a = Math.abs(dxn);
          if (a < 0.68 || a > 0.99) continue;
          if (sunPatchAt(x, y) > 0.34) continue;
          const side = dxn < 0 ? -1 : 1;
          const n = S.noise2(y * 0.42 + side * 4.7, x * 0.11 + side);
          const wav = 0.5 + 0.5 * Math.sin(y * 0.9 + side * 1.7);
          const edgeA = clamp((a - 0.68) / 0.2, 0, 1);
          if (n * 0.7 + wav * 0.36 < 0.56) continue;
          const dark = side > 0 ? (n > 0.62 ? '#0a2c31' : '#0b3036') : (n > 0.6 ? '#0d3331' : '#0c2c2e');
          bgc.fillStyle = dark;
          bgc.fillRect(x, y, 1, 1);
          if (edgeA > 0.7 && n > 0.72) {
            bgc.fillStyle = spRow ? '#2c6a68' : '#1c5259';
            bgc.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    // parche de sol sobre el agua: franjas onduladas, cuentas de cáustica y surcos
    for (let y = Y_FAR; y < H; y++) {
      const cx = SCX[y];
      const hw = SHW[y];
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        const sp = sunPatchAt(x, y);
        if (sp < 0.06) continue;
        const rip = Math.sin(y * 1.6 + Math.sin(x * 0.16 + y * 0.08) * 1.9 + 0.4);
        const bandN = S.noise2(x * 0.09 + 2.7, y * 0.36 + 5.1);
        const depth = 1 - Math.abs(x - cx) / Math.max(0.6, hw);
        const breakA = S.noise2(x * 0.27 + 4.4, y * 0.5 + 1.8);
        // surco oscuro entre dos franjas iluminadas
        if (rip < -0.45 && bandN > 0.54 && depth > 0.18 && sp > 0.3) {
          bgc.fillStyle = breakA > 0.55 ? '#175f68' : '#1b6870';
          bgc.fillRect(x, y, 1, 1);
          continue;
        }
        if (bandN < 0.3) continue;
        let f = sp * (0.4 + 0.48 * rip) + (bandN - 0.5) * 0.26;
        if (depth < 0.14) f *= 0.35;
        // cuentas de cáustica: nodos breves y brillantes dentro de las franjas
        const caus = S.noise2(x * 0.63 + 1.4, y * 0.92 + 6.3);
        if (caus > 0.8 && f > 0.34 && sp > 0.28) f += 0.34;
        let col = null;
        if (f > 0.9) col = '#fffbe4';
        else if (f > 0.72) col = '#fbf0b8';
        else if (f > 0.56) col = '#efe0a0';
        else if (f > 0.43) col = '#cfc888';
        else if (f > 0.32) col = '#7fb09a';
        else if (f > 0.22) col = '#3d8b8d';
        if (col) {
          bgc.fillStyle = col;
          bgc.fillRect(x, y, 1, 1);
        }
      }
    }

    // ondas fijas: trazos horizontales coherentes
    {
      const rndRip = S.rng(3311);
      for (let y = Y_FAR + 2; y < H - 1; y++) {
        const cx = SCX[y];
        const hw = SHW[y];
        const k = (y - Y_FAR) / (H - Y_FAR);
        if (hw < 2.5) continue;
        const nRip = Math.floor(hw / 12) + (rndRip() < 0.55 ? 1 : 0);
        for (let i = 0; i < nRip; i++) {
          const u = (rndRip() * 2 - 1) * 0.78;
          const x = Math.round(cx + u * hw);
          const len = 1 + Math.floor(rndRip() * (1.2 + k * 4.6));
          const tone = rndRip();
          const sp = sunPatchAt(x, y);
          let col;
          if (sp > 0.42) col = tone > 0.55 ? '#fdf3c0' : '#e6d592';
          else if (tone > 0.72) col = '#2c8a86';
          else if (tone > 0.42) col = '#1c6a70';
          else col = '#0a2a3b';
          if (sp <= 0.42 && u > 0.5 && tone < 0.62) col = '#0a2939';
          for (let j = 0; j < len; j++) {
            const px = x - (len >> 1) + j;
            if (Math.abs(px - cx) > hw - 1.6) continue;
            bgc.fillStyle = col;
            bgc.fillRect(px, y, 1, 1);
            if (k > 0.5 && tone > 0.84 && j > 0 && j < len - 1) {
              bgc.fillRect(px, y + 1, 1, 1);
            }
          }
        }
      }
    }

    // reflejo oscuro y ondulado de la ribera derecha, aguas abajo
    for (let y = 126; y < 158; y++) {
      const cx = SCX[y];
      const hw = SHW[y];
      const wob = Math.sin(y * 0.55 + 1.2) * 0.05 + (S.noise2(y * 0.3 + 1.1, 4.6) - 0.5) * 0.12;
      const strength = S.noise2(y * 0.24 + 7.1, 2.8);
      if (strength < 0.38) continue;
      for (let x = Math.floor(cx); x <= Math.ceil(cx + hw); x++) {
        const dxn = (x - cx) / Math.max(0.6, hw);
        if (dxn > 0.64 + wob && dxn < 0.96 && sunPatchAt(x, y) < 0.26) {
          bgc.fillStyle = strength > 0.62 ? '#08222f' : '#0a2834';
          bgc.fillRect(x, y, 1, 1);
        }
      }
    }

    // oleaje del primer plano: crestas claras y senos oscuros en trazos cortos
    {
      const rndWv = S.rng(7523);
      for (let y = 140; y < H - 1; y++) {
        const cx = SCX[y], hw = SHW[y];
        if (hw < 5) continue;
        const k = (y - Y_FAR) / (H - Y_FAR);
        const rowN = S.noise2(y * 0.23 + 1.7, 4.9);
        if (rowN < 0.32) continue;
        const count = Math.floor(hw / 17 + rndWv() * 1.4);
        for (let i = 0; i < count; i++) {
          const u = (rndWv() * 2 - 1) * 0.84;
          const x0 = Math.round(cx + u * hw);
          const len = 3 + Math.floor(rndWv() * (1.6 + k * 2.8));
          if (Math.abs(x0 - cx) > hw - 1.5) continue;
          const depth = 1 - Math.abs(x0 - cx) / Math.max(0.6, hw);
          if (depth < 0.14) continue;
          const sp = sunPatchAt(x0, y);
          const sun = sp > 0.42;
          const bright = sun ? (rndWv() > 0.45 ? '#f4e6ae' : '#d9c682') : (rndWv() > 0.52 ? '#6ebdb4' : '#3f9398');
          const trough = sun ? '#1c646d' : '#0a2b3b';
          const broken = rndWv() < 0.62;
          for (let j = 0; j < len; j++) {
            const px = x0 - (len >> 1) + j;
            if (Math.abs(px - cx) > hw - 1.4) continue;
            if (broken && j === ((len >> 1) + 1) % len) continue;
            bgc.fillStyle = bright;
            bgc.fillRect(px, y, 1, 1);
            if (j > 0 && j < len - 1 && S.bayer(px, y + 1) < 0.7) {
              bgc.fillStyle = trough;
              bgc.fillRect(px, y + 1, 1, 1);
            }
          }
          // pequeño destello en el extremo de algunas crestas
          if (rndWv() < 0.14 && x0 + 1 < cx + hw - 1.4) {
            bgc.fillStyle = sun ? '#fff7d6' : '#9bd5ca';
            bgc.fillRect(x0 + (len >> 1), y - 1, 1, 1);
          }
        }
      }
    }

    // espuma en las orillas: tramos limpios
    for (let y = Y_FAR + 9; y < H; y += 3) {
      const cx = SCX[y];
      const hw = SHW[y];
      if (hw < 3) continue;
      const k = (y - Y_FAR) / (H - Y_FAR);
      for (const side of [-1, 1]) {
        const seg = S.noise2(y * 0.09 + side * 5.1, 3.3);
        if (seg < 0.55) continue;
        const len = 1 + Math.floor((seg - 0.55) * (5 + k * 9));
        const off = hw - 1.3 - Math.round((seg - 0.55) * 5);
        const x0 = Math.round(cx + side * off);
        const sun = sunPatchAt(x0, y) > 0.3;
        bgc.fillStyle = side < 0 ? (sun ? '#efe3a6' : '#8fd2c4') : '#4ea6a2';
        for (let i = 0; i < len; i++) {
          const px = x0 - side * i;
          if (Math.abs(px - cx) <= hw - 0.6) bgc.fillRect(px, y, 1, 1);
        }
      }
    }

    // piedra en medio del cauce
    bgc.fillStyle = '#071f2c';
    bgc.fillRect(201, 178, 9, 1);
    bgc.fillRect(203, 179, 6, 1);
    drawRock(bgc, 205, 173, 8, 5, {
      pal: ['#0c2830', '#183f44', '#2b5a55', '#4a7c6c', '#7aa88f'],
      moss: ['#437553', '#74985e', '#b8bd76'],
      mossAmt: 0.24,
      hi: '#fff2bc',
      hiThr: 0.4,
      shadow: false,
    });
    // brillo mojado de la coronilla y rebote del agua en la base
    {
      const wetPx = [
        [208, 170, '#fffbe6'], [209, 170, '#f2e6b0'], [210, 171, '#e7dca6'], [211, 172, '#a8cdae'],
        [206, 170, '#d9e3b8'], [207, 170, '#fff2c2'],
        [204, 176, '#3b7e7e'], [208, 176, '#2f6d74'],
      ];
      for (const wpx of wetPx) {
        bgc.fillStyle = wpx[2];
        bgc.fillRect(wpx[0], wpx[1], 1, 1);
      }
    }
    // espuma en V alrededor de la roca
    (function rockFoam() {
      const lay = (x, y, w, col) => {
        bgc.fillStyle = col;
        bgc.fillRect(x, y, w, 1);
      };
      // ola de entrada (aguas arriba)
      lay(203, 166, 4, '#8fd0c2'); lay(204, 165, 2, '#dff2e6');
      lay(200, 167, 3, '#bfe4d2'); lay(207, 167, 3, '#bfe4d2');
      lay(198, 168, 3, '#8fd0c2'); lay(209, 168, 3, '#dff2e6');
      lay(197, 170, 2, '#6fc0b3'); lay(210, 170, 3, '#8fd0c2');
      lay(196, 172, 2, '#6fc0b3'); lay(212, 172, 2, '#8fd0c2');
      // estela en V aguas abajo (espuma fria, legible sobre el agua turquesa)
      lay(199, 180, 3, '#eaf7ee'); lay(210, 180, 3, '#eaf7ee');
      lay(196, 181, 3, '#c2e8da'); lay(213, 181, 3, '#c2e8da');
      lay(194, 182, 2, '#8fd0c2'); lay(215, 182, 2, '#c2e8da');
      lay(193, 184, 3, '#c2e8da'); lay(217, 184, 3, '#8fd0c2');
      lay(191, 185, 2, '#8fd0c2'); lay(218, 185, 2, '#8fd0c2');
      lay(189, 187, 3, '#8fd0c2'); lay(221, 187, 3, '#6fc0b3');
      lay(186, 188, 2, '#6fc0b3'); lay(223, 188, 2, '#6fc0b3');
      lay(184, 190, 2, '#6fc0b3'); lay(225, 190, 2, '#5ab2a9');
      lay(181, 192, 2, '#5ab2a9'); lay(228, 192, 2, '#5ab2a9');
    })();

    /* ---------- 7. riberas: guijarros, rocas, helechos, arbustos ---------- */
    {
      const rndPeb = S.rng(1451);
      for (let y = Y_FAR + 12; y < H - 1; y += 3) {
        const cx = SCX[y];
        const hw = SHW[y];
        for (const side of [-1, 1]) {
          if (rndPeb() < 0.42) continue;
          const px = Math.round(cx + side * (hw + 3 + rndPeb() * 10));
          const py = y + Math.round((rndPeb() - 0.5) * 2);
          if (px < 2 || px > W - 4 || !onLand(px, py, 2)) continue;
          const pick = rndPeb();
          const extra = rndPeb() < 0.4 ? 2 : 1;
          const litHere = dappleAt(px, py) > 0.2;
          bgc.fillStyle = pick > 0.7 ? '#2e5447' : pick > 0.38 ? '#214339' : '#163430';
          bgc.fillRect(px, py, extra + 1, 1);
          bgc.fillRect(px + 1, py - 1, extra, 1);
          bgc.fillStyle = litHere ? '#b8ae6e' : pick > 0.55 ? '#5d7f64' : '#3a6152';
          bgc.fillRect(px + 1, py - 1, Math.max(1, extra - 1), 1);
          bgc.fillStyle = '#06191d';
          bgc.fillRect(px, py + 1, extra + 1, 1);
        }
      }
    }

    const RK_COOL = { hiThr: 0.62, pal: ['#0a2026', '#10292e', '#193a3b', '#285046', '#3e6a52'], moss: ['#2c5841', '#44764a', '#7f9455'] };
    drawRock(bgc, 84, 196, 13, 8, Object.assign({ hi: '#c9bd7c', mossAmt: 0.5 }, RK_COOL));
    drawRock(bgc, 99, 208, 6, 4, Object.assign({ hi: '#a9a465', mossAmt: 0.42 }, RK_COOL));
    drawRock(bgc, 272, 190, 12, 6.5, Object.assign({ hi: '#b0a665', mossAmt: 0.48 }, RK_COOL));
    drawRock(bgc, 306, 199, 9, 5, Object.assign({ hi: '#a9a465', mossAmt: 0.42 }, RK_COOL));
    drawRock(bgc, 250, 202, 5, 3.2, Object.assign({ hi: '#b0a665', mossAmt: 0.4, shadow: false }, RK_COOL));

    // helechos de ribera
    drawFern(bgc, 46, 201, 20, 1, 11, false);
    drawFern(bgc, 64, 209, 14, -1, 12, false);
    drawFern(bgc, 116, 188, 15, 1, 13, false);
    drawFern(bgc, 150, 170, 10, 1, 14, false);
    drawFern(bgc, 338, 179, 14, -1, 15, false);
    drawFern(bgc, 288, 187, 12, -1, 16, false);
    drawFern(bgc, 300, 198, 16, 1, 17, false);
    drawFern(bgc, 262, 206, 20, -1, 18, false);

    // arbustos de ribera
    const palBushA = { dark: '#081e21', base: '#0d2a27', mid: '#143a2d', lit: '#245239', rim: '#4f7a4c', shadow: 'rgba(3,12,15,0.36)' };
    const palBushB = { dark: '#081f20', base: '#0f2e28', mid: '#183f2e', lit: '#2c5a3b', rim: '#6d8852', shadow: 'rgba(3,12,15,0.36)' };
    drawBush(bgc, 34, 172, 24, 13, 3.1, palBushA);
    drawBush(bgc, 92, 158, 18, 10, 3.7, palBushA);
    drawBush(bgc, 146, 147, 12, 7, 4.3, palBushA);
    drawBush(bgc, 320, 163, 26, 14, 5.1, palBushB);
    drawBush(bgc, 290, 147, 14, 8, 5.9, palBushB);
    drawBush(bgc, 348, 153, 18, 10, 6.3, palBushB);

    // matas de hierba
    {
      const rndGC = S.rng(2626);
      for (let i = 0; i < 78; i++) {
        const x = 8 + Math.round(rndGC() * (W - 16));
        const y = 134 + Math.round(rndGC() * 80);
        if (!onLand(x, y, 3)) continue;
        const lit = dappleAt(x, y) > 0.25 || (gapLight(x, y) > 0.3 && rndGC() < 0.6);
        drawGrassClump(bgc, x, y, 3 + Math.round(rndGC() * 6), 3 + Math.floor(rndGC() * 3), 3000 + i, lit, false);
      }
    }
    // dedaleras y campanillas altas entre los helechos
    {
      const fox = [
        [58, 168, 16, 1.2, false], [88, 182, 18, 2.1, true], [140, 156, 14, 3.3, false],
        [256, 172, 18, 4.4, true], [286, 176, 15, 5.2, true], [334, 182, 17, 6.1, false],
        [358, 164, 14, 7.3, true], [30, 150, 13, 8.6, false], [180, 148, 12, 9.4, true],
      ];
      for (const f of fox) {
        if (!onLand(f[0], f[1], 5)) continue;
        drawFoxglove(bgc, f[0], f[1], f[2], f[3], f[4]);
      }
    }
    // flequillo de hierba siguiendo las orillas
    {
      const rndEdge = S.rng(4411);
      for (let y = Y_FAR + 14; y < H - 1; y += 2) {
        const cx = SCX[y];
        const hw = SHW[y];
        for (const side of [-1, 1]) {
          if (rndEdge() < 0.36) continue;
          const bx = Math.round(cx + side * (hw + 2 + rndEdge() * 3));
          if (bx < 2 || bx > W - 3) continue;
          if (y < gy[bx]) continue;
          const lit = (dappleAt(bx, y) > 0.3 || gapLight(bx, y) > 0.35) && rndEdge() < 0.68;
          drawGrassClump(bgc, bx, y + 1, 3 + Math.round(rndEdge() * 3), 2 + Math.floor(rndEdge() * 2), 500 + y * 3 + side, lit, false);
        }
      }
    }

    // tréboles
    const clovers = [
      [32, 190, 9, 1], [58, 184, 7, 2], [130, 178, 7, 3], [162, 162, 6, 4],
      [256, 178, 8, 5], [278, 205, 10, 6], [330, 196, 9, 7], [352, 184, 7, 8],
      [356, 158, 7, 9], [42, 150, 6, 10], [240, 156, 6, 11], [312, 176, 7, 12],
      [228, 208, 8, 13], [142, 200, 8, 14],
    ];
    for (const cl of clovers) {
      if (!onLand(cl[0], cl[1], 3)) continue;
      if (cl[3] > 10) continue;
      drawClover(bgc, cl[0], cl[1], cl[2], cl[3] * 7.3, dappleAt(cl[0], cl[1]) > 0.25 || cl[0] > 270);
    }

    // flores silvestres: pequenas colonias junto a helechos y rocas
    const flowerCols = [
      ['#f4ead4', '#c9b998'], ['#f2c6b8', '#c9958a'], ['#f3dc9e', '#c8ad70'],
      ['#d9c6ec', '#a892c0'], ['#f6e2c6', '#cbad8c'], ['#f2c6b8', '#c9958a'],
    ];
    {
      const rndFl = S.rng(5150);
      const colonies = [
        [40, 180], [126, 190], [164, 166], [262, 186], [322, 200], [350, 172],
        [76, 146], [232, 196], [344, 146], [104, 208], [28, 162], [300, 158],
        [136, 146], [236, 158], [366, 150],
      ];
      for (const col0 of colonies) {
        const count = 1 + Math.floor(rndFl() * 2);
        for (let j = 0; j < count; j++) {
          const x = col0[0] + Math.round((rndFl() - 0.5) * 18);
          const y = col0[1] + Math.round((rndFl() - 0.5) * 10);
          if (!onLand(x, y, 4)) continue;
          if (Math.abs(x - 84) < 15 && Math.abs(y - 196) < 9) continue;
          if (Math.abs(x - 272) < 14 && Math.abs(y - 190) < 8) continue;
          if (Math.abs(x - 205) < 15) continue;
          const pair = flowerCols[Math.floor(rndFl() * flowerCols.length)];
          drawFlower(bgc, x, y, 5 + Math.floor(rndFl() * 3), pair[0], pair[1], '#e0ac58');
        }
      }
    }

    // hongos
    drawMushrooms(bgc, 52, 208, 5);
    drawMushrooms(bgc, 320, 183, 9);

    /* ---------- 8. haces de luz volumétricos (luz aditiva + tramado ordenado) ---------- */
    const SHAFTS = [
      { x0: 296, y0: 2, w: 4.4, grow: 0.088, amp: 0.74, yEnd: 198, seed: 1.7, top: 8 },
      { x0: 280, y0: 5, w: 2.7, grow: 0.078, amp: 0.56, yEnd: 172, seed: 3.1, top: 7 },
      { x0: 311, y0: 1, w: 3.1, grow: 0.082, amp: 0.6, yEnd: 188, seed: 4.9, top: 8 },
      { x0: 265, y0: 8, w: 1.9, grow: 0.07, amp: 0.42, yEnd: 152, seed: 6.3, top: 6 },
      { x0: 325, y0: 3, w: 2.5, grow: 0.09, amp: 0.44, yEnd: 180, seed: 8.1, top: 8 },
      { x0: 251, y0: 11, w: 1.4, grow: 0.066, amp: 0.3, yEnd: 140, seed: 9.4, top: 5 },
      { x0: 272, y0: 6, w: 1.6, grow: 0.072, amp: 0.36, yEnd: 168, seed: 11.2, top: 6 },
      { x0: 306, y0: 0, w: 3.6, grow: 0.095, amp: 0.46, yEnd: 202, seed: 13.6, top: 9 },
    ];
    const BEAM_DX = (SUN_W.x - GAP.x) / (SUN_W.y - GAP.y);
    (function paintBeams() {
      const Lacc = new Float32Array(W * H);
      for (const b of SHAFTS) {
        for (let y = b.y0; y <= b.yEnd; y++) {
          const k = (y - b.y0) / (b.yEnd - b.y0);
          const cx = b.x0 + BEAM_DX * (y - b.y0);
          const hw = b.w + (y - b.y0) * b.grow;
          const xa = Math.max(0, Math.floor(cx - hw) - 1);
          const xb = Math.min(W - 1, Math.ceil(cx + hw) + 1);
          // vida: nace bajo el dosel, se abre y se apaga con la distancia
          const life = Math.pow(1 - k, 0.78) * clamp((y - b.y0) / b.top + 0.35, 0, 1);
          for (let x = xa; x <= xb; x++) {
            const u = (x - cx) / hw;
            const au = Math.abs(u);
            if (au >= 1) continue;
            const prof = Math.pow(1 - au * au, 1.25);
            // vetas de polvo y jirones de hojas: la densidad varía a lo largo del haz
            const streak = 0.5 + 0.74 * S.fbm2(u * 1.7 + b.seed * 2.3, y * 0.052 + b.seed * 1.9, 2);
            const dust = 0.76 + 0.4 * S.noise2(x * 0.34 + b.seed * 3.7, y * 0.07 + 2.2);
            const occl = 0.74 + 0.26 * Math.sin(y * 0.19 + b.seed * 2.1);
            // el haz se lee mejor sobre las masas oscuras del suelo y el agua
            const p = b.amp * prof * life * streak * dust * occl * 1.22;
            if (p > 0.004) Lacc[y * W + x] += p;
          }
        }
      }
      const img = bgc.getImageData(0, 0, W, H);
      const d = img.data;
      const STEPS = 13;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const idx = y * W + x;
          const q = Lacc[idx];
          if (q < 0.03) continue;
          const sc = Math.min(STEPS, q * STEPS * 0.86);
          const base = Math.floor(sc);
          const frac = sc - base;
          const qq = Math.min(STEPS, base + (frac > S.bayer(x, y) * 0.96 ? 1 : 0)) / STEPS;
          if (qq <= 0) continue;
          const o = idx * 4;
          // mezcla tipo "screen" cálida: ilumina sin quemar la textura
          d[o] = Math.min(255, Math.round(d[o] + (255 - d[o]) * qq * 0.9));
          d[o + 1] = Math.min(255, Math.round(d[o + 1] + (255 - d[o + 1]) * qq * 0.78));
          d[o + 2] = Math.min(255, Math.round(d[o + 2] + (255 - d[o + 2]) * qq * 0.4));
        }
      }
      bgc.putImageData(img, 0, 0);
    })();

    /* ---------- 9. dosel: masas de hojas con borde cálido hacia el claro ---------- */
    const canopyInfo = (function paintCanopy() {
      const cv = S.canvas(W, H);
      const ctx = S.ctx2d(cv);
      const img = ctx.createImageData(W, H);
      const d = img.data;
      const rnd = S.rng(9091);
      const blobs = [];
      const add = (x, y, rx, ry, a) => blobs.push({ x, y, rx, ry, a: a == null ? 1 : a });

      // masa superior izquierda (dos capas conectadas)
      for (let x = -20; x < 238; x += 12 + rnd() * 6) add(x, rnd() * 7, 18 + rnd() * 8, 14 + rnd() * 6, 1.0 + rnd() * 0.2);
      for (let x = -16; x < 226; x += 13 + rnd() * 8) {
        const lift = x > 178 ? (x - 178) * 0.26 : 0;
        add(x, 22 + rnd() * 9 - lift, 13 + rnd() * 7, 10 + rnd() * 5, 0.8 + rnd() * 0.24);
      }
      // racimos colgantes del borde inferior izquierdo
      for (let x = 4; x < 216; x += 22 + rnd() * 15) {
        const lift = x > 176 ? (x - 176) * 0.24 : 0;
        add(x, 30 + rnd() * 5 - lift, 8 + rnd() * 4, 7 + rnd() * 3, 0.8 + rnd() * 0.2);
      }
      // borde izquierdo del claro: sube hacia la abertura
      add(236, 29, 9, 7, 0.95);
      add(244, 19, 10, 9, 1.05);
      add(240, 7, 13, 9, 1.05);
      add(254, 26, 7, 5, 0.7);
      // arco superior del claro
      add(267, -4, 10, 6, 1.0);
      add(286, -1, 12, 5.5, 1.0);
      add(304, -4, 10, 6, 1.0);
      // masa superior derecha (varias capas conectadas)
      for (let x = 320; x < W + 24; x += 12 + rnd() * 6) add(x, 4 + rnd() * 9, 18 + rnd() * 8, 14 + rnd() * 6, 1.0 + rnd() * 0.2);
      for (let x = 330; x < W + 22; x += 13 + rnd() * 8) add(x, 27 + rnd() * 10, 13 + rnd() * 7, 10 + rnd() * 5, 0.82 + rnd() * 0.24);
      add(318, 11, 10, 8, 0.9);
      add(327, 32, 9, 7, 0.95);
      add(333, 19, 11, 10, 1.05);
      add(341, 42, 8, 5, 0.62);
      // racimos colgantes del borde inferior derecho
      for (let x = 352; x < W + 16; x += 23 + rnd() * 14) add(x, 37 + rnd() * 6, 8 + rnd() * 4, 6 + rnd() * 3, 0.8 + rnd() * 0.2);

      const CAN = {
        deep: hex('#081f22'),
        dark: hex('#0b2728'),
        base: hex('#0f302c'),
        mid: hex('#15392f'),
        leafA: hex('#1c4334'),
        leafB: hex('#28533a'),
        leafC: hex('#376446'),
        warmC: hex('#51774e'),
        warmB: hex('#7e8d58'),
        warmA: hex('#bfae6b'),
        warmHi: hex('#efe09a'),
      };
      const bot = new Int16Array(W).fill(-1);
      const mask = new Uint8Array(W * H);
      const edgeMap = new Float32Array(W * H);
      const facingMap = new Float32Array(W * H);
      for (let y = 0; y < 114; y++) {
        for (let x = 0; x < W; x++) {
          let f = 0;
          let gxv = 0;
          let gyv = 0;
          for (let i = 0; i < blobs.length; i++) {
            const b = blobs[i];
            const dx = (x - b.x) / b.rx;
            const dy = (y - b.y) / b.ry;
            const q = 1 - dx * dx - dy * dy;
            if (q > 0) {
              const wq = q * b.a;
              f += wq;
              gxv += (-2 * dx / b.rx) * wq;
              gyv += (-2 * dy / b.ry) * wq;
            }
          }
          if (f <= 0.06) continue;
          const gm = Math.sqrt(gxv * gxv + gyv * gyv) || 1;
          const nx = -gxv / gm;
          const ny = -gyv / gm;
          const edge = clamp(1 - (f - 0.06) / 0.3, 0, 1);
          const leaf = S.fbm2(x * 0.21 + 1.1, y * 0.23 + 4.7, 2);
          const fine = S.noise2(x * 0.41 + 5.3, y * 0.46 + 2.1);
          const pocket = S.fbm2(x * 0.085 + 5.1, y * 0.1 + 2.2, 2);
          // follaje: tono medio segun profundidad, con bolsillos de sombra amplios y suaves
          let col;
          if (f > 1.02) col = leaf > 0.56 ? CAN.base : CAN.mid;
          else if (f > 0.6) col = leaf > 0.52 ? CAN.mid : CAN.base;
          else col = leaf > 0.46 ? CAN.leafA : CAN.mid;
          if (pocket > 0.64) col = pocket > 0.78 ? CAN.dark : CAN.base;

          const dxg = GAP.x - x;
          const dyg = GAP.y - y;
          const dg = Math.sqrt(dxg * dxg + dyg * dyg) || 1;
          const facing = clamp((nx * dxg + ny * dyg) / dg * 0.9 - ny * 0.16 + 0.08, 0, 1);
          const gl = Math.exp(-Math.pow((x - GAP.x) / 88, 2) - Math.pow((y - 16) / 52, 2));
          const strength = edge * facing * clamp(gl * 1.5, 0, 1);
          if (strength > 0.16 && edge > 0.16) {
            const brk = S.noise2(x * 0.46 + 1.7, y * 0.52 + 3.3);
            const keep = brk > 0.72 - strength * 0.38;
            if (keep) {
              if (strength > 0.62 && fine > 0.52 && leaf > 0.45) col = CAN.warmHi;
              else if (strength > 0.52) col = fine > 0.5 ? CAN.warmA : CAN.warmB;
              else if (strength > 0.38) col = fine > 0.5 ? CAN.warmB : CAN.warmC;
              else if (strength > 0.26) col = fine > 0.56 ? CAN.warmC : CAN.leafC;
              else col = CAN.leafB;
            } else if (edge > 0.45) {
              col = CAN.base;
            }
          } else if (edge > 0.4) {
            col = ny > 0.1 ? CAN.base : (leaf > 0.55 ? CAN.mid : CAN.leafA);
          }
          const o = (y * W + x) * 4;
          d[o] = col[0];
          d[o + 1] = col[1];
          d[o + 2] = col[2];
          d[o + 3] = 255;
          mask[y * W + x] = 1;
          edgeMap[y * W + x] = edge;
          facingMap[y * W + x] = facing * clamp(gl * 1.5, 0, 1);
          if (y > bot[x]) bot[x] = y;
        }
      }
      ctx.putImageData(img, 0, 0);

      // racimos de hojas dentro de la masa (estructura del follaje)
      const rndL = S.rng(4747);
      const inMask = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
      for (let i = 0; i < 380; i++) {
        const x = 3 + Math.floor(rndL() * (W - 10));
        const y = 1 + Math.floor(rndL() * 56);
        if (!inMask(x, y) || !inMask(x + 2, y) || !inMask(x, y - 2)) continue;
        if (edgeMap[y * W + x] > 0.2 || edgeMap[(y - 2) * W + x] > 0.24) continue;
        const near = facingMap[y * W + x];
        const k = rndL();
        const len = 2 + Math.floor(rndL() * 2);
        const litHere = near > 0.28 && k > 0.52;
        if (k < 0.32) {
          ctx.fillStyle = S.rgb(CAN.base);
          ctx.fillRect(x, y + 1, len + 1, 1);
        }
        ctx.fillStyle = S.rgb(k < 0.12
          ? CAN.dark
          : litHere
            ? (k > 0.88 ? CAN.warmB : k > 0.68 ? CAN.warmC : CAN.leafC)
            : (k > 0.7 ? CAN.leafB : k > 0.42 ? CAN.leafA : CAN.mid));
        ctx.fillRect(x, y, len, 1);
        ctx.fillRect(x + len - 1, y - 1, 1, 1);
        if (len > 2) ctx.fillRect(x + 1, y + 1, 1, 1);
        if (k > 0.8) ctx.fillRect(x - 1, y + 1, 1, 1);
      }
      // puntas de hojas colgando del borde inferior
      for (let x = 4; x < W - 4; x++) {
        const by = bot[x];
        if (by < 4 || by > 86) continue;
        if (Math.abs(x - GAP.x) < 14) continue;
        const r = S.noise2(x * 0.31 + 2.7, 8.1);
        if (r < 0.46) continue;
        const len = 2 + Math.floor((r - 0.46) * 12);
        const near = facingMap[by * W + x] > 0.28 || gapLight(x, by) > 0.3;
        const droop = r > 0.72 ? 1 : 0;
        for (let k = 1; k <= len; k++) {
          const px = x + (k > len * 0.5 ? droop : 0);
          const py = by + k;
          const tipLit = k >= len - 1 && near && r > 0.58;
          ctx.fillStyle = S.rgb(tipLit ? (r > 0.74 ? CAN.warmA : CAN.warmB) : k > len * 0.55 ? CAN.mid : CAN.base);
          ctx.fillRect(px, py, 1, 1);
          if (k > len * 0.55 && k < len) ctx.fillRect(x - 1, py, 1, 1);
        }
      }
      return { cv, bot };
    })();
    bgc.drawImage(canopyInfo.cv, 0, 0);

    // velo luminoso: bloom cálido del claro sobre copas y troncos + aura del parche de sol
    (function paintBloom() {
      const apply = (x0, y0, ww, hh, fn) => {
        const img = bgc.getImageData(x0, y0, ww, hh);
        const d = img.data;
        for (let yy = 0; yy < hh; yy++) {
          const y = y0 + yy;
          for (let xx = 0; xx < ww; xx++) {
            const x = x0 + xx;
            const f = fn(x, y);
            if (f < 0.02) continue;
            const q = Math.floor(Math.min(1, f) * 16 + S.bayer(x, y)) / 16;
            if (q <= 0.01) continue;
            const o = (yy * ww + xx) * 4;
            d[o] = Math.min(255, Math.round(d[o] + (255 - d[o]) * q * 1.02));
            d[o + 1] = Math.min(255, Math.round(d[o + 1] + (255 - d[o + 1]) * q * 0.84));
            d[o + 2] = Math.min(255, Math.round(d[o + 2] + (255 - d[o + 2]) * q * 0.4));
          }
        }
        bgc.putImageData(img, x0, y0);
      };
      // halo del claro (se apoya sobre el dosel y los troncos del borde)
      apply(188, 0, W - 188, 136, (x, y) => {
        const gx = (x - 291 + y * 0.08) / 62;
        const gy = (y - 18) / 54;
        const glow = Math.exp(-gx * gx - gy * gy);
        const halo = Math.exp(-Math.pow((x - 288) / 112, 2) - Math.pow((y - 30) / 88, 2));
        return glow * 0.3 + halo * 0.085;
      });
      // aura del parche de sol sobre el agua y el mantillo
      apply(148, 138, 106, 72, (x, y) => {
        const ax = (x - SUN_W.x) / 34;
        const ay = (y - SUN_W.y) / 20;
        const g = Math.exp(-ax * ax - ay * ay);
        return g * 0.17;
      });
    })();

    /* ---------- enredaderas que se mecen ---------- */
    const vines = [];
    {
      const rndV = S.rng(8484);
      let guard = 0;
      while (vines.length < 10 && guard < 200) {
        guard++;
        const x = 44 + Math.floor(rndV() * 300);
        const by = canopyInfo.bot[x];
        if (by < 12 || by > 48) continue;
        if (Math.abs(x - GAP.x) < 18) continue;
        vines.push({
          x,
          y: by + 1,
          len: 5 + Math.floor(rndV() * 7),
          ph: rndV() * TAU,
          sw: 1 + rndV() * 1.5,
          lit: gapLight(x, by) > 0.24 || Math.abs(x - GAP.x) < 42,
        });
      }
    }

    /* ---------- 10. primer plano ---------- */
    const fg = S.canvas(W, H);
    const fgx = S.ctx2d(fg);
    drawTrunk(fgx, -12, 34, 0, H, {
      ramp: TRUNK_RAMP_FG, rimC: '#2a5845', warmA: '#a3a862', warmB: '#6e8954',
      glow: 0.5, moss: 0.22, mossPatches: 0.34, mossC: ['#0c2a27', '#153a30', '#25503a'],
      flare: 5.6, litSide: 'right', taper: 0.2, bend: 2.4, seed: 21.4, rimTop: 30, rimTopFade: 42,
      branches: [{ k: 0.2, side: 1, len: 8, rise: 0.42 }, { k: 0.34, side: 1, len: 5, rise: 0.5 }],
      knots: [{ k: 0.55, u: 0.58, r: 2 }, { k: 0.74, u: 0.36, r: 1 }],
      roots: false, baseShadow: false,
    });
    drawTrunk(fgx, 350, 40, 0, H, {
      ramp: TRUNK_RAMP_FG, rimC: '#2a5945', warmA: '#d0bd78', warmB: '#97a05c',
      glow: 0.86, moss: 0.18, mossPatches: 0.28, mossC: ['#0e2f2a', '#194234', '#2d5c41'],
      flare: 6.4, litSide: 'left', taper: 0.2, bend: -2.2, seed: 24.8, rimTop: 48, rimTopFade: 48,
      branches: [{ k: 0.16, side: -1, len: 9, rise: 0.4 }, { k: 0.3, side: -1, len: 6, rise: 0.46 }],
      knots: [{ k: 0.62, u: 0.62, r: 2 }],
      roots: false, baseShadow: false,
    });
    function root(x0, y0, x1, y1, lit, seed) {
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(6, Math.round(dist * 1.5));
      const bend = Math.sin(seed * 2.3) * 2.4;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const arch = Math.sin(u * Math.PI);
        const px = Math.round(x0 + dx * u + Math.sin(u * 3.2 + seed) * 1.1 * arch);
        const py = Math.round(y0 + dy * Math.pow(u, 1.08) + bend * arch * Math.sin(seed + 1));
        const th = Math.max(1, Math.round(4.2 * Math.pow(1 - u, 1.3) + 0.5));
        // sombra de contacto en el mantillo
        fgx.fillStyle = '#04171a';
        fgx.fillRect(px, py + th, 2, 1);
        // cuerpo con flanco oscuro
        fgx.fillStyle = '#061a1d';
        fgx.fillRect(px, py, 2, th);
        fgx.fillStyle = '#030f12';
        fgx.fillRect(px + 1, py, 1, th);
        if (th > 1) {
          fgx.fillStyle = '#020c0f';
          fgx.fillRect(px, py + th - 1, 2, 1);
        }
        // luz superior rota: sólo tramos que miran al claro
        const ln = S.noise2(px * 0.27 + seed * 3.1, py * 0.35 + 2.7);
        if (lit && ln > 0.42) {
          fgx.fillStyle = ln > 0.7 ? '#4c7350' : '#264f3f';
          fgx.fillRect(px, py, 2, 1);
        }
        if (u > 0.28 && u < 0.42) {
          fgx.fillStyle = '#082123';
          fgx.fillRect(px, py - 1, 2, 1);
        }
      }
    }
    root(22, 196, 54, 217, true, 1.2);
    root(18, 205, 42, 219, false, 2.7);
    root(10, 189, 34, 204, true, 4.1);
    root(356, 196, 324, 217, true, 5.6);
    root(362, 205, 338, 219, false, 7.3);
    root(370, 189, 346, 204, true, 8.9);
    const palFgL = { dark: '#020d10', base: '#041316', mid: '#061a1c', lit: '#0b2323', rim: '#173c31' };
    const palFgR = { dark: '#030f12', base: '#05161a', mid: '#081d1e', lit: '#0e2a25', rim: '#345e48' };
    drawBush(fgx, 2, 4, 28, 16, 11, palFgL);
    drawBush(fgx, 24, -4, 20, 12, 12, palFgL);
    drawBush(fgx, -4, 22, 14, 12, 13, palFgL);
    drawBush(fgx, 382, 4, 28, 16, 21, palFgR);
    drawBush(fgx, 360, -5, 20, 12, 22, palFgR);
    drawBush(fgx, 388, 22, 14, 12, 23, palFgR);
    drawFern(fgx, 22, 221, 30, 1, 31, true);
    drawFern(fgx, 366, 221, 32, -1, 33, true);
    drawFern(fgx, 92, 222, 15, 1, 36, true);
    drawFern(fgx, 298, 222, 17, -1, 37, true);
    bgc.drawImage(fg, 0, 0);

    /* ---------- 11. elementos animados ---------- */
    const flows = [];
    {
      const rndF = S.rng(7171);
      for (let i = 0; i < 40; i++) {
        flows.push({
          u: rndF() * 2 - 1,
          y0: rndF(),
          spd: 0.035 + rndF() * 0.07,
          len: 2 + rndF() * 4.5,
          ph: rndF() * TAU,
          bright: rndF(),
        });
      }
    }
    const glints = [];
    {
      const rndG = S.rng(6060);
      for (let y = Y_FAR + 5; y < H - 1; y++) {
        if (rndG() < 0.42) continue;
        const kk = (y - Y_FAR) / (H - Y_FAR);
        if (rndG() < 0.74 - kk * 0.5) continue;
        const cx = SCX[y];
        const hw = SHW[y];
        const count = 1 + Math.floor(rndG() * 2);
        for (let j = 0; j < count; j++) {
          const u = (rndG() * 2 - 1) * 0.84;
          const x = Math.round(cx + u * hw);
          const sp = sunPatchAt(x, y);
          glints.push({
            x, y,
            ph: rndG() * TAU,
            spd: 1 + rndG() * 2.2,
            w: 0.25 + rndG() * 0.7 + sp * 0.6,
            warm: sp > 0.22,
            dim: kk < 0.3,
            len: 1 + Math.floor(rndG() * (sp > 0.3 ? 3 : 2)),
          });
        }
      }
    }
    // halos tramados pre-renderizados para las motas de luz
    const glowSprite = (r, rgb, peak) => {
      const size = r * 2 + 1;
      const cv = S.canvas(size, size);
      const c2 = S.ctx2d(cv);
      const img = c2.createImageData(size, size);
      const d = img.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (x - r) / (r + 0.5);
          const dy = (y - r) / (r + 0.5);
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist >= 1) continue;
          const f = Math.pow(1 - dist, 1.55) * peak;
          const q = Math.floor(f * 5 + S.bayer(x + r, y + r)) / 5;
          if (q <= 0) continue;
          const o = (y * size + x) * 4;
          d[o] = rgb[0];
          d[o + 1] = rgb[1];
          d[o + 2] = rgb[2];
          d[o + 3] = Math.round(Math.min(1, q) * 255);
        }
      }
      c2.putImageData(img, 0, 0);
      return cv;
    };
    const HALO_WARM = [3, 5, 7].map((r) => glowSprite(r, [255, 232, 158], 0.66));
    const HALO_COOL = [3, 5, 7].map((r) => glowSprite(r, [186, 234, 206], 0.56));
    const HALO_FIRE = glowSprite(3, [198, 238, 150], 0.62);

    /* ---------- capas de luz viva: polvo en los haces y huecos de sol ---------- */
    const BEAM_BOX = { x: 96, y: 0, w: 260, h: 208 };
    const makeBeamLayer = (style, seed, rgb) => {
      const w = BEAM_BOX.w;
      const h = BEAM_BOX.h;
      const acc = new Float32Array(w * h);
      for (const b of SHAFTS) {
        const spread = style === 0 ? 1.8 : style === 1 ? 1.06 : 0.94;
        for (let gy = Math.max(0, b.y0); gy <= b.yEnd && gy < H; gy++) {
          const k = (gy - b.y0) / (b.yEnd - b.y0);
          const cx = b.x0 + BEAM_DX * (gy - b.y0);
          const hwBase = b.w + (gy - b.y0) * b.grow;
          const hw = hwBase * spread;
          if (hw <= 0.2) continue;
          const xa = Math.max(BEAM_BOX.x, Math.floor(cx - hw));
          const xb = Math.min(BEAM_BOX.x + w - 1, Math.ceil(cx + hw));
          if (xa > xb) continue;
          const life = Math.pow(1 - k, 0.74) * clamp((gy - b.y0) / b.top + 0.35, 0, 1);
          const yy = gy - BEAM_BOX.y;
          for (let gx = xa; gx <= xb; gx++) {
            const u = (gx - cx) / hw;
            const au = Math.abs(u);
            if (au >= 1) continue;
            const prof = Math.pow(1 - au * au, style === 0 ? 1.12 : 1.5);
            let st;
            if (style === 0) {
              // la misma veta que los haces pintados, para que la luz los siga
              const u0 = (gx - cx) / hwBase;
              st = 0.5 + 0.74 * S.fbm2(u0 * 1.7 + b.seed * 2.3, gy * 0.052 + b.seed * 1.9, 2);
            } else {
              st = Math.pow(S.fbm2(u * 2.1 + b.seed * 2.3 + seed * 3.7, gy * 0.082 + b.seed * 1.9 + seed, 2), 2.1) * 1.55 + 0.2;
            }
            acc[yy * w + (gx - BEAM_BOX.x)] += b.amp * prof * life * st;
          }
        }
      }
      const cv = S.canvas(w, h);
      const c2 = S.ctx2d(cv);
      const img = c2.createImageData(w, h);
      const d = img.data;
      const steps = style === 0 ? 8 : style === 1 ? 7 : 4;
      const gain = style === 0 ? 0.34 : style === 1 ? 0.42 : 0.7;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const gx = x + BEAM_BOX.x;
          const gy = y + BEAM_BOX.y;
          let v = acc[y * w + x];
          if (v < 0.025) continue;
          if (style === 2) {
            // polvo fino: sólo los granos más densos destellan
            const spk = S.noise2(gx * 0.83 + seed * 7.7, gy * 0.91 + seed * 3.1);
            if (spk < 0.79) continue;
            v = Math.min(1, v * 0.8) * Math.pow((spk - 0.79) / 0.21, 1.3);
          } else {
            v = Math.min(1, v * gain);
          }
          const q = Math.floor(v * steps + S.bayer(gx, gy)) / steps;
          if (q <= 0) continue;
          const o = (y * w + x) * 4;
          d[o] = rgb[0];
          d[o + 1] = rgb[1];
          d[o + 2] = rgb[2];
          d[o + 3] = Math.round(Math.min(1, q) * 255);
        }
      }
      c2.putImageData(img, 0, 0);
      return cv;
    };
    const BEAM_LAYERS = [
      makeBeamLayer(0, 1.7, [255, 237, 196]),
      makeBeamLayer(1, 4.3, [255, 243, 207]),
      makeBeamLayer(2, 7.9, [255, 250, 222]),
    ];

    const DAP_BOX = { x: 0, y: 122, w: W, h: H - 122 };
    const makeDappleLayer = (seed, rgb) => {
      const w = DAP_BOX.w;
      const h = DAP_BOX.h;
      const cv = S.canvas(w, h);
      const c2 = S.ctx2d(cv);
      const img = c2.createImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++) {
        const gy = y + DAP_BOX.y;
        for (let x = 0; x < w; x++) {
          if (!onLand(x, gy, 1)) continue;
          const pool = Math.max(sunPatchAt(x, gy), dappleAt(x, gy) * 0.86);
          if (pool < 0.07) continue;
          // huecos de hoja que se abren y cierran al mecerse
          const nz = S.fbm2(x * 0.22 + seed * 5.3, gy * 0.28 + seed * 2.9, 2);
          const hole = S.smooth(clamp((nz - 0.43) / 0.34, 0, 1));
          if (hole <= 0.02) continue;
          const grain = 0.55 + 0.45 * S.noise2(x * 0.57 + seed * 1.3, gy * 0.63 + seed * 4.1);
          const v = clamp(pool * hole * grain * 0.8, 0, 1);
          const q = Math.floor(v * 4 + S.bayer(x, gy)) / 4;
          if (q <= 0) continue;
          const o = (y * w + x) * 4;
          d[o] = rgb[0];
          d[o + 1] = rgb[1];
          d[o + 2] = rgb[2];
          d[o + 3] = Math.round(Math.min(1, q) * 255);
        }
      }
      c2.putImageData(img, 0, 0);
      return cv;
    };
    const DAP_LAYERS = [
      makeDappleLayer(1.3, [255, 238, 186]),
      makeDappleLayer(6.1, [255, 244, 204]),
    ];

    const motes = [];
    {
      const rndM = S.rng(5151);
      const addMote = (x, y, big, raw) => {
        motes.push({
          x, y,
          rx: 2 + rndM() * (big ? 4.5 : 6.5),
          ry: 2 + rndM() * (big ? 3.5 : 5),
          ph: rndM() * TAU,
          sp: 0.32 + rndM() * 0.66,
          tw: 0.9 + rndM() * 1.5,
          big,
          cool: rndM() < 0.26,
          size: big ? 2 : rndM() < 0.42 ? 1 : 0,
          raw,
        });
      };
      // primero: esporas y polen dentro de los haces (alineados con la luz)
      let guard = 0;
      while (motes.length < 58 && guard < 1200) {
        guard++;
        const b = SHAFTS[Math.floor(rndM() * SHAFTS.length)];
        const y = b.y0 + b.top + rndM() * (b.yEnd - b.y0 - b.top);
        const cx = b.x0 + BEAM_DX * (y - b.y0);
        const hw = b.w + (y - b.y0) * b.grow;
        const u = (rndM() * 2 - 1) * 0.84;
        const x = Math.round(cx + u * hw);
        if (x < 2 || x > W - 3) continue;
        const fall = 1 - (y - b.y0) / (b.yEnd - b.y0);
        const lim = (1 - u * u) * (0.3 + 0.7 * fall);
        if (rndM() > lim * 1.65) continue;
        addMote(x, y, rndM() < 0.32, 0.62 + rndM() * 0.38);
      }
      // luego: polvo suspendido en las zonas iluminadas
      guard = 0;
      while (motes.length < 82 && guard < 1200) {
        guard++;
        const x = Math.round(92 + rndM() * 238);
        const y = Math.round(16 + rndM() * 176);
        const la = lightAt(x, y) * (0.32 + 0.76 * S.fbm2(x * 0.03 + 2, y * 0.03 + 5, 2));
        if (la < 0.16 + rndM() * 0.3) continue;
        if (rndM() < 0.34) continue;
        addMote(x, y, rndM() < 0.22, 0.36 + rndM() * 0.42);
      }
    }

    // hojas y pétalos que caen del dosel
    const fallers = [];
    {
      const rndFa = S.rng(5527);
      for (let i = 0; i < 12; i++) {
        fallers.push({
          x0: 64 + rndFa() * 268,
          y0: rndFa() * 218,
          spd: 3.4 + rndFa() * 6.2,
          sway: 4 + rndFa() * 9,
          swSpd: 0.45 + rndFa() * 0.8,
          ph: rndFa() * TAU,
          kind: rndFa() < 0.44 ? 0 : rndFa() < 0.76 ? 1 : 2,
          spin: 1.6 + rndFa() * 1.8,
          size: rndFa() < 0.35 ? 2 : 1,
        });
      }
    }

    // hojas flotando corriente abajo
    const floatLeaves = [];
    {
      const rndLf = S.rng(3319);
      for (let i = 0; i < 9; i++) {
        floatLeaves.push({
          y0: rndLf(),
          u: (rndLf() * 2 - 1) * 0.78,
          spd: 0.017 + rndLf() * 0.026,
          ph: rndLf() * TAU,
          rot: 0.55 + rndLf() * 0.9,
          warm: rndLf() < 0.56,
          big: rndLf() < 0.42,
          drift: (rndLf() - 0.5) * 0.24,
          pale: rndLf() < 0.3,
        });
      }
    }

    // zapateros que se deslizan sobre el agua y abren anillos tenues
    const skaters = [
      { ax: 213, ay: 163, rx: 7, ry: 2.4, s1: 0.24, s2: 0.6, ph: 0.5, bl: 0.13 },
      { ax: 189, ay: 187, rx: 8, ry: 2.8, s1: 0.19, s2: 0.52, ph: 2.4, bl: 0.11 },
      { ax: 220, ay: 197, rx: 6, ry: 2.2, s1: 0.27, s2: 0.66, ph: 4.0, bl: 0.15 },
    ];

    // libélulas que tiemblan sobre el cauce iluminado
    const dragonflies = [
      { ax: 221, ay: 152, rx: 11, ry: 5, s1: 0.36, s2: 0.83, ph: 0.7, wing: '#dcf1e9' },
      { ax: 170, ay: 181, rx: 13, ry: 5.5, s1: 0.3, s2: 0.72, ph: 3.4, wing: '#e4f1f3' },
    ];

    // espadañas y juncos que se mecen en las orillas
    const reeds = [
      { x: 94, y: 200, len: 21, lean: -3.4, ph: 0.4, head: true, lit: false },
      { x: 101, y: 206, len: 17, lean: 1.8, ph: 1.7, head: true, lit: false },
      { x: 88, y: 196, len: 19, lean: -4.8, ph: 3.0, head: true, lit: false },
      { x: 242, y: 205, len: 20, lean: 4.0, ph: 2.2, head: true, lit: false },
      { x: 248, y: 202, len: 16, lean: -2.2, ph: 0.9, head: true, lit: true },
      { x: 236, y: 198, len: 14, lean: 3.0, ph: 4.1, head: false, lit: false },
      { x: 251, y: 208, len: 18, lean: 5.0, ph: 5.0, head: true, lit: false },
      { x: 230, y: 190, len: 12, lean: -2.6, ph: 2.6, head: false, lit: true },
    ];

    // ondas que se abren alrededor de la piedra del cauce
    const ripples = [
      { cx: 205, cy: 179.6, spd: 0.16, off: 0.0, max: 14, flat: 0.44 },
      { cx: 208.5, cy: 183.2, spd: 0.13, off: 0.4, max: 12, flat: 0.42 },
      { cx: 201.5, cy: 186.2, spd: 0.105, off: 0.72, max: 10, flat: 0.42 },
      { cx: 204, cy: 170.2, spd: 0.18, off: 0.55, max: 8, flat: 0.46 },
    ];

    // mariposas pálidas cerca de los claros
    const butterflies = [
      { ax: 222, ay: 148, rx: 19, ry: 8, s1: 0.34, s2: 0.79, ph: 0.4, wing: 9.5, colA: '#f6eec9', colB: '#dccb93' },
      { ax: 140, ay: 162, rx: 14, ry: 7, s1: 0.42, s2: 0.68, ph: 2.3, wing: 11.2, colA: '#dbe9ec', colB: '#a8c7d0' },
    ];

    // pájaros lejanos cruzando el claro en formación de V
    const birds = [
      { off: 0, dy: 0, ph: 0.3, wing: 4.7, big: true },
      { off: -6.4, dy: 2.6, ph: 1.7, wing: 4.1, big: false },
      { off: 6.2, dy: 3.0, ph: 2.6, wing: 4.4, big: false },
    ];

    // luciérnagas tenues en la penumbra
    const fireflies = [];
    {
      const rndFi = S.rng(8831);
      for (let i = 0; i < 8; i++) {
        const left = i % 2 === 0;
        fireflies.push({
          x: left ? 14 + rndFi() * 112 : 262 + rndFi() * 104,
          y: 148 + rndFi() * 52,
          rx: 5 + rndFi() * 8,
          ry: 3 + rndFi() * 5,
          sp: 0.24 + rndFi() * 0.4,
          ph: rndFi() * TAU,
          bl: 0.55 + rndFi() * 0.65,
        });
      }
    }
    const swayBlades = [];
    {
      const rndSw = S.rng(818);
      for (let i = 0; i < 38; i++) {
        const left = i % 2 === 0;
        const x = left ? 20 + rndSw() * 64 : 268 + rndSw() * 100;
        const y = 211 + Math.round(rndSw() * 5);
        swayBlades.push({
          x: Math.round(x), y,
          len: 5 + rndSw() * 9,
          lean: (rndSw() - 0.5) * 5,
          ph: rndSw() * TAU,
          lit: !left && rndSw() < 0.55 ? true : rndSw() < 0.3,
        });
      }
    }

    return {
      // Base pintada (sin capa dinámica) y geometría del cauce: las usa el
      // regalo para derivar sus estados de luz sin reconstruir la escena.
      bg,
      SCX,
      SHW,
      gy,
      // helpers de geometría/luz por si el consumidor quiere pintar encima
      onLand,
      lightAt,
      sunPatchAt,
      dappleAt,
      gapLight,
      // geometría de los haces: el regalo la usa para dispersar su luz
      shafts: SHAFTS,
      beamDx: BEAM_DX,
      render(ctx, t, still, env) {
        const M = env && env.map ? env.map : (c) => c;
        const ffScale = env && env.fireflies != null ? env.fireflies : 1;
        const react = env && env.react ? env.react : 0;
        // densidad de motas (1 = la pintura original); el regalo la baja para
        // que la luz respire sin que el polen se lea como ruido
        const moteAmt = env && env.motes != null ? env.motes : 1;
        const moteLight = !!(env && env.moteLight);
        // env.bg: undefined = fondo original de la ronda 6; null = sin fondo
        // (el consumidor pinta su fondo graduado); canvas = fondo alternativo.
        if (!env || env.bg === undefined) ctx.drawImage(bg, 0, 0);
        else if (env.bg) ctx.drawImage(env.bg, 0, 0);

        // luz viva: polvo suspendido en los haces y huecos de sol en el suelo
        const beamAmt = env && env.beamAmt != null ? env.beamAmt : 1;
        const dappleAmt = env && env.dappleAmt != null ? env.dappleAmt : 1;
        if (beamAmt > 0.015 || dappleAmt > 0.015) {
          ctx.globalCompositeOperation = 'lighter';
          if (dappleAmt > 0.015) {
            const bx0 = Math.round(Math.sin(t * 0.21 + 0.6) * 1.5);
            const bx1 = Math.round(Math.sin(t * 0.19 + 2.4) * 1.5);
            ctx.globalAlpha = 0.10 * dappleAmt * (0.82 + 0.18 * Math.sin(t * 0.33 + 1.7));
            ctx.drawImage(DAP_LAYERS[0], DAP_BOX.x + bx0, DAP_BOX.y);
            ctx.globalAlpha = 0.075 * dappleAmt * (0.82 + 0.18 * Math.sin(t * 0.29 + 4.1));
            ctx.drawImage(DAP_LAYERS[1], DAP_BOX.x + bx1, DAP_BOX.y);
          }
          if (beamAmt > 0.015) {
            const b0 = 0.62 + 0.26 * Math.sin(t * 0.37);
            const b1 = 0.7 + 0.3 * Math.sin(t * 0.43 + 1.9);
            const ox1 = Math.round(Math.sin(t * 0.18 + 0.4));
            const oy1 = Math.round(Math.cos(t * 0.15 + 1.2));
            const ox2 = Math.round(Math.sin(t * 0.24 + 2.6));
            const oy2 = Math.round(Math.cos(t * 0.2 + 0.3));
            ctx.globalAlpha = 0.24 * beamAmt * b0;
            ctx.drawImage(BEAM_LAYERS[0], BEAM_BOX.x, BEAM_BOX.y);
            ctx.globalAlpha = 0.26 * beamAmt * b1;
            ctx.drawImage(BEAM_LAYERS[1], BEAM_BOX.x + ox1, BEAM_BOX.y + oy1);
            ctx.globalAlpha = 0.40 * beamAmt * (0.65 + 0.35 * Math.sin(t * 0.9 + 0.7));
            ctx.drawImage(BEAM_LAYERS[2], BEAM_BOX.x + ox2, BEAM_BOX.y + oy2);
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }

        // corriente: estelas que bajan por el cauce
        for (const f of flows) {
          const k = S.fract(f.y0 + t * f.spd);
          const yi = Math.round(Y_FAR + 4 + k * (H - Y_FAR - 7));
          if (yi < Y_FAR + 3 || yi > H - 2) continue;
          const shimmer = 0.6 + 0.4 * Math.sin(t * 3 + f.ph) + react * 0.3;
          if (shimmer < 0.54) continue;
          const x = Math.round(SCX[yi] + f.u * Math.max(0, SHW[yi] - 3));
          const len = Math.max(1, Math.round(f.len * (0.35 + k * 0.85)));
          const inSun = sunPatchAt(x, yi) > 0.35;
          ctx.fillStyle = M(inSun ? (f.bright > 0.5 ? '#fdf2bd' : '#e3d28c') : f.bright > 0.6 ? '#6cc5bd' : '#2f8e96');
          ctx.fillRect(x - (len >> 1), yi, len, 1);
        }

        // destellos sobre el agua
        for (const gl of glints) {
          const v = Math.sin(t * gl.spd + gl.ph) + react * 0.32;
          if (v < 0.34 - gl.w * 0.18) continue;
          ctx.fillStyle = M(gl.warm
            ? (v > 0.72 ? '#fff4c6' : '#ecd88f')
            : gl.dim
              ? (v > 0.84 ? '#5fb4ab' : '#2f8a8f')
              : (v > 0.8 ? '#c9eedb' : '#5fb4ab'));
          const len = v > 0.86 - react * 0.22 ? gl.len : 1;
          ctx.fillRect(gl.x - (len >> 1), gl.y, len, 1);
        }

        // ondas que se abren alrededor de la piedra del cauce
        for (const r of ripples) {
          const p = S.fract(t * r.spd + r.off);
          if (p < 0.07) continue;
          const fade = Math.min(1, (p - 0.07) / 0.16) * Math.min(1, (1 - p) / 0.3);
          const rad = 2.6 + p * r.max;
          const radY = Math.max(1, rad * r.flat);
          const n = Math.ceil(rad * 5.7);
          for (let j = 0; j < n; j++) {
            const a = j / n * TAU + p * 0.6;
            const px = Math.round(r.cx + Math.cos(a) * rad);
            const py = Math.round(r.cy + Math.sin(a) * radY);
            if (py < Y_FAR + 2 || py >= H - 1 || px < 2 || px >= W - 2) continue;
            if (Math.abs(px - SCX[py]) > SHW[py] - 1) continue;
            // la onda rodea la piedra, no la atraviesa
            const rdx = (px - 205.2) / 8.6, rdy = (py - 173.4) / 5.6;
            if (rdx * rdx + rdy * rdy < 1) continue;
            if (S.bayer(px, py) > fade * 0.92) continue;
            ctx.fillStyle = M(p < 0.24 ? '#c6ecde' : p < 0.52 ? '#7fc7bb' : p < 0.8 ? '#54a3a0' : '#387f87');
            ctx.fillRect(px, py, 1, 1);
          }
        }

        // hojas flotando corriente abajo
        for (const l of floatLeaves) {
          const k = S.fract(l.y0 + t * l.spd);
          const yi = Math.round(Y_FAR + 9 + k * (H - Y_FAR - 13));
          if (yi < Y_FAR + 6 || yi > H - 2) continue;
          const hw = SHW[yi];
          if (hw < 3) continue;
          const u = clamp(l.u + Math.sin(t * 0.55 + l.ph) * 0.11 + k * l.drift, -0.86, 0.86);
          const x = Math.round(SCX[yi] + u * (hw - 1));
          const sun = sunPatchAt(x, yi) > 0.3;
          const spin = Math.sin(t * l.rot + l.ph);
          const edge = Math.abs(spin) < 0.32;
          // sombra mojada bajo la hoja
          ctx.fillStyle = M('#0c3340');
          ctx.fillRect(x - (edge ? 0 : 1), yi + 1, edge ? 2 : 3, 1);
          let baseC, hiC;
          if (l.pale) {
            baseC = spin > 0 ? (sun ? '#f6ddd2' : '#d9b9b2') : (sun ? '#e5c2bc' : '#b89595');
            hiC = sun ? '#fff3e6' : '#efd9d0';
          } else if (l.warm) {
            baseC = spin > 0 ? (sun ? '#e6cc82' : '#b5904f') : (sun ? '#c9a65c' : '#8d7040');
            hiC = sun ? '#f4e4a8' : '#d3c48e';
          } else {
            baseC = spin > 0 ? (sun ? '#a9b866' : '#7c9754') : (sun ? '#8aa057' : '#5d7c48');
            hiC = sun ? '#dbe4a0' : '#b7c68a';
          }
          if (edge) {
            ctx.fillStyle = M(baseC);
            ctx.fillRect(x, yi - 1, 1, 2);
            ctx.fillStyle = M(hiC);
            ctx.fillRect(x, yi - 1, 1, 1);
          } else {
            const len = l.big ? 4 : 3;
            ctx.fillStyle = M(baseC);
            ctx.fillRect(x - 1, yi, len, 1);
            ctx.fillRect(x + (spin > 0 ? -1 : len - 2), yi - 1, 2, 1);
            ctx.fillStyle = M(hiC);
            ctx.fillRect(x, yi, l.big ? 2 : 1, 1);
          }
          if (k > 0.08) {
            ctx.fillStyle = M(l.pale ? (sun ? '#ffeede' : '#e8cdc8') : sun ? '#f2e0a2' : '#6cc0b6');
            ctx.fillRect(x + (spin > 0 ? -2 : 2), yi - 1, 1, 1);
          }
        }

        // zapateros: patas finas, brillo y anillo tenue al deslizarse
        for (const s of skaters) {
          const x = Math.round(s.ax + Math.sin(t * s.s1 + s.ph) * s.rx + Math.sin(t * s.s2 + s.ph * 2) * 1.2);
          const y = Math.round(s.ay + Math.cos(t * s.s2 + s.ph) * s.ry);
          if (y < 0 || y >= H) continue;
          if (Math.abs(x - SCX[y]) > SHW[y] - 3) continue;
          const p = S.fract(t * s.bl + s.ph);
          if (p < 0.55) {
            const rad = 1.6 + p * 5.2;
            const radY = Math.max(0.6, rad * 0.42);
            const fade = 1 - p / 0.55;
            for (let j = 0; j < 12; j++) {
              const a = j / 12 * TAU;
              const rx = Math.round(x + Math.cos(a) * rad);
              const ry = Math.round(y + 0.5 + Math.sin(a) * radY);
              if (ry < 0 || ry >= H || rx < 0 || rx >= W) continue;
              if (S.bayer(rx, ry) > fade * 0.9) continue;
              ctx.fillStyle = M(fade > 0.5 ? '#c4ebe0' : '#63b5b3');
              ctx.fillRect(rx, ry, 1, 1);
            }
          }
          ctx.fillStyle = M('#0a3340');
          ctx.fillRect(x - 1, y + 1, 3, 1);
          ctx.fillStyle = M('#17464a');
          ctx.fillRect(x - 3, y + 1, 2, 1);
          ctx.fillRect(x + 2, y + 1, 2, 1);
          // hoyuelos claros donde las patas tocan la superficie
          ctx.fillStyle = M('#bfe6da');
          ctx.fillRect(x - 3, y + 1, 1, 1);
          ctx.fillRect(x + 3, y + 1, 1, 1);
          ctx.fillStyle = M('#2c3a32');
          ctx.fillRect(x, y, 1, 1);
          ctx.fillStyle = M('#d2efe4');
          ctx.fillRect(x, y - 1, 1, 1);
        }

        // enredaderas del dosel: las que dan al claro quedan a contraluz, doradas
        for (const v of vines) {
          const sway = still ? 0 : Math.sin(t * 0.8 + v.ph) * v.sw;
          for (let k = 0; k < v.len; k++) {
            const u = k / v.len;
            const px = Math.round(v.x + sway * u * u + Math.sin(k * 0.9 + v.ph) * 0.5);
            const py = v.y + k;
            if (v.lit) {
              const warm = k > v.len * 0.42;
              ctx.fillStyle = M(warm ? '#b3a555' : '#6d8044');
              ctx.fillRect(px, py, 1, 1);
              if (k > 0 && k % 3 === 1) {
                const sd = k % 2 === 0 ? 1 : -1;
                ctx.fillStyle = M(warm ? '#d9c56c' : '#93a452');
                ctx.fillRect(px + sd, py, 1, 1);
              }
              if (k === v.len - 1) {
                ctx.fillStyle = M('#e9d47c');
                ctx.fillRect(px, py, 1, 1);
                ctx.fillStyle = M('#c6b660');
                ctx.fillRect(px - 1, py, 1, 1);
                ctx.fillStyle = M('#9aa950');
                ctx.fillRect(px + 1, py + 1, 1, 1);
              }
            } else {
              ctx.fillStyle = M(k > v.len * 0.55 ? '#16382f' : '#0e2827');
              ctx.fillRect(px, py, 1, 1);
              if (k > 1 && k % 3 === 2) {
                ctx.fillStyle = M(k > v.len * 0.6 ? '#245342' : '#173c32');
                ctx.fillRect(px + (k % 2 === 0 ? 1 : -1), py, 1, 1);
              }
              if (k === v.len - 1) {
                ctx.fillStyle = M('#2c5a43');
                ctx.fillRect(px + 1, py + 1, 1, 1);
              }
            }
          }
        }

        // hojas, pétalos y semillas que caen del dosel
        for (const f of fallers) {
          const fy = Math.round(((f.y0 + t * f.spd) % (H + 24)) - 12);
          if (fy < 2 || fy > H - 2) continue;
          const fx = Math.round(f.x0 + Math.sin(t * f.swSpd + f.ph) * f.sway + (fy - 100) * 0.1);
          if (fx < 2 || fx > W - 3) continue;
          const lit = lightAt(fx, fy) > 0.18;
          const fl = Math.sin(t * f.spin + f.ph * 1.4);
          if (f.kind === 0) {
            if (Math.abs(fl) < 0.34) {
              ctx.fillStyle = M(lit ? (fl > 0 ? '#c9a75a' : '#e2c57c') : (fl > 0 ? '#7b8a4d' : '#5d6f3f'));
              ctx.fillRect(fx, fy, 1, 2);
            } else {
              ctx.fillStyle = M(lit ? (fl > 0 ? '#c9a75a' : '#e2c57c') : (fl > 0 ? '#7b8a4d' : '#5d6f3f'));
              ctx.fillRect(fx - 1, fy, 3, 1);
              ctx.fillRect(fx + (fl > 0 ? -1 : 1), fy - 1, 1, 1);
              ctx.fillStyle = M(lit ? '#f0dfa2' : '#98a565');
              ctx.fillRect(fx, fy, 1, 1);
            }
          } else if (f.kind === 1) {
            ctx.fillStyle = M(lit ? '#f1ddc9' : '#c7ad9e');
            ctx.fillRect(fx, fy, 2, 1);
            ctx.fillRect(fx + (fl > 0 ? 0 : 1), fy - 1, 1, 1);
            if (f.size === 2 && fl > 0.2) {
              ctx.fillStyle = M(lit ? '#e3c0b4' : '#a98d84');
              ctx.fillRect(fx + 1, fy + 1, 1, 1);
            }
          } else {
            ctx.fillStyle = M(lit ? '#f6efd0' : '#c2bfa0');
            ctx.fillRect(fx, fy, 1, 1);
            ctx.fillStyle = M(lit ? '#c4bb90' : '#8f917a');
            ctx.fillRect(fx + (fl > 0 ? -1 : 1), fy - 1, 1, 1);
            ctx.fillRect(fx + (fl > 0 ? -2 : 2), fy, 1, 1);
          }
        }

        // pájaros lejanos cruzando el claro: siluetas en V que aletean despacio
        {
          const base = 262 + ((t * 1.35 + 14) % 60);
          for (const b of birds) {
            const bx = Math.round(base + b.off);
            const by = Math.round(25 + b.dy + Math.sin(t * 0.5 + b.ph) * 1.4 - (base - 262) * 0.04);
            if (bx < 256 || bx > 336 || by < 6 || by > 44) continue;
            const flap = Math.sin(t * b.wing + b.ph);
            ctx.fillStyle = M(flap > -0.1 ? '#3d5c50' : '#4a6a5c');
            if (Math.abs(flap) < 0.28) {
              // planeo: alas en V suave, más cerrada
              ctx.fillStyle = M('#47665a');
              ctx.fillRect(bx - 1, by, 1, 1);
              ctx.fillRect(bx + 1, by, 1, 1);
              ctx.fillStyle = M('#557567');
              ctx.fillRect(bx, by + 1, 1, 1);
              if (b.big) {
                ctx.fillStyle = M('#47665a');
                ctx.fillRect(bx - 2, by - 1, 1, 1);
                ctx.fillRect(bx + 2, by - 1, 1, 1);
              }
            } else if (flap > 0) {
              // aleteo ascendente: V clara con el cuerpo en el vértice
              ctx.fillRect(bx - 1, by, 1, 1);
              ctx.fillRect(bx + 1, by, 1, 1);
              ctx.fillStyle = M('#547467');
              ctx.fillRect(bx, by, 1, 1);
              ctx.fillStyle = M('#47665a');
              ctx.fillRect(bx - 2, by - 1, 1, 1);
              ctx.fillRect(bx + 2, by - 1, 1, 1);
              if (b.big) {
                ctx.fillStyle = M('#547467');
                ctx.fillRect(bx - 3, by - 2, 1, 1);
                ctx.fillRect(bx + 3, by - 2, 1, 1);
              }
            } else {
              // aleteo descendente: alas en arco invertido
              ctx.fillRect(bx - 1, by + 1, 1, 1);
              ctx.fillRect(bx + 1, by + 1, 1, 1);
              ctx.fillStyle = M('#547467');
              ctx.fillRect(bx, by, 1, 1);
              ctx.fillStyle = M('#47665a');
              ctx.fillRect(bx - 2, by + 2, 1, 1);
              ctx.fillRect(bx + 2, by + 2, 1, 1);
              if (b.big) {
                ctx.fillStyle = M('#547467');
                ctx.fillRect(bx - 3, by + 2, 1, 1);
                ctx.fillRect(bx + 3, by + 2, 1, 1);
              }
            }
          }
        }

        // mariposas pálidas
        for (const b of butterflies) {
          const x = Math.round(b.ax + Math.sin(t * b.s1 + b.ph) * b.rx + Math.sin(t * b.s2 + b.ph * 2.1) * 4);
          const y = Math.round(b.ay + Math.cos(t * b.s2 + b.ph) * b.ry + Math.sin(t * b.s1 * 1.7 + b.ph * 0.6) * 2.2);
          const fl = Math.sin(t * b.wing + b.ph * 3.1);
          if (fl > 0.25) {
            ctx.fillStyle = M(b.colA);
            ctx.fillRect(x - 2, y - 1, 2, 1);
            ctx.fillRect(x + 1, y - 1, 2, 1);
            ctx.fillStyle = M(b.colB);
            ctx.fillRect(x - 1, y, 1, 1);
            ctx.fillRect(x + 1, y, 1, 1);
          } else if (fl < -0.25) {
            ctx.fillStyle = M(b.colB);
            ctx.fillRect(x - 2, y, 2, 1);
            ctx.fillRect(x + 1, y, 2, 1);
            ctx.fillStyle = M(b.colA);
            ctx.fillRect(x - 2, y + 1, 1, 1);
            ctx.fillRect(x + 2, y + 1, 1, 1);
          } else {
            ctx.fillStyle = M(b.colB);
            ctx.fillRect(x - 1, y, 1, 1);
            ctx.fillRect(x + 1, y, 1, 1);
          }
          ctx.fillStyle = M('#2b2f26');
          ctx.fillRect(x, y, 1, 1);
        }

        // libélulas: alas claras que vibran y abdomen esmaltado
        for (const d of dragonflies) {
          const x = Math.round(d.ax + Math.sin(t * d.s1 + d.ph) * d.rx + Math.sin(t * 2.7 + d.ph * 1.3) * 2.2);
          const y = Math.round(d.ay + Math.cos(t * d.s2 + d.ph) * d.ry + Math.sin(t * 1.9 + d.ph * 0.7) * 1.8);
          const hd = Math.cos(t * d.s1 + d.ph) >= 0 ? 1 : -1;
          const wf = Math.sin(t * 21 + d.ph);
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = M(d.wing);
          if (wf > 0.1) {
            const wUp = wf > 0.62 ? 2 : 1;
            ctx.fillRect(x - 1, y - wUp, 2, 1);
            ctx.fillRect(x + 1, y - wUp, 2, 1);
            if (wUp === 2) {
              ctx.fillRect(x - 2, y - 3, 1, 1);
              ctx.fillRect(x + 3, y - 3, 1, 1);
            }
          } else {
            ctx.fillRect(x - 2, y + 1, 2, 1);
            ctx.fillRect(x + 1, y + 1, 2, 1);
          }
          ctx.globalAlpha = 1;
          // abdomen segmentado
          ctx.fillStyle = M('#1f6a78');
          ctx.fillRect(x - hd * 2, y + 1, 2, 1);
          ctx.fillStyle = M('#5cc0bf');
          ctx.fillRect(x - hd * 2, y, 1, 1);
          ctx.fillRect(x - hd, y, 1, 1);
          // tórax y cabeza con brillo
          ctx.fillStyle = M('#2f8d96');
          ctx.fillRect(x, y, 1, 1);
          ctx.fillStyle = M('#0f3038');
          ctx.fillRect(x + hd, y, 1, 1);
          ctx.fillStyle = M('#a6e6da');
          ctx.fillRect(x + hd, y - 1, 1, 1);
        }

        // motas de luz: esporas y polen con halo tramado
        for (const m of motes) {
          if (moteAmt < 0.999 && (m.ph * 7.31) % 1 > moteAmt) continue;
          if (moteLight && lightAt(m.x, m.y) < 0.14) continue;
          const g = 0.5 + 0.5 * Math.sin(t * m.tw + m.ph);
          const la = m.raw * clamp(0.34 + lightAt(m.x, m.y) * 0.95, 0, 1);
          const lum = g * la + react * 0.14 * la;
          if (lum < 0.24) continue;
          const x = Math.round(m.x + Math.sin(t * m.sp + m.ph) * m.rx + Math.sin(t * m.sp * 0.31 + m.ph * 2.3) * 1.5);
          const y = Math.round(m.y + Math.cos(t * m.sp * 0.8 + m.ph * 1.7) * m.ry + Math.sin(t * m.sp * 0.53 + m.ph) * 1.2);
          const halo = m.cool ? HALO_COOL[m.size] : HALO_WARM[m.size];
          const hr = m.size === 0 ? 3 : m.size === 1 ? 5 : 7;
          ctx.globalAlpha = clamp((lum - 0.2) * 2.1, 0, 1) * (m.cool ? 0.75 : 0.95);
          ctx.drawImage(halo, x - hr, y - hr);
          ctx.globalAlpha = 1;
          if (m.cool) ctx.fillStyle = M(lum > 0.6 ? '#eaf7e8' : '#bfe0cf');
          else ctx.fillStyle = M(lum > 0.62 ? '#fff5cc' : '#e9d391');
          ctx.fillRect(x, y, 1, 1);
          if (m.size === 2 && lum > 0.52) {
            ctx.fillStyle = M(m.cool ? '#8fb8a8' : '#b7a468');
            ctx.fillRect(x - 1, y, 1, 1);
            ctx.fillRect(x + 1, y, 1, 1);
          }
        }

        // luciérnagas tenues en la penumbra
        if (ffScale > 0.02) {
          for (const f of fireflies) {
            const blink = Math.pow(0.5 + 0.5 * Math.sin(t * f.bl * 2.2 + f.ph * 3), 2.2);
            if (blink < 0.2) continue;
            const x = Math.round(f.x + Math.sin(t * f.sp + f.ph) * f.rx * (1 + react * 0.25));
            const y = Math.round(f.y + Math.cos(t * f.sp * 0.7 + f.ph * 1.9) * f.ry + react * Math.sin(t * 2 + f.ph) * 1.5);
            ctx.globalAlpha = blink * 0.85 * clamp(ffScale, 0, 1);
            ctx.drawImage(HALO_FIRE, x - 3, y - 3);
            ctx.globalAlpha = 1;
            ctx.fillStyle = M(blink > 0.5 ? '#e6f0a6' : '#a3b878');
            ctx.fillRect(x, y, 1, 1);
          }
        }

        // espadañas y juncos de las orillas
        for (const r of reeds) {
          const sway = still ? 0 : Math.sin(t * 0.9 + r.ph) * 2.0;
          const len = r.len;
          let tipX = r.x;
          let tipY = r.y - len;
          for (let k = 0; k < len; k++) {
            const u = k / len;
            const px = Math.round(r.x + (r.lean + sway) * u * u + Math.sin(u * 2.2 + r.ph) * 0.6);
            const py = r.y - k;
            ctx.fillStyle = M(u > 0.78
              ? (r.lit ? '#8d7443' : '#4f3f2a')
              : u > 0.4
                ? (r.lit ? '#3c6a4c' : '#173d32')
                : (r.lit ? '#264f3d' : '#0f2c28'));
            ctx.fillRect(px, py, 1, 1);
            if (k === Math.floor(len * 0.4)) {
              // hoja lateral arqueada
              const dir = r.lean >= 0 ? -1 : 1;
              ctx.fillStyle = M(r.lit ? '#427354' : '#1b4637');
              for (let j = 1; j <= 4; j++) {
                ctx.fillRect(px + dir * j, py - Math.round(j * j * 0.16) + (j > 2 ? 1 : 0), 1, 1);
              }
            }
            if (k === len - 1) {
              tipX = px;
              tipY = py;
            }
          }
          if (r.head) {
            // espiga cilíndrica con brillo y punta seca
            const hx = tipX, hy = tipY - 3;
            ctx.fillStyle = M(r.lit ? '#6d5636' : '#3a2c1e');
            ctx.fillRect(hx, hy + 1, 2, 3);
            ctx.fillRect(hx, hy, 1, 1);
            ctx.fillRect(hx, hy + 4, 1, 1);
            ctx.fillStyle = M(r.lit ? '#b8965d' : '#5f4b30');
            ctx.fillRect(hx + (r.lit ? 1 : 0), hy + 2, 1, 2);
            ctx.fillStyle = M(r.lit ? '#dcc084' : '#7c6441');
            ctx.fillRect(hx, hy - 1, 1, 1);
          }
        }

        // hierba del primer plano que se mece
        for (const b of swayBlades) {
          const sway = still ? 0 : Math.sin(t * 1.4 + b.ph) * 1.6;
          const len = Math.round(b.len);
          for (let k = 0; k < len; k++) {
            const u = k / len;
            const px = Math.round(b.x + (b.lean + sway) * u * u);
            const py = b.y - k;
            ctx.fillStyle = M(k > len * 0.62 && b.lit ? '#7f9455' : k > len * 0.4 ? '#0d2a26' : '#06181b');
            ctx.fillRect(px, py, 1, 1);
          }
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  S.scenes = S.scenes || [];
  S.scenes.push({
    id: 'arroyo',
    title: 'Arroyo del bosque',
    subtitle: 'Una tarde entre los árboles: la luz se filtra por el follaje y el agua corre entre el musgo.',
    ref: 'Inspirado en los bosques de Mark Ferrari y la luz de Eastward.',
    build,
  });
})();
