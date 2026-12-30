/* Un bosque que florece contigo · arranque, bucle y gestos.
   Una sola pantalla viva: fondos por hora × época × clima (paletas.js),
   reloj y clima (mundo.js), flora/fauna (vida.js), brújula píxel (brujula.js)
   e isla de música (isla.js) sobre la escena base (bosque-base.js). */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});
  const W = 384;
  const H = 216;
  const FPS = 24;
  const FRAME_MS = 1000 / FPS;
  const TRANSITION_FRAME_MS = 1000 / 60;
  const DAY_MIN = 7.5;
  const PORTRAIT_FOCUS_X = 204;
  const ISLA_EXPANDED_W = 192;
  const WEATHERS = ['despejado', 'llovizna', 'aguacero', 'niebla', 'rafaga'];

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  /* ---------- escala fina a pantalla completa (Scale2x/EPX + remate) ----------
     A partir de 4.5× (p. ej. 1920×1080) el nearest de 5 px se ve como un
     mosaico de bloques. Scale2x duplica contornos con detalle (768×432), una
     ampliación nítida ×2 (1536×864) mantiene el filo y el remate bilineal
     cubre el 1.25× restante hasta pantalla; ventana y retrato siguen nítidos. */
  const ESCALA_FINA_DESDE = 4.5;

  function escalaFinaActiva(fit, portrait) {
    return !portrait && fit >= ESCALA_FINA_DESDE;
  }

  // EPX/Scale2x sobre píxeles RGBA empaquetados (Uint32Array): duplica 2×.
  function escala2x(src, sw, sh, dst) {
    const dw = sw * 2;
    for (let y = 0; y < sh; y++) {
      const yu = (y > 0 ? y - 1 : 0) * sw;
      const yc = y * sw;
      const yd = (y < sh - 1 ? y + 1 : sh - 1) * sw;
      const o0 = y * 2 * dw;
      const o1 = o0 + dw;
      for (let x = 0; x < sw; x++) {
        const xl = x > 0 ? x - 1 : 0;
        const xr = x < sw - 1 ? x + 1 : sw - 1;
        const p = src[yc + x];
        const up = src[yu + x];
        const down = src[yd + x];
        const left = src[yc + xl];
        const right = src[yc + xr];
        const ox = x * 2;
        dst[o0 + ox] = left === up && left !== down && up !== right ? up : p;
        dst[o0 + ox + 1] = up === right && up !== left && right !== down ? right : p;
        dst[o1 + ox] = down === left && down !== right && left !== up ? left : p;
        dst[o1 + ox + 1] = right === down && right !== up && down !== left ? down : p;
      }
    }
  }

  R.escala = {
    umbral: ESCALA_FINA_DESDE,
    activa: escalaFinaActiva,
    escala2x: escala2x,
  };

  /* ---------- parámetros de URL (QA y atajos) ---------- */
  function readParams() {
    const q = new URLSearchParams(location.search);
    const num = (k) => {
      const v = q.get(k);
      if (v == null || v === '') return null;
      const n = Number(v);
      return isFinite(n) ? n : null;
    };
    const flag = (k, dflt) => {
      const v = q.get(k);
      if (v == null) return dflt;
      return !(v === '0' || v === 'false' || v === 'no');
    };
    const reduceMQ = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const dia = num('dia');
    const still = flag('still', false);
    const out = {
      hour: num('hora'),
      epoch: q.get('epoca'),
      weather: q.get('clima'),
      bias: q.get('sesgo'),
      dayMinutes: dia != null && dia > 0.05 ? dia : DAY_MIN,
      still: still,
      pinned: flag('pinned', false),
      reduced: flag('reduced', reduceMQ),
      fs: flag('fs', true),
      fade: flag('fade', true),
    };
    if (out.epoch && R.mundo.EPOCHS.indexOf(out.epoch) < 0) out.epoch = null;
    if (out.weather && WEATHERS.indexOf(out.weather) < 0) out.weather = null;
    if (out.bias !== 'nino' && out.bias !== 'nina' && out.bias !== 'neutro') out.bias = null;
    if (out.hour != null) out.hour = ((out.hour % 24) + 24) % 24;
    return out;
  }

  function boot() {
    if (!R.paletas || !R.mundo || !R.vida || !R.brujula || !R.isla || !R.bosque) return;
    const cfg = readParams();

    /* ---------- DOM ---------- */
    const screenCv = document.getElementById('bosque');
    const velo = document.getElementById('velo');
    const islaRoot = document.getElementById('isla');
    const motaCv = document.getElementById('mota');
    if (!screenCv || !islaRoot) return;
    const sctx = screenCv.getContext('2d', { alpha: true });
    const mctx = motaCv ? motaCv.getContext('2d') : null;

    // T-20: si la foto base de alta resolución está disponible, se dibuja en el
    // lienzo de pantalla y la capa viva 384×216 se compone encima (solo efectos
    // y fauna; la pintura de detalle ya no se reduce a 384).
    const fondoImg = document.getElementById('fondo');
    let fondoListo = false;
    function fondoDisponible() {
      return !!(fondoImg && fondoImg.complete && fondoImg.naturalWidth > 0);
    }
    if (fondoImg) {
      fondoImg.addEventListener('load', () => {
        fondoListo = fondoDisponible();
        if (fondoListo) layout();
      }, { once: true });
      fondoListo = fondoDisponible();
    }
    // T-20: la referencia nocturna (misma composición, otra luz) se carga
    // aparte y se funde con `night`, para que de noche se vea exactamente la
    // imagen de referencia y no un cielo pintado a mano sobre la foto diurna.
    const fondoNocheImg = document.getElementById('fondo-noche');
    let fondoNocheListo = false;
    function nocheDisponible() {
      return !!(fondoNocheImg && fondoNocheImg.complete && fondoNocheImg.naturalWidth > 0);
    }
    if (fondoNocheImg) {
      fondoNocheImg.addEventListener('load', () => {
        fondoNocheListo = nocheDisponible();
      }, { once: true });
      fondoNocheListo = nocheDisponible();
    }

    const frame = document.createElement('canvas');
    frame.width = W;
    frame.height = H;
    // T-17: fotograma lógico respaldado en CPU: getImageData deja de ser una
    // lectura GPU síncrona cada frame (causa principal del tirón a 1920×1080).
    const fctx = frame.getContext('2d', { willReadFrequently: true });
    fctx.imageSmoothingEnabled = false;

    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = W;
    bgCanvas.height = H;
    const bctx = bgCanvas.getContext('2d', { willReadFrequently: true });
    bctx.imageSmoothingEnabled = false;

    /* ---------- escala fina (pantalla completa) ---------- */
    // El buffer 4× se asigna solo si la escala grande lo pide; en ventana,
    // retrato y móvil no se reserva ni se ejecuta Scale2x.
    let finaCv = null;
    let finaCtx = null;
    let finaImg = null;
    let finaPix = null;
    let finaUpCv = null;
    let finaUpCtx = null;
    let escalaFina = false;

    function prepararEscalaFina() {
      if (finaCv) return;
      // T-18: buffer Scale2x 768×432, ampliación nítida ×2 a 1536×864 y remate
      // bilineal 1.25× a pantalla; una sola pasada Scale2x conserva la fluidez
      // de T-17 sin el estirado directo 2.5× que se veía borroso.
      finaCv = document.createElement('canvas');
      finaCv.width = W * 2;
      finaCv.height = H * 2;
      finaCtx = finaCv.getContext('2d', { alpha: false });
      finaImg = finaCtx.getImageData(0, 0, W * 2, H * 2);
      finaPix = new Uint32Array(finaImg.data.buffer);
      finaUpCv = document.createElement('canvas');
      finaUpCv.width = W * 4;
      finaUpCv.height = H * 4;
      finaUpCtx = finaUpCv.getContext('2d', { alpha: false });
      finaUpCtx.imageSmoothingEnabled = false;
    }

    /* ---------- escena base + módulos ---------- */
    const built = R.bosque;
    R.paletas.init(built.bg, built);
    R.vida.init(built);
    const mundo = R.mundo;
    mundo.init({
      dayMinutes: cfg.dayMinutes,
      bias: cfg.bias || undefined,
      hour: cfg.hour != null ? cfg.hour : undefined,
      epoch: cfg.epoch || undefined,
      weather: cfg.weather || undefined,
      still: cfg.still,
      reduced: cfg.reduced,
      pinned: cfg.pinned,
    });
    // con el reloj congelado (still / pinned) asentamos lluvia, niebla, viento y crecida
    if (cfg.still || cfg.pinned) {
      for (let i = 0; i < 240; i++) mundo.update(0.05);
    }

    let islaApi = null;
    let mundoVivo = null;
    try {
      islaApi = R.isla.init({ root: islaRoot, scale: 2, reduced: cfg.reduced });
    } catch (e) {
      islaApi = null;
    }
    R.brujula.init({});
    if (R.mundoVivo && typeof R.mundoVivo.init === 'function') {
      try {
        mundoVivo = R.mundoVivo.init({
          root: document.getElementById('regalo'),
          fondo: fondoImg,
          reduced: cfg.reduced,
          onFirstNote: () => {
            // Al abrir la primera carta de la visita, suena «So Fine» con fundido suave
            if (islaApi && typeof islaApi.play === 'function') {
              const st = typeof islaApi.status === 'function' ? islaApi.status() : null;
              if (!st || !st.playing) islaApi.play();
            }
          },
        });
      } catch (e) {
        mundoVivo = null;
      }
    }

    /* ---------- encaje en pantalla y escala ---------- */
    let fit = 1;
    let artL = 0;
    let artT = 0;
    let artW = W;
    let artH = H;
    let islaScale = 2;
    let motaScale = 1;
    let dpr = 1;

    /* ---------- puntero y mota de luz ---------- */
    const pointer = { sx: -999, sy: -999, x: -999, y: -999, inside: false, type: 'mouse' };
    const trail = [];
    let trailT = 0;
    let motaDirty = true;

    function drawMota() {
      if (!mctx) return;
      if (!pointer.inside || pointer.type === 'touch') {
        if (!motaDirty) return;
        mctx.clearRect(0, 0, 17, 17);
        motaDirty = false;
        return;
      }
      motaDirty = true;
      mctx.clearRect(0, 0, 17, 17);
      // estela mínima: los últimos fotogramas del cursor
      for (let i = 0; i < trail.length; i++) {
        const s = trail[i];
        const age = trailT - s.t;
        if (age <= 0 || age > 0.18) continue;
        const dx = Math.round((s.sx - pointer.sx) / fit);
        const dy = Math.round((s.sy - pointer.sy) / fit);
        if (dx === 0 && dy === 0) continue;
        const px = 8 + dx;
        const py = 8 + dy;
        if (px < 0 || px > 16 || py < 0 || py > 16) continue;
        const k = 1 - age / 0.18;
        mctx.fillStyle = k > 0.55 ? 'rgba(255,210,122,0.68)' : 'rgba(148,116,70,0.46)';
        mctx.fillRect(px, py, 1, 1);
      }
      // mota: núcleo cálido de 3×3 y una chispa que titila
      const tw = 0.5 + 0.5 * Math.sin(trailT * 5.2);
      mctx.fillStyle = '#fff6d8';
      mctx.fillRect(8, 8, 1, 1);
      mctx.fillStyle = '#ffd27a';
      mctx.fillRect(7, 8, 1, 1);
      mctx.fillRect(9, 8, 1, 1);
      mctx.fillRect(8, 7, 1, 1);
      mctx.fillRect(8, 9, 1, 1);
      if (tw > 0.55) {
        mctx.fillStyle = '#e8a04a';
        mctx.fillRect(7, 7, 1, 1);
        mctx.fillRect(7, 9, 1, 1);
      }
    }

    function pushTrail(dt) {
      trailT += dt;
      for (let i = trail.length - 1; i >= 0; i--) {
        if (trailT - trail[i].t > 0.25) trail.splice(i, 1);
      }
      if (!pointer.inside) return;
      const last = trail[trail.length - 1];
      if (!last || last.sx !== pointer.sx || last.sy !== pointer.sy) {
        trail.push({ sx: pointer.sx, sy: pointer.sy, t: trailT });
        if (trail.length > 6) trail.shift();
      }
    }

    function layout() {
      const vw = Math.max(1, window.innerWidth || W);
      const vh = Math.max(1, window.innerHeight || H);
      const portrait = vw < vh && vw <= 760;
      // En vertical el bosque llena la pantalla. El recorte mira al claro y al
      // arroyo; en los demás formatos conservamos el encaje completo aprobado.
      fit = portrait ? Math.max(vw / W, vh / H) : Math.min(vw / W, vh / H);
      artW = W * fit;
      artH = H * fit;
      artL = portrait
        ? clamp(Math.round(vw / 2 - PORTRAIT_FOCUS_X * fit), vw - artW, 0)
        : Math.round((vw - artW) / 2);
      artT = Math.round((vh - artH) / 2);
      screenCv.style.width = artW + 'px';
      screenCv.style.height = artH + 'px';
      screenCv.style.left = artL + 'px';
      screenCv.style.top = artT + 'px';
      for (const img of [fondoImg, fondoNocheImg]) {
        if (!img) continue;
        img.style.width = artW + 'px';
        img.style.height = artH + 'px';
        img.style.left = artL + 'px';
        img.style.top = artT + 'px';
      }
      dpr = Math.min(3, window.devicePixelRatio || 1);
      const k = clamp(fit * dpr, 1, 6);
      const fondoScale = modoLigero ? 1 : 2;
      const bw = fondoListo ? W * fondoScale : Math.max(W, Math.round(W * k));
      const bh = fondoListo ? H * fondoScale : Math.max(H, Math.round(H * k));
      if (screenCv.width !== bw || screenCv.height !== bh) {
        screenCv.width = bw;
        screenCv.height = bh;
      }
      sctx.imageSmoothingEnabled = false;
      escalaFina = escalaFinaActiva(fit, portrait);
      // Cuando la foto HD está detrás, el canvas superior solo lleva arte
      // pixel-art vivo (flores, setas, fauna, gatito): siempre nítido sin blur.
      screenCv.style.imageRendering = !fondoListo && escalaFina ? 'auto' : 'pixelated';

      // La isla responde al viewport visible, no al centro del lienzo recortado.
      // Su límite de ancho deja 12 px de aire por lado incluso en un teléfono.
      islaScale = Math.max(0.85, Math.min(fit * 0.72, (vw - 24) / ISLA_EXPANDED_W));
      if (islaApi) islaApi.setScale(islaScale);
      const cw = 200;
      const ch = 52;
      islaRoot.style.width = cw * islaScale + 'px';
      islaRoot.style.height = ch * islaScale + 'px';
      islaRoot.style.left = vw / 2 - (cw / 2) * islaScale + 'px';
      const islaTop = Math.max(0, artT) + (portrait ? 8 : 0);
      islaRoot.style.top = 'max(' + islaTop + 'px, env(safe-area-inset-top, 0px))';

      // La brújula vive en coordenadas del bosque: recibe el rectángulo que
      // realmente se ve para no quedar fuera del recorte vertical.
      if (R.brujula.layout) {
        const vx = clamp(-artL / fit, 0, W);
        const vy = clamp(-artT / fit, 0, H);
        const vr = clamp((vw - artL) / fit, 0, W);
        const vb = clamp((vh - artT) / fit, 0, H);
        R.brujula.layout({ x: vx, y: vy, w: Math.max(0, vr - vx), h: Math.max(0, vb - vy) }, portrait);
      }

      motaScale = Math.max(0.6, fit);
      if (motaCv) {
        motaCv.style.width = 17 * motaScale + 'px';
        motaCv.style.height = 17 * motaScale + 'px';
        motaCv.style.transform =
          'translate(' + (pointer.sx - 8.5 * motaScale) + 'px,' + (pointer.sy - 8.5 * motaScale) + 'px)';
      }
    }

    function updatePointer(e) {
      const sx = e.clientX;
      const sy = e.clientY;
      pointer.sx = sx;
      pointer.sy = sy;
      pointer.type = e.pointerType || 'mouse';
      pointer.x = (sx - artL) / fit;
      pointer.y = (sy - artT) / fit;
      const inside = pointer.x >= 0 && pointer.x <= W && pointer.y >= 0 && pointer.y <= H;
      pointer.inside = inside;
      if (motaCv) {
        motaCv.style.transform =
          'translate(' + (sx - 8.5 * motaScale) + 'px,' + (sy - 8.5 * motaScale) + 'px)';
      }
      if (inside) {
        R.vida.pointerMove(pointer.x, pointer.y);
        if (R.gato && typeof R.gato.pointerMove === 'function') R.gato.pointerMove(pointer.x, pointer.y);
      } else {
        R.vida.pointerLeave();
        if (R.gato && typeof R.gato.pointerMove === 'function') R.gato.pointerMove(-999, -999);
      }
    }

    function leavePointer() {
      pointer.inside = false;
      pointer.sx = -999;
      pointer.sy = -999;
      R.vida.pointerLeave();
    }

    /* ---------- pantalla completa y ambiente al primer gesto ---------- */
    let gestureDone = false;
    function firstGesture() {
      if (gestureDone) return;
      gestureDone = true;
      // T-15: el ambiente sonoro arranca con el primer gesto (autoplay)
      if (R.ambiente) R.ambiente.start();
      if (!cfg.fs) return;
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) return;
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) {
          const pr = req.call(el);
          if (pr && pr.catch) pr.catch(() => {});
        }
      } catch (e) {
        /* sin pantalla completa: seguimos en la ventana */
      }
    }

    /* ---------- postal descargable del instante ---------- */
    function capturarPostal(download) {
      if (!R.postal || typeof R.postal.capture !== 'function') return null;
      const snapVista = Object.assign({}, lastSnap, { night: nocheVista, hour: horaVista });
      return R.postal.capture({
        root: document.getElementById('regalo'),
        reduced: cfg.reduced,
        download: download !== false,
        fondoListo,
        fondoImg,
        fondoNocheListo,
        fondoNocheImg,
        nocheVista,
        luzVista,
        bgCanvas,
        virt: lastVirt,
        snapVista,
        built,
        mundoVivo,
        t,
        react: islaApi ? islaApi.react() : 0,
      });
    }

    /* ---------- brújula: fijar hora, época, clima o postal ---------- */
    function pick(item) {
      if (!item) return;
      if (item.kind === 'hour') mundo.setHour(item.value);
      else if (item.kind === 'epoch') mundo.setEpoch(item.value);
      else if (item.kind === 'weather') mundo.setWeather(item.value);
      else if (item.kind === 'action' && item.key === 'postal') capturarPostal(true);
    }

    function toggleFullscreen() {
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) {
            const pr = exit.call(document);
            if (pr && pr.catch) pr.catch(() => {});
          }
          return;
        }
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) {
          const pr = req.call(el);
          if (pr && pr.catch) pr.catch(() => {});
        }
      } catch (e) {
        /* sin pantalla completa */
      }
    }

    function onPointerDown(e) {
      firstGesture();
      updatePointer(e);
      if (e.target && e.target.closest && e.target.closest('#isla')) return;
      if (e.target && e.target.closest && e.target.closest('.mundo-nota')) return;
      if (e.target && e.target.closest && e.target.closest('#cielo-apartado')) return;
      if (e.target && e.target.closest && e.target.closest('.bosque-chat')) return;
      if (e.target && e.target.closest && e.target.closest('.bosque-enviar')) return;
      if (!pointer.inside) return;
      // Gatito pixel-art interactivo: acariciarlo lo hace ronronear con corazones
      if (R.gato && typeof R.gato.pointerDown === 'function' && R.gato.pointerDown(pointer.x, pointer.y)) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      // T-21: el cielo y las constelaciones abren su apartado solo de noche.
      if (portalApi && nocheVista > 0.22 && pointer.x > 245 && pointer.x < 313 && pointer.y >= 1 && pointer.y < 104) {
        portalApi.openCielo();
        if (e.cancelable) e.preventDefault();
        return;
      }
      // T-20: piedra, cofre, picnic, barquito y botella abren su nota y consumen el gesto
      if (mundoVivo && mundoVivo.pointerDown(pointer.x, pointer.y, pointer.type)) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const r = R.brujula.pointerDown(pointer.x, pointer.y, pointer.type);
      if (r && r.consumed) {
        if (r.item) pick(r.item);
        if (e.cancelable) e.preventDefault();
        return;
      }
      R.vida.pointerDown(pointer.x, pointer.y);
    }

    function onPointerUp(e) {
      if (e.pointerType === 'touch') leavePointer();
    }

    function onKeyDown(e) {
      if (!e || e.metaKey || e.ctrlKey || e.altKey) return;
      const modalOpen =
        (portalApi && portalApi.state().cielo) ||
        (mundoVivo && mundoVivo.state().nota);
      if (modalOpen) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      const interactive = tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'A';
      if (e.key === ' ' && !interactive && islaApi && typeof islaApi.toggle === 'function') {
        firstGesture();
        islaApi.toggle();
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (interactive) return;
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'p' || e.key === 'P') {
        capturarPostal(true);
      } else if (e.key === 'm' || e.key === 'M') {
        if (R.ambiente && typeof R.ambiente.setMuted === 'function') {
          R.ambiente.setMuted(!R.ambiente.isMuted());
        }
      } else if (e.key === '1') {
        mundo.setHour(6.5);
      } else if (e.key === '2') {
        mundo.setHour(14.5);
      } else if (e.key === '3') {
        mundo.setHour(18.5);
      } else if (e.key === '4') {
        mundo.setHour(22.5);
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        last = 0;
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        if (R.ambiente && typeof R.ambiente.pause === 'function') R.ambiente.pause();
      } else {
        last = 0;
        if (running && !raf) raf = requestAnimationFrame(loop);
        if (R.ambiente && typeof R.ambiente.resume === 'function') R.ambiente.resume();
      }
    }

    window.addEventListener('pointermove', updatePointer, { passive: true });
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', leavePointer);
    document.documentElement.addEventListener('pointerleave', leavePointer);
    window.addEventListener('blur', leavePointer);
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', layout);
    window.addEventListener('keydown', onKeyDown);
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    /* ---------- estado de fondo y transiciones dither ---------- */
    const snap0 = mundo.snapshot();
    let active = R.paletas.getState(snap0.hour, snap0.epoch, snap0.weather);
    let targetKey = active.key;
    let trans = null; // { from, to, t, dur, kind }
    // T-20: luz nocturna que se ve en pantalla. En el paso natural sigue a la
    // curva continua del reloj (crepúsculo/amanecer); si la hora salta desde
    // la brújula o la API se interpola durante el fundido para que la noche
    // caiga suavemente y nunca de golpe.
    let nocheVista = clamp01(snap0.night || 0);
    let horaPrev = snap0.hour;
    let horaVista = snap0.hour;
    // T-20: pesos de luz natural visibles (amanecer/atardecer/crepúsculo/noche)
    let luzVista =
      R.luz && typeof R.luz.pesos === 'function'
        ? R.luz.pesos(horaVista, nocheVista)
        : { amanecer: 0, atardecer: 0, crepusculo: 0, noche: nocheVista };
    let saltoNoche = null; // { from, t, dur }
    let saltoHora = null; // { from, delta, to, t, dur }
    let saltoPendiente = false;
    let horaSaltoDesde = null;
    let horaSaltoDelta = 0;
    const mod24 = (h) => ((h % 24) + 24) % 24;
    const difHora = (a, b) => {
      let d = a - b;
      if (d > 12) d -= 24;
      else if (d < -12) d += 24;
      return d;
    };
    R.paletas.composite(bctx, active, null, 1);

    function snapshotState(virt) {
      const img = bctx.getImageData(0, 0, W, H);
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      cv.getContext('2d').putImageData(img, 0, 0);
      return {
        canvas: cv,
        pixels: new Uint32Array(img.data.buffer),
        cool: virt.cool,
        neutral: virt.neutral,
        warm: virt.warm,
        sky: virt.sky,
        params: virt.params || null,
        map: virt.map,
        key: (virt.key || 'estado') + '>fundido',
        hour: virt.hour,
        epoch: virt.epoch,
        weather: virt.weather,
      };
    }

    /* T-15: disolución de luz con suavizado (arranque y llegada suaves) */
    function easeTrans(p) {
      const c = clamp01(p);
      return c * c * (3 - 2 * c);
    }

    /* T-20: noche del reloj con la misma curva continua que mundo/paletas
       (crepúsculo 18.5→20.5, amanecer 4.5→6.5). */
    function nocheDelReloj(hour) {
      if (R.paletas && typeof R.paletas.nightAt === 'function') return clamp01(R.paletas.nightAt(hour));
      const h = ((hour % 24) + 24) % 24;
      const sm = (v) => v * v * (3 - 2 * v);
      if (h >= 20.5 || h < 4.5) return 1;
      if (h >= 18.5) return sm(clamp01((h - 18.5) / 2));
      if (h >= 4.5) return 1 - sm(clamp01((h - 4.5) / 2));
      return 0;
    }

    function retarget(to, snap) {
      const prev = trans ? trans.to : active;
      // si solo cambió la hora (redondeo a media hora) durante un fundido en
      // curso, se actualiza el destino sin reiniciar la disolución ni acortarla
      if (trans && prev.epoch === snap.epoch && prev.weather === snap.weather) {
        trans.to = to;
        return;
      }
      let kind = 'hour';
      let dur = 6;
      if (prev.epoch !== snap.epoch) {
        kind = 'epoch';
        dur = 10;
      } else if (prev.weather !== snap.weather) {
        kind = 'weather';
        dur = 8;
      }
      let from;
      if (trans) {
        // si el objetivo cambia a mitad, partimos de lo que ya se ve
        const p = easeTrans(trans.t / trans.dur);
        from = snapshotState(R.paletas.blendStates(trans.from, trans.to, p));
      } else {
        from = active;
      }
      trans = { from, to, t: 0, dur, kind };
    }

    /* ---------- bucle a 24 fps ---------- */
    let running = false;
    let raf = 0;
    let last = 0;
    let t = cfg.still ? 4.2 : 0;
    let revealed = false;
    let astroHover = false;
    let lastSnap = snap0;
    let lastVirt = active;
    let portalApi = null;
    const perf = { frames: 0, drawMs: 0, lastDrawMs: 0 };
    // Optimización adaptativa para equipos modestos: reduce resolución del
    // lienzo de efectos (sigue siendo pixel-art nítido 1×) y suaviza FPS si el
    // tiempo de dibujo sostenido supera el presupuesto.
    const hwCores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 8;
    const hwMem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
    let modoLigero = hwCores <= 4 || hwMem <= 4;
    let smoothDrawMs = 4;
    let lastNocheOpacity = -1;
    // Objetos reutilizables para evitar asignaciones/GC en cada fotograma
    const snapVista = Object.assign({}, snap0, { night: nocheVista, hour: horaVista });
    const musicInfo = { playing: false, level: 0, react: 0 };
    const ptrObj = { x: 0, y: 0 };
    const renderOpts = {
      bg: null,
      map: null,
      motes: 0.4,
      moteLight: true,
      fireflies: 0,
      react: 0,
      beamAmt: 0,
      dappleAmt: 0,
      ptr: null,
    };
    const luzOpts = { w: W, h: H };

    function startLoop() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    }

    function reveal() {
      if (!velo) return;
      if (!cfg.fade) {
        velo.style.display = 'none';
        return;
      }
      if (cfg.reduced) velo.style.transitionDuration = '0.45s';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          velo.classList.add('fuera');
        });
      });
      let done = false;
      const hide = () => {
        if (done) return;
        done = true;
        velo.style.display = 'none';
      };
      velo.addEventListener('transitionend', hide, { once: true });
      setTimeout(hide, cfg.reduced ? 900 : 2200);
    }

    function loop(now) {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      const baseFrameMs = modoLigero && smoothDrawMs > 24 ? 1000 / 18 : FRAME_MS;
      const transMs = modoLigero ? 1000 / 30 : TRANSITION_FRAME_MS;
      const frameMs = trans || saltoNoche || saltoHora || saltoPendiente ? transMs : baseFrameMs;
      if (last && now - last < frameMs - 1.5) return;
      const raw = last ? (now - last) / 1000 : 1 / FPS;
      last = now;
      const dtReal = Math.min(0.1, Math.max(0.001, raw));
      const dt = cfg.still ? 0 : dtReal;
      if (!cfg.still) t += dt;
      else t = 4.2;

      // sostener el cursor sobre el sol o la luna acelera la hora
      const s0 = mundo.snapshot();
      if (!cfg.still && !cfg.pinned && pointer.inside) {
        const ap = s0.astro;
        const d = Math.hypot(pointer.x - ap.x, pointer.y - ap.y);
        astroHover = astroHover ? d <= 22 : d <= 11;
      } else {
        astroHover = false;
      }
      mundo.setHover(astroHover && !cfg.still && !cfg.pinned);
      mundo.update(dt);
      const snap = mundo.snapshot();
      lastSnap = snap;

      // T-20: un salto de hora (brújula/API) no enciende la noche de golpe. Se
      // detecta el salto y se interpola durante el fundido; el paso natural
      // del reloj avanza de a poco y no dispara salto.
      if (!cfg.still) {
        const d = difHora(snap.hour, horaPrev);
        if (Math.abs(d) > 0.2) {
          saltoPendiente = true;
          horaSaltoDesde = horaVista;
          horaSaltoDelta = difHora(snap.hour, horaVista);
        }
      }
      horaPrev = snap.hour;

      // objetivo (hora redondeada × época × clima) y disolución si cambia
      const to = R.paletas.getState(snap.hour, snap.epoch, snap.weather);
      if (to.key !== targetKey) {
        retarget(to, snap);
        targetKey = to.key;
      }
      let virt;
      if (trans) {
        trans.t += dt;
        if (trans.t >= trans.dur) {
          active = trans.to;
          trans = null;
          virt = active;
          if (!fondoListo) R.paletas.composite(bctx, active, null, 1);
        } else {
          const p = easeTrans(trans.t / trans.dur);
          virt = R.paletas.blendStates(trans.from, trans.to, p);
          if (!fondoListo) R.paletas.composite(bctx, trans.from, trans.to, p);
        }
      } else {
        virt = active;
        if (!fondoListo) R.paletas.composite(bctx, active, null, 1);
      }
      lastVirt = virt;

      // T-20: crepúsculo continuo. El peso nocturno visible sigue a la curva
      // del reloj en el paso natural del tiempo (sin escalones de media hora);
      // si hubo un salto de hora se interpola desde lo que se veía hasta la
      // noche actual con el mismo doble suavizado del fundido de paleta, que
      // arranca y termina con velocidad nula (sin pausa ni tirón final).
      const durTrans = trans ? trans.dur : 6;
      if (saltoPendiente) {
        saltoNoche = { from: nocheVista, t: 0, dur: durTrans };
        if (horaSaltoDesde != null) {
          saltoHora = { from: horaSaltoDesde, delta: horaSaltoDelta, to: snap.hour, t: 0, dur: durTrans };
          horaSaltoDesde = null;
        }
        saltoPendiente = false;
      }
      const nocheReloj = nocheDelReloj(snap.hour);
      let objetivoNoche = nocheReloj;
      if (saltoNoche) {
        if (!cfg.still) saltoNoche.t += dt;
        const p = clamp01(saltoNoche.t / saltoNoche.dur);
        const q = easeTrans(easeTrans(p));
        objetivoNoche = saltoNoche.from + (nocheReloj - saltoNoche.from) * q;
        if (p >= 1) {
          objetivoNoche = nocheReloj;
          saltoNoche = null;
        }
      }
      // sin retardo extra: la curva ya llega a 0/1 con velocidad nula
      nocheVista = objetivoNoche;
      if (cfg.still) {
        horaVista = snap.hour;
        saltoHora = null;
      } else if (saltoHora) {
        // la hora visible acompaña el mismo fundido (calidez, fauna del
        // atardecer); en el paso natural es la hora continua del reloj.
        saltoHora.t += dt;
        const ph = clamp01(saltoHora.t / saltoHora.dur);
        const qh = easeTrans(easeTrans(ph));
        const deriva = difHora(snap.hour, saltoHora.to);
        horaVista = mod24(saltoHora.from + saltoHora.delta * qh + deriva);
        if (ph >= 1) {
          saltoHora = null;
          horaVista = snap.hour;
        }
      } else {
        horaVista = snap.hour;
      }
      // todo lo que se dibuja lee la noche y la hora visibles (fundidas); el
      // reloj, la brújula y el snapshot expuesto siguen con el estado real.
      Object.assign(snapVista, snap);
      snapVista.night = nocheVista;
      snapVista.hour = horaVista;
      const nocheFoto = fondoNocheListo ? nocheVista : 0;
      if (fondoNocheImg && Math.abs(nocheFoto - lastNocheOpacity) > 0.001) {
        lastNocheOpacity = nocheFoto;
        fondoNocheImg.style.opacity = String(nocheFoto);
      }
      // T-20: la luz natural sigue la hora y la noche visibles (también
      // durante un salto de la brújula), de modo que el día se vuelve
      // amanecer/atardecer/crepúsculo de forma continua.
      luzVista =
        R.luz && typeof R.luz.pesos === 'function'
          ? R.luz.pesos(horaVista, nocheVista)
          : { amanecer: 0, atardecer: 0, crepusculo: 0, noche: nocheVista };

      // brújula, isla y vida
      R.brujula.update(dtReal, t, snap, pointer.inside ? pointer.x : -999, pointer.inside ? pointer.y : -999, pointer.inside);
      if (islaApi) islaApi.tick(dtReal, snapVista, t);
      const lvl = islaApi ? islaApi.level() : 0;
      const reactVal = islaApi && typeof islaApi.react === 'function' ? islaApi.react() : 0;
      R.vida.update(dt, t, snapVista, lvl);
      if (R.gato && typeof R.gato.update === 'function') R.gato.update(dt, t, snapVista);
      // T-15: paisaje sonoro sintetizado (viento, agua, lluvia, pájaros, grillos)
      if (R.ambiente) R.ambiente.update(dtReal, snapVista);
      // T-20: si la foto nocturna cargó, ella trae el cielo estrellado y las
      // constelaciones; el dibujo procedural queda sólo como respaldo (si no
      // cargó) y sigue la noche visible.
      const fotoNochePeso = fondoNocheListo ? 1 : 0;
      if (islaApi) {
        musicInfo.playing = !!(islaApi.status && islaApi.status().playing);
        musicInfo.level = lvl;
        musicInfo.react = reactVal;
      }
      if (mundoVivo) mundoVivo.update(dtReal, t, snapVista, pointer, cfg, fotoNochePeso, islaApi ? musicInfo : null);

      // fotograma lógico 384×216
      const t0 = performance.now();
      fctx.globalAlpha = 1;
      fctx.globalCompositeOperation = 'source-over';
      if (fondoListo) {
        fctx.clearRect(0, 0, W, H);
      } else {
        fctx.drawImage(bgCanvas, 0, 0);
        R.paletas.drawSky(fctx, virt, snapVista, t);
      }
      renderOpts.map = virt.map;
      renderOpts.fireflies = clamp01(snapVista.night * 0.5);
      renderOpts.react = reactVal;
      renderOpts.beamAmt = clamp01(0.9 - snapVista.night * 0.76) * (1 - 0.34 * snapVista.rain) * (1 - 0.24 * snapVista.fog);
      renderOpts.dappleAmt = clamp01(1 - snapVista.night) * (1 - 0.55 * snapVista.rain) * (1 - 0.4 * snapVista.fog);
      if (pointer.inside) {
        ptrObj.x = pointer.x;
        ptrObj.y = pointer.y;
        renderOpts.ptr = ptrObj;
      } else {
        renderOpts.ptr = null;
      }
      built.render(fctx, t, cfg.still, renderOpts);
      R.vida.draw(fctx, t, snapVista, virt);
      R.brujula.draw(fctx, snap);

      // pantalla
      sctx.globalAlpha = 1;
      if (fondoListo) {
        // Las fotos HD quedan en capas DOM y el compositor las mezcla por
        // opacidad. Este canvas solo pinta luces y arte vivo.
        sctx.clearRect(0, 0, screenCv.width, screenCv.height);
        sctx.globalCompositeOperation = 'source-over';
        sctx.imageSmoothingEnabled = !modoLigero;
        if (!modoLigero) sctx.imageSmoothingQuality = 'high';
        if (R.luz && typeof R.luz.aplicar === 'function') {
          luzOpts.w = screenCv.width;
          luzOpts.h = screenCv.height;
          R.luz.aplicar(sctx, luzVista, luzOpts);
        }
        if (mundoVivo) mundoVivo.drawBase(sctx, t, snapVista, pointer, screenCv.width, screenCv.height);
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(frame, 0, 0, screenCv.width, screenCv.height);
        if (R.gato && typeof R.gato.draw === 'function') {
          R.gato.draw(sctx, t, snapVista, screenCv.width / W, screenCv.height / H);
        }
        if (mundoVivo) mundoVivo.drawAire(sctx, t, snapVista, pointer, screenCv.width, screenCv.height);
      } else if (escalaFina && !modoLigero) {
        // T-18: una sola pasada Scale2x (384×216 → 768×432), ampliación nítida
        // ×2 (768×432 → 1536×864) y remate bilineal 1.25× al lienzo real;
        // mantiene el detalle de T-16 con el coste por frame de T-17.
        prepararEscalaFina();
        const src = fctx.getImageData(0, 0, W, H);
        escala2x(new Uint32Array(src.data.buffer), W, H, finaPix);
        finaCtx.putImageData(finaImg, 0, 0);
        finaUpCtx.imageSmoothingEnabled = false;
        finaUpCtx.drawImage(finaCv, 0, 0, W * 4, H * 4);
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(finaUpCv, 0, 0, screenCv.width, screenCv.height);
        if (R.gato && typeof R.gato.draw === 'function') {
          sctx.imageSmoothingEnabled = false;
          R.gato.draw(sctx, t, snapVista, screenCv.width / W, screenCv.height / H);
        }
      } else {
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(frame, 0, 0, screenCv.width, screenCv.height);
        if (R.gato && typeof R.gato.draw === 'function') {
          R.gato.draw(sctx, t, snapVista, screenCv.width / W, screenCv.height / H);
        }
      }
      perf.lastDrawMs = performance.now() - t0;
      perf.frames++;
      perf.drawMs += perf.lastDrawMs;
      smoothDrawMs += (perf.lastDrawMs - smoothDrawMs) * 0.12;
      if (!modoLigero && perf.frames > 30 && smoothDrawMs > 18) {
        modoLigero = true;
        layout();
      }

      // estela y mota de luz
      pushTrail(dtReal);
      drawMota();

      if (!revealed) {
        revealed = true;
        reveal();
      }
    }

    /* ---------- arranque ---------- */
    if (R.mensajes && typeof R.mensajes.init === 'function') {
      try {
        R.mensajes.init({ root: document.getElementById('regalo'), still: cfg.still });
      } catch (e) {
        /* opcional */
      }
    }
    layout();
    if (!cfg.fade && velo) velo.style.display = 'none';
    startLoop();

    function pickArg(a, b) {
      if (typeof a === 'string') return pick({ kind: a, value: b });
      return pick(a);
    }

    R.app = {
      cfg,
      built,
      mundo,
      paletas: R.paletas,
      vida: R.vida,
      brujula: R.brujula,
      mundoVivo: mundoVivo,
      isla: islaApi,
      portal: null,
      postal: capturarPostal,
      pick: pickArg,
      layout,
      start: startLoop,
      get t() {
        return t;
      },
      get snap() {
        return lastSnap;
      },
      get state() {
        const s = lastSnap;
        return {
          hour: s.hour,
          dayPart: s.dayPart,
          epoch: s.epoch,
          weather: s.weather,
          bias: s.bias,
          temperature: s.temperature,
          night: s.night,
          nightVista: nocheVista,
          hourVista: horaVista,
          luz: luzVista,
          rain: s.rain,
          fog: s.fog,
          wind: s.wind,
          swell: s.swell,
          speed: s.speed,
          pinned: s.pinned,
          hover: s.hover,
          elapsedEpoch: s.epochT,
          transitioning: !!trans,
          transP: trans ? trans.t / trans.dur : 0,
          transDur: trans ? trans.dur : 0,
          transKind: trans ? trans.kind : null,
          targetKey,
          activeKey: active.key,
          t,
        };
      },
      info() {
        return {
          fit,
          artL,
          artT,
          artW,
          artH,
          islaScale,
          dpr,
          escala: escalaFina ? 'fina' : 'nitida',
          screenW: screenCv.width,
          screenH: screenCv.height,
          claro: mundoVivo ? mundoVivo.state() : null,
          isla: islaApi ? islaApi.status() : null,
        };
      },
      perf() {
        return {
          frames: perf.frames,
          avgDrawMs: perf.frames ? perf.drawMs / perf.frames : 0,
          lastDrawMs: perf.lastDrawMs,
        };
      },
      resetPerf() {
        perf.frames = 0;
        perf.drawMs = 0;
        perf.lastDrawMs = 0;
      },
      stop() {
        running = false;
        cancelAnimationFrame(raf);
        if (typeof window.removeEventListener === 'function') {
          window.removeEventListener('pointermove', updatePointer);
          window.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('pointercancel', leavePointer);
          window.removeEventListener('blur', leavePointer);
          window.removeEventListener('resize', layout);
          window.removeEventListener('orientationchange', layout);
          window.removeEventListener('keydown', onKeyDown);
        }
        if (document.documentElement && typeof document.documentElement.removeEventListener === 'function') {
          document.documentElement.removeEventListener('pointerleave', leavePointer);
        }
        if (typeof document.removeEventListener === 'function') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        if (R.ambiente && typeof R.ambiente.stop === 'function') R.ambiente.stop();
        if (islaApi) islaApi.destroy();
        if (portalApi) portalApi.destroy();
      },
    };
    if (R.portal && typeof R.portal.init === 'function') {
      portalApi = R.portal.init({
        root: document.getElementById('regalo'),
        reduced: cfg.reduced,
      });
      R.app.portal = portalApi;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
