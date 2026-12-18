/* Un bosque que florece contigo · isla de música.
   Cápsula de madera arriba al centro: en reposo es un HUD sin palabras
   [sol | 24°C | altavoz]; al pasar el cursor o tocarla se abre con el rótulo
   «So Fine · Mint Condition» en Departure Mono, surco de progreso, controles
   y volumen. Sin autoplay; carga de audio perezosa (hasta el primer play);
   fundido de entrada de 3 s; recuerda volumen y posición; analizador opcional
   con degradación limpia. */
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
  const MORPH_DUR = 0.3;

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

  /* Lienzo lógico de la isla y geometría (px lógicos). En reposo la cápsula
     coincide con el HUD de madera de la referencia (≈58×15 px de bosque). */
  const CW = 200;
  const CH = 52;
  const REST = { x: 60, y: 15, w: 80, h: 21 };
  const EXP = { x: 6, y: 5, w: 188, h: 42 };

  /* Cajas de control en coordenadas lógicas del lienzo. Sin flechas de
     navegación cuando solo hay una pista: progreso y volumen respiran más.
     En reposo el altavoz de la derecha es el botón de reproducir/pausar. */
  const BOX = {
    rest: {
      play: { x: 110, y: 15, w: 30, h: 21 },
    },
    exp: {
      play: { x: 13, y: 25, w: 18, h: 18 },
      seek: { x: 36, y: 24, w: 104, h: 22 },
      vol: { x: 142, y: 24, w: 46, h: 22 },
    },
  };

  /* ---------- paletas de la isla (día / atardecer / noche) ---------- */
  const PAL_DAY = {
    bark: '#4a3420', barkLit: '#90683a', barkHi: '#6b4a2a', panel: '#201811', panelHi: '#2c2117',
    cream: '#f7ecd2', dim: '#a8987d', accent: '#ffcf73', accentDim: '#7a5f36',
    moss: '#5f8238', mossHi: '#a4c85c', groove: '#120e0a', shadow: '#05070a',
    vinyl: '#171c27', vinylLo: '#0c1018', vinylHi: '#42536b', label: '#e8b45a', labelLo: '#a87834',
    /* HUD de madera de la referencia: canto superior #9d6a3b, esquinas y
       canto inferior claros, corteza #73452d, costado izquierdo #7a4a30,
       canto derecho #b3804a, panel #33221b y dorados de iconos/texto. */
    hudRim: '#9d6a3b', hudLit: '#c68f57', hudSill: '#a97243',
    hudMid: '#73452d', hudSide: '#7a4a30', hudEdge: '#b3804a', hudShade: '#45291b',
    hudPanel: '#33221b', hudPanelLo: '#2c1913', hudPanelHi: '#3a271d',
    hudBar: '#dcab68', hudSep: '#a97044', hudInk: '#f4d585',
    hudSun: '#fed267', hudSunHi: '#ffe08a', hudSunLo: '#dcb044', hudIcon: '#f5d378',
  };
  const PAL_DUSK = {
    bark: '#3f2a1c', barkLit: '#a06434', barkHi: '#704524', panel: '#1d1410', panelHi: '#2a1c14',
    cream: '#ffe9c8', dim: '#c09a7c', accent: '#ffb865', accentDim: '#7c5432',
    moss: '#667f38', mossHi: '#b0c866', groove: '#140d09', shadow: '#060509',
    vinyl: '#191620', vinylLo: '#0d0b12', vinylHi: '#503d4e', label: '#f0b45a', labelLo: '#a87834',
    hudRim: '#b27a45', hudLit: '#d29a5c', hudSill: '#bf8448',
    hudMid: '#653c26', hudSide: '#6d422a', hudEdge: '#c28c4f', hudShade: '#3f271b',
    hudPanel: '#2b1c16', hudPanelLo: '#241611', hudPanelHi: '#33211a',
    hudBar: '#e8b26d', hudSep: '#b5804d', hudInk: '#ffe9c8',
    hudSun: '#ffc070', hudSunHi: '#ffdc9c', hudSunLo: '#de963f', hudIcon: '#f2c68a',
  };
  const PAL_NIGHT = {
    bark: '#232b30', barkLit: '#6b5d42', barkHi: '#3c4a4d', panel: '#0f1920', panelHi: '#18262d',
    cream: '#f1f0e2', dim: '#9cadb0', accent: '#ffd98a', accentDim: '#8a774a',
    moss: '#4f8175', mossHi: '#9bd5bd', groove: '#070d13', shadow: '#020507',
    vinyl: '#101a26', vinylLo: '#070d15', vinylHi: '#48607c', label: '#f2c97a', labelLo: '#a07f47',
    hudRim: '#7d6d4e', hudLit: '#9c8a62', hudSill: '#8a7a58',
    hudMid: '#3d3328', hudSide: '#43382b', hudEdge: '#9b895f', hudShade: '#2a251e',
    hudPanel: '#152027', hudPanelLo: '#101a21', hudPanelHi: '#1c2a32',
    hudBar: '#d6c596', hudSep: '#9a8763', hudInk: '#f1e7c8',
    hudSun: '#ffd98a', hudSunHi: '#ffe9b4', hudSunLo: '#c9a35a', hudIcon: '#e7d7a8',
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
    const reduced = !!o.reduced;
    let expanded = false;
    let openT = 0;
    let lastReady = false;
    let expandedAt = 0;
    let suppress = false;
    let swallowClick = false;
    let idle = 0;
    let focusCtl = null;
    let hoverCtl = null;
    let hoverInside = false;
    let holdFocusExpand = false;
    let palKey = '';
    let pal = PAL_DAY;

    let trackIdx = 0;
    let playing = false;
    let fade = 0;
    let fadeTarget = 0;
    let fadeDur = FADE_IN;
    let pauseAfterFade = false;
    let broken = false;
    let track = TRACKS[trackIdx];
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
    /* Temperatura del HUD en reposo: sale de snap.temperature; 24 °C si el
       mundo aún no la publica (rama sin la escena nueva). */
    let tempC = 24;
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
        if (!expanded && !holdFocusExpand) expand();
      });
      b.addEventListener('blur', () => {
        if (focusCtl === ctl) focusCtl = null;
      });
      b.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') hoverCtl = ctl;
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
        if (!expanded && !holdFocusExpand) expand();
      });
      inp.addEventListener('blur', () => {
        if (focusCtl === ctl) focusCtl = null;
      });
      inp.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') hoverCtl = ctl;
        bump();
      });
      inp.addEventListener('pointerleave', () => {
        if (hoverCtl === ctl) hoverCtl = null;
      });
      hit.appendChild(inp);
      return inp;
    }

    const btnPlay = mkBtn('play', 'Reproducir «So Fine» de Mint Condition');
    const rngSeek = mkRange('seek', 'Progreso de la canción', 0, 1000, 1);
    const rngVol = mkRange('vol', 'Volumen', 0, 1, 0.05);
    rngSeek.value = '0';
    rngVol.value = String(volume);

    const srStatus = document.createElement('span');
    srStatus.className = 'isla__sr-only';
    srStatus.setAttribute('role', 'status');
    srStatus.setAttribute('aria-live', 'polite');
    srStatus.setAttribute('aria-atomic', 'true');

    root.appendChild(canvas);
    root.appendChild(hit);
    root.appendChild(srStatus);

    /* ---------- audio ---------- */
    function markBroken() {
      broken = true;
      playing = false;
      fade = 0;
      fadeTarget = 0;
      pauseAfterFade = false;
      updatePlayLabel();
      srStatus.textContent = 'No se pudo cargar «So Fine» de Mint Condition. Audio no disponible.';
    }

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
            track = TRACKS[trackIdx];
            audio.src = track.src;
            curTime = 0;
            updatePlayLabel();
            audio.play().catch(() => {});
          }
        });
        audio.addEventListener('error', markBroken);
      } catch (e) {
        markBroken();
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
      const name = '«' + track.title + '» de ' + track.artist;
      btnPlay.setAttribute('aria-label', broken ? 'Audio no disponible: ' + name : playing ? 'Pausar ' + name : 'Reproducir ' + name);
      btnPlay.setAttribute('aria-disabled', broken ? 'true' : 'false');
      rngSeek.disabled = broken;
      hit.classList.toggle('has-error', broken);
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
    function beginDrag(ctl) {
      dragging = true;
      if (ctl === 'seek') seeking = true;
      bump();
    }
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      seeking = false;
      savePrefs(true);
      bump();
    }
    rngSeek.addEventListener('pointerdown', () => beginDrag('seek'));
    rngVol.addEventListener('pointerdown', () => beginDrag('vol'));
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('blur', endDrag);

    rngSeek.addEventListener('input', () => {
      seeking = true;
      setSeekFraction(Number(rngSeek.value) / 1000);
    });
    rngSeek.addEventListener('change', () => {
      seeking = false;
      if (!dragging) savePrefs(true);
    });

    rngVol.addEventListener('input', () => {
      volume = clamp01(Number(rngVol.value));
      if (audio) audio.volume = clamp01(volume * (fade * fade * (3 - 2 * fade)));
      savePrefs(true);
      bump();
    });

    /* ---------- hover / expansión ---------- */
    function lerp(a, b, p) {
      return a + (b - a) * p;
    }
    function morphP() {
      return openT * openT * (3 - 2 * openT);
    }
    function mixRect(a, b, round) {
      const p = morphP();
      const r = {
        x: lerp(a.x, b.x, p),
        y: lerp(a.y, b.y, p),
        w: lerp(a.w, b.w, p),
        h: lerp(a.h, b.h, p),
      };
      return round ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) } : r;
    }
    function keyboardCtl() {
      const active = document.activeElement;
      if (!active || !hit.contains(active) || !active.dataset) return null;
      try {
        return active.matches(':focus-visible') ? active.dataset.ctl || null : null;
      } catch (e) {
        return active.dataset.ctl || null;
      }
    }
    function controlsReady() {
      if (!expanded) return false;
      if (reduced || openT >= 0.58) return true;
      // Con foco dentro (teclado o programa) los controles deben estar
      // disponibles ya: si no, un Tab rápido se saltaría los rangos
      // mientras el marco todavía está creciendo.
      const active = document.activeElement;
      return !!(active && hit.contains(active));
    }
    function applyMode() {
      const ready = controlsReady();
      lastReady = ready;
      hit.classList.toggle('is-open', expanded);
      btnPlay.hidden = false;
      rngSeek.hidden = !ready;
      rngVol.hidden = !ready;
      rngSeek.tabIndex = ready ? 0 : -1;
      rngVol.tabIndex = ready ? 0 : -1;
      rngSeek.style.pointerEvents = ready ? 'auto' : 'none';
      rngVol.style.pointerEvents = ready ? 'auto' : 'none';
      layout();
    }

    function layout() {
      const rect = mixRect(REST, EXP, false);
      const s = scale;
      canvas.style.width = CW * s + 'px';
      canvas.style.height = CH * s + 'px';
      const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const target = coarse ? 44 : 24;
      // El área táctil nunca baja de 44 px en puntero grueso, aunque la
      // cápsula dibujada sea más baja en reposo.
      const hw = Math.max(rect.w * s, target);
      const hh = Math.max(rect.h * s, target);
      const hx = rect.x * s - (hw - rect.w * s) / 2;
      const hy = rect.y * s - (hh - rect.h * s) / 2;
      hit.style.left = hx + 'px';
      hit.style.top = hy + 'px';
      hit.style.width = hw + 'px';
      hit.style.height = hh + 'px';
      // Cajas de control en px CSS relativas al hit. Con puntero grueso crecen
      // hasta 44 px aunque la cápsula dibujada sea menor; luego se separan lo
      // justo para no pisarse ni salirse del lienzo (el surco cede ancho si
      // las tres áreas mínimas no caben).
      const local = (b) => {
        const bw = b.w * s;
        const bh = b.h * s;
        const w = Math.max(target, bw);
        const h = Math.max(target, bh);
        return {
          x: b.x * s - hx - (w - bw) / 2,
          y: b.y * s - hy - (h - bh) / 2,
          w,
          h,
        };
      };
      const playBox = local(mixRect(BOX.rest.play, BOX.exp.play, false));
      const seekBox = local(BOX.exp.seek);
      const volBox = local(BOX.exp.vol);

      if (controlsReady()) {
        const lo = -hx;
        const hi = CW * s - hx;
        const avail = hi - lo;
        // 2 px de holgura entre áreas: el redondeo subpíxel del navegador
        // volvería a tocarlas si se colocan a hueso.
        let gap = 2;
        const keep = avail - (playBox.w + volBox.w + 2 * gap);
        if (keep < seekBox.w) {
          const w = Math.max(Math.min(seekBox.w, target), keep);
          seekBox.x += (seekBox.w - w) / 2;
          seekBox.w = w;
        }
        const total = playBox.w + seekBox.w + volBox.w;
        if (total + 2 * gap > avail) gap = Math.max(0, (avail - total) / 2);
        // Se empuja lo justo: primero hacia la izquierda para abrir hueco al
        // surco y al volumen, y después se respetan los bordes del lienzo.
        seekBox.x = Math.min(seekBox.x, volBox.x - gap - seekBox.w);
        playBox.x = Math.min(playBox.x, seekBox.x - gap - playBox.w);
        if (playBox.x < lo) playBox.x = lo;
        seekBox.x = Math.max(seekBox.x, playBox.x + playBox.w + gap);
        volBox.x = Math.max(volBox.x, seekBox.x + seekBox.w + gap);
        if (volBox.x + volBox.w > hi) {
          volBox.x = hi - volBox.w;
          seekBox.x = Math.min(seekBox.x, volBox.x - gap - seekBox.w);
          playBox.x = Math.min(playBox.x, seekBox.x - gap - playBox.w);
          if (playBox.x < lo) {
            playBox.x = lo;
            seekBox.x = Math.max(seekBox.x, playBox.x + playBox.w + gap);
            volBox.x = Math.max(volBox.x, seekBox.x + seekBox.w + gap);
          }
        }
      }

      const place = (el, b) => {
        el.style.left = b.x + 'px';
        el.style.top = b.y + 'px';
        el.style.width = b.w + 'px';
        el.style.height = b.h + 'px';
      };
      place(btnPlay, playBox);
      place(rngSeek, seekBox);
      place(rngVol, volBox);
      btnPlay.style.pointerEvents = 'auto';
    }

    function bump() {
      idle = 0;
      if (expanded) suppress = false;
    }
    function expand() {
      if (expanded) {
        bump();
        return;
      }
      expanded = true;
      if (reduced) openT = 1;
      expandedAt = performance.now();
      idle = 0;
      applyMode();
    }
    function collapse() {
      if (!expanded) return;
      // No se recoge mientras el puntero esté encima, haya un arrastre activo
      // o el foco de teclado viva dentro: el usuario está interactuando.
      if (dragging || hoverInside || keyboardCtl()) return;
      expanded = false;
      if (reduced) openT = 0;
      hoverCtl = null;
      hoverInside = false;
      const active = document.activeElement;
      if (active && hit.contains(active) && active !== btnPlay) {
        holdFocusExpand = true;
        btnPlay.focus({ preventScroll: true });
        holdFocusExpand = false;
      }
      applyMode();
      if (hit.matches(':hover')) suppress = true;
    }

    hit.addEventListener('pointerenter', (e) => {
      hoverInside = e.pointerType !== 'touch';
      bump();
      if (!expanded && !suppress) expand();
    });
    hit.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') hoverInside = true;
      suppress = false;
      bump();
      if (!expanded) expand();
    });
    hit.addEventListener('pointerdown', () => {
      suppress = false;
      bump();
      // En táctil el hover es pegajoso y puede suprimir el pointerenter tras
      // un colapso por inactividad: el toque siempre debe poder reabrir.
      if (!expanded) expand();
    });
    /* Si el pulsado empieza sobre la cápsula en reposo justo mientras se abre,
       se resuelve aquí antes de que el surco u otro control lo reciba. */
    function restZone(e) {
      if (!expanded || performance.now() - expandedAt > TAP_GRACE) return null;
      // Si el clic ya cae sobre un rango visible (listo), es suyo: la gracia
      // solo protege los clics que van al hit o al botón que aún se desplaza.
      if (e.target === rngSeek || e.target === rngVol) return null;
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
      hoverInside = false;
      hoverCtl = null;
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
    updatePlayLabel();
    /* Carga perezosa: no se crea <audio> ni se pide so-fine.mp3 en reposo;
       ensureAudio() se invoca en el primer gesto de reproducción (doPlay). */
    applyMode();

    /* ---------- texto 1-bit en caché ---------- */
    function pixelText(text, color, size) {
      const px = size || 8;
      const key = text + '|' + color + '|' + px;
      let c = textCache.get(key);
      if (c) return c;
      const pad = 2;
      const off = document.createElement('canvas');
      const mctx = off.getContext('2d');
      const font = px + 'px "Departure Mono", "Courier New", monospace';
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
      // en tamaños pequeños el HUD necesita trazos algo más gruesos
      const minA = px <= 7 ? 96 : 128;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] >= minA) {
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

    function drawDisc(c, cx, cy, r, base, lo, hi, spinA, label, labelLo) {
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
      if (label) {
        // etiqueta central redonda (5×5 sin esquinas) con agujero
        c.fillStyle = labelLo;
        c.fillRect(cx - 1, cy - 2, 3, 5);
        c.fillRect(cx - 2, cy - 1, 5, 3);
        c.fillStyle = label;
        c.fillRect(cx - 1, cy - 1, 3, 3);
        c.fillStyle = lo;
        c.fillRect(cx, cy, 1, 1);
      } else {
        // disco de botón: centro oscuro
        c.fillStyle = lo;
        c.fillRect(cx - 1, cy - 1, 2, 2);
        plot(c, cx, cy, 1, 1, hi);
      }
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
        c.fillRect(cx - 2, cy - 3, 2, 7);
        c.fillRect(cx + 1, cy - 3, 2, 7);
      } else {
        // triángulo macizo de 5×7 con base recta de 2 px
        const lens = [7, 7, 5, 3, 1];
        for (let i = 0; i < 5; i++) {
          const len = lens[i];
          c.fillRect(cx - 2 + i, cy - Math.floor(len / 2), 1, len);
        }
      }
    }

    /* ---------- dibujo principal de la isla ---------- */
    function draw(snap, t) {
      const c = ctx;
      c.clearRect(0, 0, CW, CH);
      c.imageSmoothingEnabled = false;

      const rect = mixRect(REST, EXP, true);
      const prog = duration > 0 ? clamp01(curTime / duration) : 0;
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.7);
      const stepAlpha = (a) => Math.ceil(clamp01(a) * 4) / 4;
      const restAlpha = stepAlpha(1 - openT * 1.7);
      const expAlpha = stepAlpha((openT - 0.25) / 0.75);
      const playCol = broken ? pal.dim : playing ? pal.accent : pal.cream;

      /* sombra dura y marco de madera de la referencia: canto superior
         #9d6a3b, dos filas de corteza, panel interior con sombra arriba,
         costado izquierdo #7a4a30, borde oscuro y canto claro derecho,
         dos filas de corteza abajo y canto inferior claro. */
      const rx = rect.x;
      const ry = rect.y;
      const rw = rect.w;
      const rh = rect.h;
      // sombra inferior y esquina izquierda
      c.fillStyle = pal.shadow;
      c.fillRect(rx + 3, ry + rh, rw - 6, 1);
      c.fillRect(rx + 1, ry + rh - 1, 1, 1);
      // canto superior y filas de corteza
      c.fillStyle = pal.hudRim;
      c.fillRect(rx + 3, ry, rw - 6, 1);
      c.fillStyle = pal.hudMid;
      c.fillRect(rx + 1, ry + 1, rw - 2, 2);
      // esquinas iluminadas
      plot(c, rx + 1, ry + 1, 1, 1, pal.hudLit);
      plot(c, rx + rw - 2, ry + 1, 1, 1, pal.hudRim);
      plot(c, rx, ry + 2, 1, 1, pal.hudLit);
      plot(c, rx + rw - 1, ry + 2, 1, 1, pal.hudLit);
      // cuerpo del panel (de ry+3 a ry+rh-4)
      const topInner = ry + 3;
      const botInner = ry + rh - 4;
      for (let yy = topInner; yy <= botInner; yy++) {
        const inner = yy === topInner ? pal.hudPanelLo : pal.hudPanel;
        plot(c, rx, yy, 1, 1, pal.hudSide);
        plot(c, rx + 1, yy, rw - 4, 1, inner);
        plot(c, rx + rw - 3, yy, 2, 1, pal.hudShade);
        plot(c, rx + rw - 1, yy, 1, 1, pal.hudEdge);
      }
      // fila de luz muy tenue en el borde superior del panel
      plot(c, rx + 4, topInner, rw - 9, 1, pal.hudPanelHi);
      // dos filas de corteza inferior y canto inferior claro
      c.fillStyle = pal.hudMid;
      c.fillRect(rx + 1, ry + rh - 3, rw - 2, 2);
      plot(c, rx + 1, ry + rh - 3, 1, 1, pal.hudLit);
      plot(c, rx + rw - 2, ry + rh - 3, 1, 1, pal.hudSill);
      c.fillStyle = pal.hudSill;
      c.fillRect(rx + 3, ry + rh - 1, rw - 6, 1);

      /* contenido recortado a la cápsula mientras el marco crece */
      c.save();
      c.beginPath();
      c.rect(rx, ry, rw, rh);
      c.clip();

      if (restAlpha > 0) {
        c.save();
        c.globalAlpha = restAlpha;
        /* ----- reposo: HUD [sol | 24°C | altavoz], sin palabras ----- */
        const midY = Math.floor(ry + rh / 2);
        c.save();
        c.beginPath();
        c.rect(rx + 2, topInner, rw - 5, rh - 7);
        c.clip();

        // corchetes verticales (1 px) y separadores
        plot(c, rx + 5, midY - 4, 1, 9, pal.hudBar);
        plot(c, rx + rw - 7, midY - 4, 1, 9, pal.hudBar);
        const sep1 = rx + 26;
        const sep2 = rx + 51;
        plot(c, sep1, midY - 3, 1, 8, pal.hudSep);
        plot(c, sep2, midY - 3, 1, 8, pal.hudSep);

        // sol: cuerpo redondeado 4×4 con brillo y rayos superior/inferior
        const sunX = rx + 15;
        c.fillStyle = pal.hudSun;
        plot(c, sunX, midY - 4, 1, 1, pal.hudSun);
        plot(c, sunX, midY + 6, 1, 1, pal.hudSun);
        c.fillRect(sunX - 1, midY - 1, 3, 1);
        c.fillRect(sunX - 1, midY, 4, 2);
        c.fillRect(sunX - 1, midY + 2, 3, 1);
        plot(c, sunX - 1, midY, 1, 1, pal.hudSunHi);
        plot(c, sunX, midY - 1, 1, 1, pal.hudSunHi);
        plot(c, sunX + 2, midY + 1, 1, 1, pal.hudSunLo);
        plot(c, sunX + 1, midY + 2, 1, 1, pal.hudSunLo);

        // temperatura en Departure Mono, 7 px (dato, no palabra)
        const tx = pixelText(tempC + '°C', pal.hudInk, 7);
        const txX = Math.round(rx + 39 - tx.w / 2);
        c.drawImage(tx.canvas, txX - tx.pad, midY - 3);

        // altavoz compacto y ondas punteadas (doradas al sonar)
        const spkX = rx + 57;
        const spkCol = broken ? pal.dim : pal.hudIcon;
        c.fillStyle = spkCol;
        c.fillRect(spkX, midY, 2, 3);
        c.fillRect(spkX + 2, midY, 1, 3);
        c.fillRect(spkX + 3, midY - 1, 1, 5);
        c.fillRect(spkX + 4, midY - 1, 1, 5);
        const w1 = broken ? pal.dim : playing ? (pulse > 0.45 ? pal.hudSun : pal.hudSunLo) : pal.hudSep;
        const w2 = broken ? pal.dim : pal.hudSep;
        plot(c, spkX + 6, midY - 1, 1, 1, w1);
        plot(c, spkX + 6, midY + 2, 1, 1, w1);
        plot(c, spkX + 8, midY + 4, 1, 1, w2);
        plot(c, spkX + 11, midY + 4, 1, 1, w2);

        c.restore();
        c.restore();
      }

      if (expAlpha > 0) {
        c.save();
        c.globalAlpha = expAlpha;
        /* ----- expandida ----- */
        // vinilo girando arriba a la izquierda
        drawDisc(c, 26, 18, 8, pal.vinyl, pal.vinylLo, pal.vinylHi, spin, pal.label, pal.labelLo);
        // título en Departure Mono (solo visible aquí)
        const title = track.label;
        const tx = pixelText(title, pal.cream);
        const availW = EXP.x + EXP.w - 12 - 40;
        const drawX = Math.round(40 + Math.max(0, (availW - tx.w) / 2));
        c.drawImage(tx.canvas, drawX - tx.pad, 9);
        // subrayado de musgo del título
        c.fillStyle = pal.moss;
        c.fillRect(drawX - 2, 21, Math.min(tx.w + 4, availW + 4), 1);
        c.fillStyle = pal.mossHi;
        c.fillRect(drawX - 2, 21, 5, 1);

        // botón play con anillo de progreso (sin flechas: una sola pista)
        const pcx = 22;
        const pcy = 34;
        drawRing(c, pcx, pcy, 7, broken ? pal.groove : pal.accentDim);
        drawRing(c, pcx, pcy, 6, broken ? pal.groove : pal.accentDim);
        if (!broken) {
          drawArc(c, pcx, pcy, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, pal.accent);
          drawArc(c, pcx, pcy, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, pal.accent);
          if (prog < 0.004 && (playing ? true : pulse > 0.4)) {
            plot(c, pcx, pcy - 7, 1, 1, pal.accent);
            plot(c, pcx, pcy - 6, 1, 1, pal.accent);
          }
        }
        drawPlayPause(c, pcx, pcy, playing, playCol);

        // surco de progreso: ocupa el hueco que dejaron las flechas ausentes
        const sx0 = 40;
        const sx1 = 136;
        const sy = 34;
        c.fillStyle = pal.groove;
        c.fillRect(sx0, sy - 1, sx1 - sx0, 4);
        const fx = Math.round(sx0 + (sx1 - sx0) * prog);
        c.fillStyle = pal.accentDim;
        c.fillRect(sx0, sy, fx - sx0, 2);
        c.fillStyle = broken ? pal.dim : playHover('seek') ? pal.cream : pal.accent;
        c.fillRect(sx0, sy, fx - sx0, 1);
        // tirador
        const knobC = broken ? pal.dim : playHover('seek') || focusCtl === 'seek' ? pal.cream : pal.accent;
        c.fillStyle = pal.shadow;
        c.fillRect(fx - 2, sy - 3, 5, 7);
        c.fillStyle = knobC;
        c.fillRect(fx - 2, sy - 2, 3, 5);
        // muescas del surco
        c.fillStyle = pal.barkHi;
        for (let k = 1; k < 4; k++) c.fillRect(Math.round(sx0 + ((sx1 - sx0) * k) / 4), sy + 4, 1, 1);

        // volumen: bocina gruesa + teclas (más anchas que antes por el hueco ganado)
        c.fillStyle = pal.dim;
        c.fillRect(145, sy - 1, 3, 3);
        c.fillRect(148, sy - 2, 1, 5);
        c.fillRect(149, sy - 3, 2, 7);
        c.fillRect(151, sy - 4, 2, 9);
        const vx0 = 157;
        const vTicks = 10;
        for (let i = 0; i < vTicks; i++) {
          const on = (i + 0.5) / vTicks <= volume;
          const h = 3 + ((i * 2) % 3);
          c.fillStyle = on ? (i >= 7 ? pal.accent : pal.mossHi) : pal.groove;
          c.fillRect(vx0 + i * 3, sy - Math.floor(h / 2), 2, h);
        }
        if (playHover('vol') || focusCtl === 'vol') {
          const vi = Math.min(vTicks - 1, Math.floor(volume * vTicks));
          c.fillStyle = pal.cream;
          c.fillRect(vx0 + vi * 3, sy - 6, 2, 1);
        }
        c.restore();
      }
      c.restore();

      /* horquillas de foco para teclado (solo lector visual) */
      if (focusCtl) {
        const box = expanded ? BOX.exp[focusCtl] : BOX.rest.play;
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
      if (snap && typeof snap.temperature === 'number' && isFinite(snap.temperature)) {
        tempC = Math.round(snap.temperature);
      } else {
        tempC = 24;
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

      /* morph de la cápsula entre reposo y expandida */
      const targetOpen = expanded ? 1 : 0;
      if (openT !== targetOpen) {
        const stepT = dt / MORPH_DUR;
        openT = targetOpen > openT ? Math.min(1, openT + stepT) : Math.max(0, openT - stepT);
        layout();
      }
      // los rangos aparecen cuando el marco ya casi está abierto (o al recibir foco)
      if (controlsReady() !== lastReady) applyMode();

      /* recogerse sola sin interacción */
      if (expanded) {
        idle += dt;
        if (idle > IDLE_COLLAPSE) collapse();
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
