/* Un bosque que florece contigo · isla de música.
   Cápsula de píxeles arriba al centro: en reposo no muestra ni una palabra;
   al pasar el cursor o tocarla se abre con el título en Departure Mono, surco
   de progreso, controles y volumen. Sin autoplay; fundido de entrada de 3 s;
   recuerda volumen y posición; analizador opcional con degradación limpia. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const STORE_KEY = 'regalo.isla.v1';
  const DEFAULT_VOLUME = 0.55;
  const FADE_IN = 3.0;
  const FADE_OUT = 0.3;
  const IDLE_COLLAPSE = 3.6;
  const LEAVE_COLLAPSE = 0.9;
  /* Gracia tras abrirse la cápsula: un clic que venía dirigido a la píldora
     en reposo no debe caer en el surco recién colocado. */
  const TAP_GRACE = 550;

  /* Lista preparada para más pistas: basta añadir el archivo y una entrada. */
  const TRACKS = [
    {
      id: 'so-fine',
      title: 'So Fine',
      artist: 'Mint Condition',
      label: 'So Fine · Mint Condition',
      src: '../audio/so-fine.mp3',
      available: true,
    },
  ];

  /* Lienzo lógico de la isla y geometría (px lógicos). */
  const CW = 200;
  const CH = 52;
  const REST = { x: 64, y: 16, w: 72, h: 20 };
  const EXP = { x: 8, y: 6, w: 184, h: 40 };

  /* Cajas de control en coordenadas lógicas del lienzo. */
  const BOX = {
    rest: {
      play: { x: 72, y: 16, w: 20, h: 20 },
    },
    exp: {
      play: { x: 15, y: 25, w: 20, h: 16 },
      prev: { x: 35, y: 25, w: 10, h: 16 },
      next: { x: 46, y: 25, w: 10, h: 16 },
      seek: { x: 61, y: 23, w: 86, h: 20 },
      vol: { x: 150, y: 23, w: 40, h: 20 },
    },
  };

  /* ---------- paletas de la isla (día / atardecer / noche) ---------- */
  const PAL_DAY = {
    bark: '#4a3420', barkLit: '#90683a', barkHi: '#6b4a2a', panel: '#201811', panelHi: '#2c2117',
    cream: '#f7ecd2', dim: '#a8987d', accent: '#ffcf73', accentDim: '#7a5f36',
    moss: '#5f8238', mossHi: '#a4c85c', groove: '#120e0a', shadow: '#05070a',
    vinyl: '#171c27', vinylLo: '#0c1018', vinylHi: '#42536b', label: '#e8b45a', labelLo: '#a87834',
  };
  const PAL_DUSK = {
    bark: '#3f2a1c', barkLit: '#a06434', barkHi: '#704524', panel: '#1d1410', panelHi: '#2a1c14',
    cream: '#ffe9c8', dim: '#c09a7c', accent: '#ffb865', accentDim: '#7c5432',
    moss: '#667f38', mossHi: '#b0c866', groove: '#140d09', shadow: '#060509',
    vinyl: '#191620', vinylLo: '#0d0b12', vinylHi: '#503d4e', label: '#f0b45a', labelLo: '#a87834',
  };
  const PAL_NIGHT = {
    bark: '#222c40', barkLit: '#4e6488', barkHi: '#33445f', panel: '#0d1320', panelHi: '#151e30',
    cream: '#e6eefc', dim: '#8a9ab6', accent: '#ffd98a', accentDim: '#565040',
    moss: '#4c7a70', mossHi: '#84bca8', groove: '#080b12', shadow: '#03050a',
    vinyl: '#10141f', vinylLo: '#080b12', vinylHi: '#36445e', label: '#e8c070', labelLo: '#9a7c40',
  };

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function hexRgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  let instance = null;

  function init(opts) {
    const o = opts || {};
    const root = o.root;
    const scale0 = o.scale || 3;

    /* ---------- estado ---------- */
    let scale = scale0;
    let expanded = false;
    let expandedAt = 0;
    let suppress = false;
    let swallowClick = false;
    let idle = 0;
    let focusCtl = null;
    let hoverCtl = null;
    let palKey = '';
    let pal = PAL_DAY;

    let trackIdx = 0;
    let playing = false;
    let fade = 0;
    let fadeTarget = 0;
    let fadeDur = FADE_IN;
    let pauseAfterFade = false;
    let broken = false;
    const track = TRACKS[trackIdx];
    const availCount = TRACKS.filter((t) => t.available).length;

    let volume = DEFAULT_VOLUME;
    let savedTime = 0;
    let lastSaved = 0;
    let lastSaveT = 0;
    let duration = 0;
    let curTime = 0;
    let seeking = false;
    let seekPreview = -1;
    let dragging = false;
    let spin = 0;
    let level = 0;
    let react = 0;
    const bands = [0, 0, 0, 0];
    let textCache = new Map();
    let fontsCleared = false;

    let audio = null;
    let actx = null;
    let analyser = null;
    let freqData = null;
    let analyserTried = false;

    function loadPrefs() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return;
        const p = JSON.parse(raw);
        if (typeof p.volume === 'number' && isFinite(p.volume)) volume = clamp01(p.volume);
        if (typeof p.time === 'number' && isFinite(p.time) && p.time > 0) savedTime = p.time;
      } catch (e) {
        /* sin almacenamiento: valores por defecto */
      }
    }
    function savePrefs(force) {
      const now = performance.now();
      if (!force && now - lastSaved < 1500) return;
      lastSaved = now;
      try {
        const t = audio && isFinite(audio.currentTime) ? audio.currentTime : savedTime;
        localStorage.setItem(STORE_KEY, JSON.stringify({ volume: Math.round(volume * 100) / 100, time: Math.round(t * 10) / 10, trackId: track.id }));
      } catch (e) {
        /* nada */
      }
    }

    /* ---------- DOM ---------- */
    const canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    canvas.className = 'isla__lienzo';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const hit = document.createElement('div');
    hit.className = 'isla__hit';
    hit.setAttribute('role', 'group');
    hit.setAttribute('aria-label', 'Isla de música');

    function mkBtn(ctl, label) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'isla__btn';
      b.dataset.ctl = ctl;
      b.setAttribute('aria-label', label);
      b.addEventListener('focus', () => {
        focusCtl = ctl;
        bump();
        if (!expanded) expand();
      });
      b.addEventListener('blur', () => {
        if (focusCtl === ctl) focusCtl = null;
      });
      b.addEventListener('pointerenter', () => {
        hoverCtl = ctl;
        bump();
      });
      b.addEventListener('pointerleave', () => {
        if (hoverCtl === ctl) hoverCtl = null;
      });
      hit.appendChild(b);
      return b;
    }
    function mkRange(ctl, label, min, max, step) {
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.className = 'isla__range';
      inp.dataset.ctl = ctl;
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.setAttribute('aria-label', label);
      inp.addEventListener('focus', () => {
        focusCtl = ctl;
        bump();
      });
      inp.addEventListener('blur', () => {
        if (focusCtl === ctl) focusCtl = null;
      });
      inp.addEventListener('pointerenter', () => {
        hoverCtl = ctl;
        bump();
      });
      inp.addEventListener('pointerleave', () => {
        if (hoverCtl === ctl) hoverCtl = null;
      });
      hit.appendChild(inp);
      return inp;
    }

    const btnPlay = mkBtn('play', 'Reproducir «So Fine» de Mint Condition');
    const btnPrev = mkBtn('prev', 'Canción anterior');
    const btnNext = mkBtn('next', 'Canción siguiente');
    const rngSeek = mkRange('seek', 'Progreso de la canción', 0, 1000, 1);
    const rngVol = mkRange('vol', 'Volumen', 0, 1, 0.05);
    btnPrev.disabled = true;
    btnNext.disabled = true;
    rngSeek.value = '0';
    rngVol.value = String(volume);

    root.appendChild(canvas);
    root.appendChild(hit);

    /* ---------- audio ---------- */
    function ensureAudio() {
      if (audio) return;
      try {
        audio = new Audio();
        audio.preload = 'metadata';
        audio.src = track.src;
        audio.loop = availCount <= 1;
        audio.addEventListener('loadedmetadata', () => {
          duration = isFinite(audio.duration) ? audio.duration : 0;
          if (savedTime > 0.5 && duration > 1 && savedTime < duration - 0.8) {
            try {
              audio.currentTime = savedTime;
            } catch (e) {
              /* nada */
            }
            curTime = savedTime;
          }
        });
        audio.addEventListener('durationchange', () => {
          duration = isFinite(audio.duration) ? audio.duration : 0;
        });
        audio.addEventListener('timeupdate', () => {
          if (!seeking && audio) curTime = audio.currentTime;
        });
        audio.addEventListener('ended', () => {
          if (availCount > 1) {
            trackIdx = (trackIdx + 1) % TRACKS.length;
            audio.src = TRACKS[trackIdx].src;
            curTime = 0;
            audio.play().catch(() => {});
          }
        });
        audio.addEventListener('error', () => {
          broken = true;
          playing = false;
          fade = 0;
        });
      } catch (e) {
        broken = true;
      }
    }

    function ensureAnalyser() {
      if (analyserTried || broken) return;
      analyserTried = true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
        const srcNode = actx.createMediaElementSource(audio);
        analyser = actx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        srcNode.connect(analyser);
        analyser.connect(actx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      } catch (e) {
        analyser = null;
        freqData = null;
        /* si el nodo quedó a medias, mejor dejar el audio directo del elemento */
        try {
          if (actx && actx.close) actx.close();
        } catch (e2) {
          /* nada */
        }
        actx = null;
      }
    }

    function updatePlayLabel() {
      btnPlay.setAttribute('aria-label', playing ? 'Pausar «So Fine» de Mint Condition' : 'Reproducir «So Fine» de Mint Condition');
    }

    function doPlay() {
      ensureAudio();
      if (!audio || broken) return;
      playing = true;
      ensureAnalyser();
      if (actx && actx.state === 'suspended') {
        try {
          const pr = actx.resume();
          if (pr && pr.catch) pr.catch(() => {});
        } catch (e) {
          /* nada */
        }
      }
      try {
        audio.volume = clamp01(volume * fade);
        const pr = audio.play();
        if (pr && pr.catch) {
          pr.catch(() => {
            playing = false;
            fade = 0;
            fadeTarget = 0;
            updatePlayLabel();
          });
        }
      } catch (e) {
        playing = false;
        fade = 0;
        updatePlayLabel();
        return;
      }
      fadeTarget = 1;
      fadeDur = FADE_IN;
      pauseAfterFade = false;
      updatePlayLabel();
      bump();
    }
    function doPause() {
      if (!playing) return;
      playing = false;
      fadeTarget = 0;
      fadeDur = FADE_OUT;
      pauseAfterFade = true;
      updatePlayLabel();
      savePrefs(true);
      bump();
    }
    function toggle() {
      if (playing) doPause();
      else doPlay();
    }

    function setSeekFraction(f) {
      f = clamp01(f);
      if (!audio) {
        curTime = f * (duration || 0);
        seekPreview = curTime;
        return;
      }
      const d = isFinite(audio.duration) ? audio.duration : duration;
      if (d > 0) {
        try {
          audio.currentTime = f * d;
        } catch (e) {
          /* nada */
        }
        curTime = f * d;
        savedTime = curTime;
      }
    }

    btnPlay.addEventListener('click', (e) => {
      e.preventDefault();
      doPlayOrPause();
    });
    function doPlayOrPause() {
      toggle();
    }
    btnPrev.addEventListener('click', () => {});
    btnNext.addEventListener('click', () => {});

    rngSeek.addEventListener('pointerdown', () => {
      dragging = true;
      seeking = true;
    });
    rngSeek.addEventListener('input', () => {
      seeking = true;
      setSeekFraction(Number(rngSeek.value) / 1000);
    });
    rngSeek.addEventListener('change', () => {
      seeking = false;
      dragging = false;
      savePrefs(true);
    });
    rngSeek.addEventListener('pointerup', () => {
      seeking = false;
      dragging = false;
    });

    rngVol.addEventListener('input', () => {
      volume = clamp01(Number(rngVol.value));
      if (audio) audio.volume = clamp01(volume * (fade * fade * (3 - 2 * fade)));
      savePrefs(true);
      bump();
    });

    /* ---------- hover / expansión ---------- */
    function applyMode() {
      const rect = expanded ? EXP : REST;
      hit.classList.toggle('is-open', expanded);
      /* controles */
      btnPlay.hidden = false;
      btnPrev.hidden = !expanded;
      btnNext.hidden = !expanded;
      rngSeek.hidden = !expanded;
      rngVol.hidden = !expanded;
      btnPlay.tabIndex = 0;
      btnPrev.tabIndex = expanded ? 0 : -1;
      btnNext.tabIndex = expanded ? 0 : -1;
      rngSeek.tabIndex = expanded ? 0 : -1;
      rngVol.tabIndex = expanded ? 0 : -1;
      layout();
      void rect;
    }

    function layout() {
      const rect = expanded ? EXP : REST;
      const s = scale;
      canvas.style.width = CW * s + 'px';
      canvas.style.height = CH * s + 'px';
      hit.style.left = rect.x * s + 'px';
      hit.style.top = rect.y * s + 'px';
      hit.style.width = rect.w * s + 'px';
      hit.style.height = rect.h * s + 'px';
      const place = (el, b) => {
        if (!b) return;
        el.style.left = (b.x - rect.x) * s + 'px';
        el.style.top = (b.y - rect.y) * s + 'px';
        el.style.width = b.w * s + 'px';
        el.style.height = b.h * s + 'px';
      };
      const boxes = expanded ? BOX.exp : BOX.rest;
      place(btnPlay, boxes.play);
      place(btnPrev, boxes.prev);
      place(btnNext, boxes.next);
      place(rngSeek, boxes.seek);
      place(rngVol, boxes.vol);
    }

    function bump() {
      idle = 0;
      if (expanded) suppress = false;
    }
    function expand() {
      if (expanded) return;
      expanded = true;
      expandedAt = performance.now();
      idle = 0;
      applyMode();
    }
    function collapse() {
      if (!expanded) return;
      expanded = false;
      hoverCtl = null;
      applyMode();
      if (hit.matches(':hover')) suppress = true;
    }

    hit.addEventListener('pointerenter', (e) => {
      bump();
      if (!expanded && !suppress) expand();
      void e;
    });
    hit.addEventListener('pointermove', () => {
      suppress = false;
      bump();
      if (!expanded) expand();
    });
    hit.addEventListener('pointerdown', () => {
      suppress = false;
      bump();
    });
    /* Si el pulsado empieza sobre la cápsula en reposo justo mientras se abre,
       se resuelve aquí antes de que el surco u otro control lo reciba. */
    function restZone(e) {
      if (!expanded || performance.now() - expandedAt > TAP_GRACE) return null;
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const lx = ((e.clientX - r.left) / r.width) * CW;
      const ly = ((e.clientY - r.top) / r.height) * CH;
      if (lx < REST.x || lx > REST.x + REST.w || ly < REST.y || ly > REST.y + REST.h) return null;
      const p = BOX.rest.play;
      return lx >= p.x && lx <= p.x + p.w && ly >= p.y && ly <= p.y + p.h ? 'play' : 'open';
    }
    hit.addEventListener(
      'pointerdown',
      (e) => {
        const zone = restZone(e);
        if (!zone) return;
        swallowClick = true;
        e.preventDefault();
        e.stopPropagation();
        if (zone === 'play') toggle();
      },
      true
    );
    function dropSwallow() {
      setTimeout(() => {
        swallowClick = false;
      }, 0);
    }
    window.addEventListener('pointerup', dropSwallow, true);
    window.addEventListener('pointercancel', dropSwallow, true);
    hit.addEventListener(
      'click',
      (e) => {
        if (!swallowClick) return;
        swallowClick = false;
        e.preventDefault();
        e.stopPropagation();
      },
      true
    );
    hit.addEventListener('pointerleave', () => {
      suppress = false;
      idle = Math.min(idle, IDLE_COLLAPSE - LEAVE_COLLAPSE);
    });

    /* Espacio / Enter con el foco en el cuerpo: reproducen o pausan. */
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && (e.target === document.body || e.target === document.documentElement)) {
        e.preventDefault();
        toggle();
      }
    });

    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(() => {
        textCache = new Map();
        fontsCleared = true;
      });
    }

    window.addEventListener('pagehide', () => savePrefs(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) savePrefs(true);
    });

    loadPrefs();
    rngVol.value = String(volume);
    ensureAudio();
    applyMode();

    /* ---------- texto 1-bit en caché ---------- */
    function pixelText(text, color) {
      const key = text + '|' + color;
      let c = textCache.get(key);
      if (c) return c;
      const pad = 2;
      const off = document.createElement('canvas');
      const mctx = off.getContext('2d');
      const font = '8px "Departure Mono", "Courier New", monospace';
      mctx.font = font;
      const tw = Math.max(1, Math.ceil(mctx.measureText(text).width));
      off.width = tw + pad * 2;
      off.height = 12;
      mctx.font = font;
      mctx.textBaseline = 'top';
      mctx.fillStyle = '#ffffff';
      mctx.fillText(text, pad, 1);
      const im = mctx.getImageData(0, 0, off.width, off.height);
      const d = im.data;
      const rgb = hexRgb(color);
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] >= 128) {
          d[i] = rgb[0];
          d[i + 1] = rgb[1];
          d[i + 2] = rgb[2];
          d[i + 3] = 255;
        } else {
          d[i + 3] = 0;
        }
      }
      mctx.putImageData(im, 0, 0);
      c = { canvas: off, w: tw, h: 12, pad };
      textCache.set(key, c);
      return c;
    }

    /* ---------- dibujo de píxeles ---------- */
    function fillCapsule(c, x, y, w, h, color, inset) {
      const i = inset || 0;
      const xx = x + i;
      const yy = y + i;
      const ww = w - i * 2;
      const hh = h - i * 2;
      if (ww <= 0 || hh <= 0) return;
      const r = Math.min(3, Math.floor(hh / 2), Math.floor(ww / 2));
      c.fillStyle = color;
      // bandas con esquinas escalonadas
      for (let row = 0; row < hh; row++) {
        let cut = 0;
        if (row < r) cut = r - row;
        else if (row >= hh - r) cut = row - (hh - r - 1);
        // suavizar la esquina de píxel: segundo escalón
        const run = ww - cut * 2;
        if (run <= 0) continue;
        c.fillRect(xx + cut, yy + row, run, 1);
        if (cut > 0 && row < r && row > 0) {
          c.fillRect(xx + cut - 1, yy + row, 1, 1);
          c.fillRect(xx + ww - cut, yy + row, 1, 1);
        }
      }
    }

    function plot(c, x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(Math.round(x), Math.round(y), w || 1, h || 1);
    }

    function drawDisc(c, cx, cy, r, base, lo, hi, spinA) {
      c.fillStyle = base;
      for (let dy = -r; dy <= r; dy++) {
        const span = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
        if (span <= 0 && dy !== 0) continue;
        c.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
      }
      // surcos
      c.fillStyle = lo;
      const r2 = r - 1.4;
      for (let dy = -r; dy <= r; dy++) {
        const span = Math.floor(Math.sqrt(Math.max(0, r2 * r2 - dy * dy)) + 0.2);
        if (span <= 0) continue;
        if ((dy & 1) === 0) {
          c.fillRect(cx - span, cy + dy, 1, 1);
          c.fillRect(cx + span, cy + dy, 1, 1);
        }
      }
      c.fillRect(cx - r + 2, cy - r + 2, 1, 1);
      // brillo que gira
      const a = spinA;
      const hx = Math.round(cx + Math.cos(a) * (r - 2.6));
      const hy = Math.round(cy + Math.sin(a) * (r - 2.6));
      plot(c, hx, hy, 1, 1, hi);
      const a2 = a + 0.55;
      plot(c, Math.round(cx + Math.cos(a2) * (r - 2.2)), Math.round(cy + Math.sin(a2) * (r - 2.2)), 1, 1, hi);
      // etiqueta central
      c.fillStyle = lo;
      c.fillRect(cx - 2, cy - 2, 4, 4);
      c.fillStyle = hi;
      c.fillRect(cx - 1, cy - 1, 2, 2);
      plot(c, cx, cy, 1, 1, '#f7ecd2');
      // muesca giratoria
      const nx = Math.round(cx + Math.cos(a + 2.1) * (r - 3.2));
      const ny = Math.round(cy + Math.sin(a + 2.1) * (r - 3.2));
      plot(c, nx, ny, 1, 1, hi);
    }

    function drawArc(c, cx, cy, r, a0, a1, color) {
      if (a1 <= a0) return;
      const steps = Math.ceil((a1 - a0) * r * 1.15) + 1;
      c.fillStyle = color;
      let px = -99;
      let py = -99;
      for (let i = 0; i <= steps; i++) {
        const a = a0 + ((a1 - a0) * i) / steps;
        const x = Math.round(cx + Math.cos(a) * r);
        const y = Math.round(cy + Math.sin(a) * r);
        if (x === px && y === py) continue;
        px = x;
        py = y;
        c.fillRect(x, y, 1, 1);
      }
    }
    function drawRing(c, cx, cy, r, color) {
      drawArc(c, cx, cy, r, -Math.PI, Math.PI, color);
    }

    function drawPlayPause(c, cx, cy, isPlaying, color) {
      c.fillStyle = color;
      if (isPlaying) {
        c.fillRect(cx - 2, cy - 3, 2, 6);
        c.fillRect(cx + 1, cy - 3, 2, 6);
      } else {
        for (let i = 0; i < 5; i++) {
          const len = i < 2 ? 3 + i * 2 : i === 2 ? 7 : i === 3 ? 5 : 3;
          c.fillRect(cx - 2 + i, cy - Math.floor(len / 2), 1, len);
        }
      }
    }

    /* ---------- dibujo principal de la isla ---------- */
    function draw(snap, t) {
      const c = ctx;
      c.clearRect(0, 0, CW, CH);
      c.imageSmoothingEnabled = false;

      const rect = expanded ? EXP : REST;
      const prog = duration > 0 ? clamp01((seeking || dragging ? curTime : curTime) / duration) : 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.7);

      /* sombra dura de 2 px */
      fillCapsule(c, rect.x + 2, rect.y + 2, rect.w, rect.h, pal.shadow, 0);

      /* marco de corteza */
      fillCapsule(c, rect.x, rect.y, rect.w, rect.h, pal.barkLit, 0);
      // textura del borde superior: píxeles alternos más claros
      c.fillStyle = pal.bark;
      for (let x = rect.x + 5; x < rect.x + rect.w - 5; x += 3) c.fillRect(x, rect.y, 1, 1);
      fillCapsule(c, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, pal.bark, 0);
      fillCapsule(c, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, pal.panel, 0);
      // luz interior muy tenue en el borde superior
      c.fillStyle = pal.panelHi;
      c.fillRect(rect.x + 5, rect.y + 2, rect.w - 10, 1);
      c.fillStyle = pal.bark;
      c.fillRect(rect.x + 5, rect.y + rect.h - 3, rect.w - 10, 1);

      /* brizna de musgo en la esquina superior izquierda */
      const mx = rect.x + 5;
      const my = rect.y;
      plot(c, mx, my - 1, 1, 1, pal.mossHi);
      plot(c, mx + 1, my - 2, 1, 1, pal.mossHi);
      plot(c, mx - 1, my, 2, 1, pal.moss);
      plot(c, mx + 1, my + 1, 1, 1, pal.moss);
      plot(c, rect.x + 2, rect.y + 3, 1, 1, pal.moss);
      if (pulse > 0.62) plot(c, mx + 2, my + 1, 1, 1, pal.mossHi);

      if (!expanded) {
        /* ----- reposo: cero palabras ----- */
        const pcx = 82;
        const pcy = 26;
        const vcx = 102;
        const vcy = 26;
        // anillo de progreso alrededor del botón
        drawRing(c, pcx, pcy, 9, pal.accentDim);
        drawArc(c, pcx, pcy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, pal.accent);
        if (prog < 0.004 && (playing ? true : pulse > 0.4)) {
          plot(c, pcx, pcy - 9, 1, 1, pal.accent);
        }
        drawDisc(c, pcx, pcy, 6, pal.vinyl, pal.vinylLo, pal.vinylHi, 0);
        drawPlayPause(c, pcx, pcy, playing, playing ? pal.accent : pal.cream);
        // vinilo
        drawDisc(c, vcx, vcy, 7, pal.vinyl, pal.vinylLo, pal.vinylHi, spin);
        // cuatro barritas de ecualizador
        for (let i = 0; i < 4; i++) {
          const h = Math.max(1, Math.round(1 + bands[i] * 8));
          const bx = 114 + i * 4;
          const by = 31 - h;
          c.fillStyle = pal.groove;
          c.fillRect(bx, 23, 2, 9);
          c.fillStyle = i === 3 && bands[i] > 0.6 ? pal.accent : pal.mossHi;
          c.fillRect(bx, by, 2, h);
          if (h > 2) {
            c.fillStyle = pal.moss;
            c.fillRect(bx, by + h - 1, 2, 1);
          }
        }
        // lengüeta de corteza bajo el musgo
        c.fillStyle = pal.barkHi;
        c.fillRect(rect.x + 3, rect.y + rect.h - 4, 2, 1);
      } else {
        /* ----- expandida ----- */
        // vinilo girando arriba a la izquierda
        drawDisc(c, 26, 18, 8, pal.vinyl, pal.vinylLo, pal.vinylHi, spin);
        // título en Departure Mono (solo visible aquí)
        const title = track.label;
        const tx = pixelText(title, pal.cream);
        const availW = EXP.x + EXP.w - 14 - 40;
        const drawX = Math.round(40 + Math.max(0, (availW - tx.w) / 2));
        c.drawImage(tx.canvas, drawX - tx.pad, 9);
        // subrayado de musgo del título
        c.fillStyle = pal.moss;
        c.fillRect(drawX - 2, 21, Math.min(tx.w + 2, 60), 1);
        c.fillStyle = pal.mossHi;
        c.fillRect(drawX - 2, 21, 5, 1);

        const pcy = 33;
        // botón play con anillo de progreso
        drawRing(c, 25, pcy, 6, pal.accentDim);
        drawArc(c, 25, pcy, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, pal.accent);
        drawPlayPause(c, 25, pcy, playing, playing ? pal.accent : pal.cream);

        // anterior / siguiente (apagados con una sola pista)
        const navCol = pal.dim;
        c.fillStyle = navCol;
        // anterior: barra + triángulo izquierda
        c.fillRect(37, pcy - 3, 1, 6);
        for (let i = 0; i < 4; i++) c.fillRect(42 - i, pcy - i, 1, i * 2 + 1);
        // siguiente: triángulo derecha + barra
        for (let i = 0; i < 4; i++) c.fillRect(48 + i, pcy - i, 1, i * 2 + 1);
        c.fillRect(52, pcy - 3, 1, 6);
        void navCol;

        // surco de progreso
        const sx0 = 64;
        const sx1 = 144;
        const sy = pcy;
        c.fillStyle = pal.groove;
        c.fillRect(sx0, sy, sx1 - sx0, 2);
        const fx = Math.round(sx0 + (sx1 - sx0) * prog);
        c.fillStyle = pal.accentDim;
        c.fillRect(sx0, sy, fx - sx0, 2);
        c.fillStyle = playHover('seek') ? pal.cream : pal.accent;
        c.fillRect(sx0, sy, fx - sx0, 1);
        // tirador
        const knobC = playHover('seek') || focusCtl === 'seek' ? pal.cream : pal.accent;
        c.fillStyle = pal.shadow;
        c.fillRect(fx - 1, sy - 3, 3, 7);
        c.fillStyle = knobC;
        c.fillRect(fx - 1, sy - 2, 2, 5);
        // muescas del surco
        c.fillStyle = pal.barkHi;
        for (let k = 1; k < 4; k++) c.fillRect(Math.round(sx0 + ((sx1 - sx0) * k) / 4), sy + 3, 1, 1);

        // volumen: bocina + muescas
        c.fillStyle = pal.dim;
        c.fillRect(151, pcy - 1, 2, 3);
        for (let i = 0; i < 3; i++) c.fillRect(153 + i, pcy - 2 - i, 1, 5 + i * 2);
        const vx0 = 162;
        const vTicks = 8;
        for (let i = 0; i < vTicks; i++) {
          const on = (i + 0.5) / vTicks <= volume;
          const h = 3 + ((i * 2) % 3);
          c.fillStyle = on ? (i >= 6 ? pal.accent : pal.mossHi) : pal.groove;
          c.fillRect(vx0 + i * 3, pcy - 1 - Math.floor(h / 2), 2, h);
        }
        if (playHover('vol') || focusCtl === 'vol') {
          const vi = Math.min(vTicks - 1, Math.floor(volume * vTicks));
          c.fillStyle = pal.cream;
          c.fillRect(vx0 + vi * 3, pcy - 5, 2, 1);
        }
      }

      /* horquillas de foco para teclado (solo lector visual) */
      if (focusCtl) {
        const box = expanded ? BOX.exp[focusCtl === 'volume' ? 'vol' : focusCtl] : BOX.rest.play;
        if (box) {
          const bx = box.x - 2;
          const by = box.y + 1;
          const bw = box.w + 4;
          const bh = box.h - 2;
          const col = pal.accent;
          c.fillStyle = col;
          c.fillRect(bx, by, 3, 1);
          c.fillRect(bx, by, 1, 3);
          c.fillRect(bx + bw - 3, by, 3, 1);
          c.fillRect(bx + bw - 1, by, 1, 3);
          c.fillRect(bx, by + bh - 1, 3, 1);
          c.fillRect(bx, by + bh - 3, 1, 3);
          c.fillRect(bx + bw - 3, by + bh - 1, 3, 1);
          c.fillRect(bx + bw - 1, by + bh - 3, 1, 3);
        }
      }
    }

    function playHover(ctl) {
      return hoverCtl === ctl;
    }

    /* ---------- tick ---------- */
    function tick(dt, snap, t) {
      /* paleta según la luz del bosque */
      const key = snap && snap.night > 0.55 ? 'night' : snap && snap.hour >= 17.2 && snap.hour < 19.6 ? 'dusk' : 'day';
      if (key !== palKey) {
        palKey = key;
        pal = key === 'night' ? PAL_NIGHT : key === 'dusk' ? PAL_DUSK : PAL_DAY;
      }

      /* fundido */
      if (fadeTarget > fade) fade = Math.min(1, fade + dt / Math.max(0.01, fadeDur));
      else if (fadeTarget < fade) fade = Math.max(0, fade - dt / Math.max(0.01, fadeDur));
      if (pauseAfterFade && fade <= 0) {
        pauseAfterFade = false;
        if (audio) {
          try {
            audio.pause();
          } catch (e) {
            /* nada */
          }
        }
      }
      if (audio) {
        const sm = fade * fade * (3 - 2 * fade);
        audio.volume = clamp01(volume * sm);
      }

      /* nivel del analizador (o pulso sintético si no hay AudioContext) */
      let lv = 0;
      const b0 = bands[0];
      const b1 = bands[1];
      const b2 = bands[2];
      const b3 = bands[3];
      if (playing && fade > 0.01) {
        if (analyser && freqData) {
          analyser.getByteFrequencyData(freqData);
          let sum = 0;
          for (let i = 1; i < 44; i++) sum += freqData[i];
          lv = clamp01((sum / (43 * 255)) * 1.75);
          const bandAt = (a, b) => {
            let s = 0;
            for (let i = a; i <= b; i++) s += freqData[i];
            return clamp01(s / ((b - a + 1) * 255) * 1.45);
          };
          bands[0] += (bandAt(1, 5) - bands[0]) * Math.min(1, dt * 14);
          bands[1] += (bandAt(6, 12) - bands[1]) * Math.min(1, dt * 14);
          bands[2] += (bandAt(13, 22) - bands[2]) * Math.min(1, dt * 14);
          bands[3] += (bandAt(23, 40) - bands[3]) * Math.min(1, dt * 14);
        } else {
          lv = clamp01(0.34 + 0.2 * Math.sin(t * 2.6) + 0.14 * Math.sin(t * 4.1 + 1.2) + 0.08 * Math.sin(t * 1.3));
          for (let i = 0; i < 4; i++) {
            const target = clamp01(0.38 + 0.3 * Math.sin(t * (2.1 + i * 0.7) + i * 1.9) + 0.18 * Math.sin(t * 3.7 + i * 2.3));
            bands[i] += (target - bands[i]) * Math.min(1, dt * 10);
          }
        }
        lv *= clamp01(fade * 1.2);
      } else {
        for (let i = 0; i < 4; i++) bands[i] += (0.04 - bands[i]) * Math.min(1, dt * 5);
      }
      void b0; void b1; void b2; void b3;
      level += (lv - level) * Math.min(1, dt * 12);
      react += (lv - react) * Math.min(1, dt * 6);

      /* giro del vinilo */
      if (playing) spin += dt * 2.3;

      /* progreso */
      if (audio) {
        if (!seeking && !dragging) {
          curTime = isFinite(audio.currentTime) ? audio.currentTime : 0;
        }
        duration = isFinite(audio.duration) ? audio.duration : duration;
      }
      const d = duration > 0 ? duration : 0;
      const frac = d > 0 ? clamp01(curTime / d) : 0;
      if (document.activeElement !== rngSeek && !seeking && !dragging) rngSeek.value = String(Math.round(frac * 1000));
      if (document.activeElement !== rngSeek) rngSeek.setAttribute('aria-valuetext', fmtTime(curTime) + ' de ' + fmtTime(d));
      rngVol.setAttribute('aria-valuetext', Math.round(volume * 100) + ' %');

      /* guardar posición cada pocos segundos mientras suena */
      if (playing && t - lastSaveT > 2.5) {
        lastSaveT = t;
        savePrefs(false);
      }

      /* recogerse sola sin interacción */
      if (expanded) {
        idle += dt;
        if (idle > IDLE_COLLAPSE && !btnPlay.matches(':active') && !dragging) collapse();
      }

      draw(snap, t);
    }

    function fmtTime(sec) {
      sec = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }

    const api = {
      tick,
      play: doPlay,
      pause: doPause,
      toggle,
      expand,
      collapse,
      setScale(s) {
        scale = s;
        layout();
      },
      level: () => level,
      react: () => react,
      status: () => ({
        playing,
        expanded,
        volume,
        fade,
        duration,
        currentTime: audio ? audio.currentTime : curTime,
        hasAnalyser: !!analyser,
        hasAudio: !!audio,
        broken,
        level,
        react,
        titleVisible: expanded,
        label: track.label,
      }),
      destroy() {
        savePrefs(true);
        if (audio) {
          try {
            audio.pause();
          } catch (e) {
            /* nada */
          }
        }
        if (actx && actx.close) {
          try {
            actx.close();
          } catch (e) {
            /* nada */
          }
        }
      },
    };
    instance = api;
    return api;
  }

  R.isla = { init, get current() { return instance; } };
})();
