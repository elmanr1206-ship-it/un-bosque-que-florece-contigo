/* Un bosque que florece contigo · postal descargable del instante.
   Compone una captura limpia en alta resolución (1536×864, 4× el lienzo lógico
   384×216) sin brújula, sin isla y sin cursor, con un marco pixel-art sutil y
   el monograma «M + R», y la descarga como `bosque-recuerdo.png`. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;
  const H = 216;
  const SCALE = 4;
  const PW = W * SCALE;
  const PH = H * SCALE;

  /* Monograma mínimo «M + R» en píxeles de 3×5 para la esquina de la postal */
  const MONO = [
    '#...#.....####.',
    '##.##..#..#...#',
    '#.#.#.###.####.',
    '#...#..#..#..#.',
    '#...#.....#...#',
  ];

  function drawFrame(ctx) {
    // Marco interior dorado muy fino + esquinas pixel-art
    const m = 12;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 18, 0.35)';
    ctx.fillRect(0, 0, PW, m);
    ctx.fillRect(0, PH - m, PW, m);
    ctx.fillRect(0, m, m, PH - m * 2);
    ctx.fillRect(PW - m, m, m, PH - m * 2);

    ctx.fillStyle = 'rgba(255, 212, 128, 0.38)';
    ctx.fillRect(m, m, PW - m * 2, 2);
    ctx.fillRect(m, PH - m - 2, PW - m * 2, 2);
    ctx.fillRect(m, m, 2, PH - m * 2);
    ctx.fillRect(PW - m - 2, m, 2, PH - m * 2);

    // Esquinas pixeladas
    ctx.fillStyle = 'rgba(255, 232, 174, 0.72)';
    const corners = [
      [m, m],
      [PW - m - 6, m],
      [m, PH - m - 6],
      [PW - m - 6, PH - m - 6],
    ];
    for (let i = 0; i < corners.length; i++) {
      ctx.fillRect(corners[i][0], corners[i][1], 6, 2);
      ctx.fillRect(corners[i][0], corners[i][1], 2, 6);
    }

    // Monograma discreto «M + R» abajo a la derecha
    const px = 2;
    const ox = PW - m - 14 - MONO[0].length * px;
    const oy = PH - m - 12 - MONO.length * px;
    for (let r = 0; r < MONO.length; r++) {
      const row = MONO[r];
      for (let c = 0; c < row.length; c++) {
        if (row.charAt(c) !== '#') continue;
        ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
        ctx.fillRect(ox + c * px + 1, oy + r * px + 1, px, px);
        ctx.fillStyle = 'rgba(255, 234, 176, 0.78)';
        ctx.fillRect(ox + c * px, oy + r * px, px, px);
      }
    }
    ctx.restore();
  }

  function flash(root, reduced) {
    if (!root || reduced || typeof document === 'undefined') return;
    const el = document.createElement('div');
    el.className = 'postal-flash postal-flash--on';
    el.setAttribute('aria-hidden', 'true');
    root.appendChild(el);
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
    raf(() => {
      raf(() => {
        el.classList.remove('postal-flash--on');
      });
    });
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 520);
  }

  function renderCanvas(opts) {
    const o = opts || {};
    const cv = document.createElement('canvas');
    cv.width = PW;
    cv.height = PH;
    const ctx = cv.getContext('2d', { alpha: false });
    if (!ctx) return null;

    ctx.fillStyle = '#04070a';
    ctx.fillRect(0, 0, PW, PH);

    // Lienzo lógico limpio (sin brújula ni UI)
    const lifeCv = document.createElement('canvas');
    lifeCv.width = W;
    lifeCv.height = H;
    const lctx = lifeCv.getContext('2d');
    if (lctx) {
      lctx.imageSmoothingEnabled = false;
      if (!o.fondoListo && o.bgCanvas) {
        lctx.drawImage(o.bgCanvas, 0, 0);
        if (R.paletas && typeof R.paletas.drawSky === 'function') {
          R.paletas.drawSky(lctx, o.virt, o.snapVista, o.t);
        }
      }
      if (o.built && typeof o.built.render === 'function') {
        o.built.render(lctx, o.t, true, {
          bg: null,
          map: o.virt ? o.virt.map : null,
          motes: 0.4,
          moteLight: true,
          fireflies: Math.max(0, Math.min(1, (o.snapVista.night || 0) * 0.5)),
          react: o.react || 0,
          beamAmt: Math.max(0, Math.min(1, 0.9 - (o.snapVista.night || 0) * 0.76)) * (1 - 0.34 * (o.snapVista.rain || 0)) * (1 - 0.24 * (o.snapVista.fog || 0)),
          dappleAmt: Math.max(0, Math.min(1, 1 - (o.snapVista.night || 0))) * (1 - 0.55 * (o.snapVista.rain || 0)) * (1 - 0.4 * (o.snapVista.fog || 0)),
          ptr: null,
        });
      }
      if (R.vida && typeof R.vida.draw === 'function') {
        R.vida.draw(lctx, o.t, o.snapVista, o.virt);
      }
    }

    if (o.fondoListo && o.fondoImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(o.fondoImg, 0, 0, PW, PH);
      if (o.fondoNocheListo && o.fondoNocheImg && o.nocheVista > 0.005) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, o.nocheVista));
        ctx.drawImage(o.fondoNocheImg, 0, 0, PW, PH);
        ctx.restore();
      }
      if (R.luz && typeof R.luz.aplicar === 'function') {
        R.luz.aplicar(ctx, o.luzVista, { w: PW, h: PH });
      }
      if (o.mundoVivo && typeof o.mundoVivo.drawBase === 'function') {
        o.mundoVivo.drawBase(ctx, o.t, o.snapVista, null, PW, PH);
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(lifeCv, 0, 0, PW, PH);
      if (o.mundoVivo && typeof o.mundoVivo.drawAire === 'function') {
        o.mundoVivo.drawAire(ctx, o.t, o.snapVista, null, PW, PH);
      }
    } else {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(lifeCv, 0, 0, PW, PH);
    }

    drawFrame(ctx);
    return cv;
  }

  function download(cv, filename) {
    const name = filename || 'bosque-recuerdo.png';
    try {
      if (typeof cv.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        cv.toBlob(function (blob) {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = name;
          a.style.display = 'none';
          if (document.body) document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            if (a.parentNode) a.parentNode.removeChild(a);
            URL.revokeObjectURL(url);
          }, 800);
        }, 'image/png');
        return true;
      }
      if (typeof cv.toDataURL === 'function') {
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = name;
        a.click();
        return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  }

  function capture(opts) {
    const o = opts || {};
    const cv = renderCanvas(o);
    if (!cv) return null;
    if (o.download !== false) download(cv, o.filename);
    if (o.root) flash(o.root, !!o.reduced);
    return cv;
  }

  R.postal = {
    capture: capture,
    renderCanvas: renderCanvas,
    flash: flash,
    W: PW,
    H: PH,
  };
})();
