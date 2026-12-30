/* Un bosque que florece contigo · isla de música.
   Cápsula de píxeles arriba al centro: en reposo no muestra ni una palabra;
   al pasar el cursor o tocarla se abre con el título en Departure Mono, surco
   de progreso, controles y volumen. Sin autoplay; carga de audio perezosa
   (hasta el primer play); fundido de entrada de 3 s; recuerda volumen y
   posición; analizador opcional con degradación limpia. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const STORE_KEY = 'regalo.isla.v1';
  const DEFAULT_VOLUME = 0.55;
  const FADE_IN = 3.0;
  const FADE_OUT = 0.3;
  const IDLE_COLLAPSE = 4.8;
  const LEAVE_COLLAPSE = 1.1;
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
      src: 'audio/so-fine.mp3',
      available: true,
    },
  ];

  /* Lienzo lógico de la isla y geometría (px lógicos). */
  const CW = 200;
  const CH = 52;
  const REST = { x: 64, y: 16, w: 72, h: 20 };
  const EXP = { x: 3, y: 3, w: 192, h: 44 };

  /* Cajas de control en coordenadas lógicas del lienzo. Sin flechas de
     navegación cuando solo hay una pista: progreso y volumen respiran más.
     La fila superior de la isla abierta lleva vinilo, rótulo y ecualizador;
     la inferior, play/pausa, surco de progreso y volumen. */
  const BOX = {
    rest: {
      play: { x: 112, y: 16, w: 20, h: 20 },
    },
    exp: {
      play: { x: 11, y: 27, w: 16, h: 16 },
      seek: { x: 34, y: 27, w: 104, h: 16 },
      vol: { x: 140, y: 27, w: 49, h: 16 },
      amb: { x: 142, y: 8, w: 14, h: 15 },
      mode: { x: 158, y: 8, w: 14, h: 15 },
      spotify: { x: 173, y: 8, w: 16, h: 15 },
    },
    sp: {
      prev: { x: 8, y: 27, w: 12, h: 16 },
      play: { x: 21, y: 27, w: 16, h: 16 },
      next: { x: 38, y: 27, w: 12, h: 16 },
      seek: { x: 52, y: 27, w: 86, h: 16 },
      vol: { x: 140, y: 27, w: 49, h: 16 },
    },
    tm: {
      play: { x: 11, y: 27, w: 16, h: 16 },
      reset: { x: 31, y: 27, w: 15, h: 16 },
      minus5: { x: 50, y: 27, w: 24, h: 16 },
      plus5: { x: 78, y: 27, w: 24, h: 16 },
    },
  };

  /* Disposición interna de la isla expandida (coordenadas del lienzo). */
  const LAY = {
    vinyl: { cx: 19, cy: 15, r: 7 },
    title: { x0: 31, x1: 169, y: 9, underlineY: 21 },
    eq: { x: 172, y: 21, maxH: 10 },
    play: { cx: 19, cy: 35, r: 7 },
    seek: { x0: 36, x1: 136, y: 35 },
    vol: { ticksX: 159, ticks: 10, step: 3, tickW: 2, y: 35 },
    amb: { cx: 149, cy: 15 },
    mode: { cx: 165, cy: 15 },
    spotify: { cx: 181, cy: 15 },
    spPlay: { cx: 29, cy: 35, r: 7 },
    spPrev: { cx: 14, cy: 35 },
    spNext: { cx: 44, cy: 35 },
    spSeek: { x0: 54, x1: 136, y: 35 },
  };

  /* Horquillas de foco de la isla abierta (coordenadas del lienzo). */
  const FOCUS = {
    play: { x: 10, y: 27, w: 19, h: 17 },
    seek: { x: 33, y: 28, w: 106, h: 15 },
    vol: { x: 141, y: 28, w: 48, h: 15 },
    amb: { x: 142, y: 8, w: 14, h: 15 },
    mode: { x: 158, y: 8, w: 14, h: 15 },
    spotify: { x: 173, y: 8, w: 16, h: 15 },
    prev: { x: 8, y: 28, w: 12, h: 15 },
    next: { x: 38, y: 28, w: 12, h: 15 },
    tmPlay: { x: 10, y: 27, w: 18, h: 17 },
    tmReset: { x: 31, y: 28, w: 15, h: 15 },
    tmMinus5: { x: 50, y: 28, w: 24, h: 15 },
    tmPlus5: { x: 78, y: 28, w: 24, h: 15 },
  };

  /* ---------- paletas de la isla (día / atardecer / noche) ---------- */
  const PAL_DAY = {
    bark: '#4a3420', barkLit: '#90683a', barkHi: '#6b4a2a', panel: '#201811', panelLo: '#17110c', panelHi: '#2c2117',
    cream: '#f7ecd2', dim: '#a8987d', accent: '#ffcf73', accentDim: '#7a5f36',
    moss: '#5f8238', mossHi: '#a4c85c', groove: '#120e0a', shadow: '#05070a',
    vinyl: '#171c27', vinylLo: '#0c1018', vinylHi: '#42536b', label: '#e8b45a', labelLo: '#a87834',
  };
  const PAL_DUSK = {
    bark: '#3f2a1c', barkLit: '#a06434', barkHi: '#704524', panel: '#1d1410', panelLo: '#140e0b', panelHi: '#2a1c14',
    cream: '#ffe9c8', dim: '#c09a7c', accent: '#ffb865', accentDim: '#7c5432',
    moss: '#667f38', mossHi: '#b0c866', groove: '#140d09', shadow: '#060509',
    vinyl: '#191620', vinylLo: '#0d0b12', vinylHi: '#503d4e', label: '#f0b45a', labelLo: '#a87834',
  };
  const PAL_NIGHT = {
    bark: '#232b30', barkLit: '#6b5d42', barkHi: '#3c4a4d', panel: '#0f1920', panelLo: '#0a1217', panelHi: '#18262d',
    cream: '#f1f0e2', dim: '#9cadb0', accent: '#ffd98a', accentDim: '#8a774a',
    moss: '#4f8175', mossHi: '#9bd5bd', groove: '#070d13', shadow: '#020507',
    vinyl: '#101a26', vinylLo: '#070d15', vinylHi: '#48607c', label: '#f2c97a', labelLo: '#a07f47',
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

    const radioMod = R.radio && Array.isArray(R.radio.CHANNELS) ? R.radio : null;
    const playlist = radioMod
      ? TRACKS.concat(radioMod.CHANNELS.map((ch) => ({
          id: ch.id,
          title: ch.title,
          artist: ch.artist,
          label: ch.label,
          src: '',
          synth: true,
          available: true,
        })))
      : TRACKS;

    let trackIdx = 0;
    let playing = false;
    let fade = 0;
    let fadeTarget = 0;
    let fadeDur = FADE_IN;
    let pauseAfterFade = false;
    let broken = false;
    let track = playlist[trackIdx];
    const availCount = playlist.filter((t) => t.available).length;

    let volume = DEFAULT_VOLUME;
    let savedTime = 0;
    let lastSaved = 0;
    let lastSaveT = 0;
    let duration = 0;
    let curTime = 0;
    let seeking = false;
    let seekPreview = -1;
    let dragging = false;
    let dragCtl = null;
    let spin = 0;
    let level = 0;
    let react = 0;
    const bands = [0, 0, 0, 0];
    const peaks = [0, 0, 0, 0];
    const peakHold = [0, 0, 0, 0];
    let armAngle = 0; // brazo del tocadiscos (0 = reposo, 1 = sobre el vinilo)
    let textCache = new Map();
    let fontsCleared = false;

    let audio = null;
    let actx = null;
    let analyser = null;
    let freqData = null;
    let analyserTried = false;

    const spMod = R.spotify && typeof R.spotify.getState === 'function' ? R.spotify : null;
    let spState = spMod ? spMod.getState() : null;
    let spUnsub = null;
    let spNotice = '';
    let spNoticeUntil = 0;
    function spConnected() {
      return !!(spMod && spState && spState.connected);
    }

    const tmMod = R.cronometro && typeof R.cronometro.getState === 'function' ? R.cronometro : null;
    let tmState = tmMod ? tmMod.getState() : null;
    let tmUnsub = null;
    let mode = 'music'; // 'music' | 'timer'
    function tmActive() {
      return !!(tmMod && tmState && (tmState.running || tmState.ringing));
    }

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

    /* Solo el foco de teclado pinta horquillas; un clic con ratón o toque no
       debe dejar el control "enfocado" a ojos del usuario. */
    function focusVisible(el) {
      try {
        return !el.matches || el.matches(':focus-visible');
      } catch (e) {
        return true;
      }
    }

    function mkBtn(ctl, label) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'isla__btn';
      b.dataset.ctl = ctl;
      b.setAttribute('aria-label', label);
      b.addEventListener('focus', () => {
        if (focusVisible(b)) focusCtl = ctl;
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
        if (focusVisible(inp)) focusCtl = ctl;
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

    const btnSpotify = spMod ? mkBtn('spotify', 'Conectar cuenta de Spotify') : null;
    const hasSkip = !!(spMod || radioMod);
    const btnPrev = hasSkip ? mkBtn('prev', 'Canal o canción anterior') : null;
    const btnNext = hasSkip ? mkBtn('next', 'Siguiente canal o canción') : null;

    const btnMode = tmMod ? mkBtn('mode', 'Cambiar a cronómetro de estudio') : null;
    const btnAmb = tmMod ? mkBtn('amb', 'Silenciar o activar sonido del bosque') : null;
    const btnTmPlay = tmMod ? mkBtn('tmPlay', 'Iniciar cronómetro de estudio') : null;
    const btnTmReset = tmMod ? mkBtn('tmReset', 'Reiniciar cronómetro') : null;
    const btnTmMinus5 = tmMod ? mkBtn('tmMinus5', 'Restar 5 minutos') : null;
    const btnTmPlus5 = tmMod ? mkBtn('tmPlus5', 'Añadir 5 minutos') : null;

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
      if (spConnected()) {
        const label = spState.title ? '«' + spState.title + '»' + (spState.artist ? ' de ' + spState.artist : '') : 'Spotify';
        btnPlay.setAttribute('aria-label', playing ? 'Pausar ' + label : 'Reproducir ' + label);
        btnPlay.setAttribute('aria-disabled', 'false');
        rngSeek.disabled = !(duration > 0);
        hit.classList.remove('has-error');
        if (btnSpotify) btnSpotify.setAttribute('aria-label', 'Desconectar cuenta de Spotify');
        return;
      }
      const name = '«' + track.title + '» de ' + track.artist;
      btnPlay.setAttribute('aria-label', broken ? 'Audio no disponible: ' + name : playing ? 'Pausar ' + name : 'Reproducir ' + name);
      btnPlay.setAttribute('aria-disabled', broken ? 'true' : 'false');
      rngSeek.disabled = broken;
      hit.classList.toggle('has-error', broken);
      if (btnSpotify) btnSpotify.setAttribute('aria-label', 'Conectar cuenta de Spotify');
    }

    function syncFromSpotify(nextSp) {
      const wasConn = spConnected();
      spState = nextSp || (spMod ? spMod.getState() : null);
      const isConn = spConnected();
      if (isConn) {
        if (!wasConn && audio && !audio.paused) {
          try {
            audio.pause();
          } catch (e) {
            /* nada */
          }
        }
        playing = !!spState.playing;
        fade = playing ? 1 : 0;
        fadeTarget = fade;
        pauseAfterFade = false;
        if (!seeking && !dragging) {
          curTime = spState.position || 0;
          duration = spState.duration || 0;
          if (typeof spState.volume === 'number' && isFinite(spState.volume)) {
            volume = clamp01(spState.volume);
            rngVol.value = String(volume);
          }
        }
        if (spState.error) {
          spNotice = spState.error;
          spNoticeUntil = performance.now() + 4500;
          srStatus.textContent = spState.error;
        }
      } else if (wasConn) {
        playing = false;
        fade = 0;
        fadeTarget = 0;
        curTime = audio && isFinite(audio.currentTime) ? audio.currentTime : savedTime;
        duration = audio && isFinite(audio.duration) ? audio.duration : 0;
      }
      updatePlayLabel();
      applyMode();
    }

    function doPlay() {
      if (spConnected()) {
        if (radioMod) radioMod.stop();
        playing = true;
        fade = 1;
        fadeTarget = 1;
        spMod.play();
        updatePlayLabel();
        bump();
        return;
      }
      if (track.synth && radioMod) {
        if (audio && !audio.paused) {
          try { audio.pause(); } catch (e) { /* nada */ }
        }
        broken = false;
        playing = true;
        fade = 1;
        fadeTarget = 1;
        pauseAfterFade = false;
        duration = 0;
        curTime = 0;
        radioMod.play(track.id, volume);
        updatePlayLabel();
        bump();
        return;
      }
      if (radioMod) radioMod.stop();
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
      if (spConnected()) {
        playing = false;
        fade = 0;
        fadeTarget = 0;
        spMod.pause();
        updatePlayLabel();
        bump();
        return;
      }
      if (track.synth && radioMod) {
        playing = false;
        fade = 0;
        fadeTarget = 0;
        pauseAfterFade = false;
        radioMod.stop();
        updatePlayLabel();
        bump();
        return;
      }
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
      if (spConnected()) {
        if (duration > 0) {
          curTime = f * duration;
          spMod.seek(curTime);
        }
        return;
      }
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
    if (btnSpotify) {
      btnSpotify.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (spConnected()) {
          spMod.disconnect();
          srStatus.textContent = 'Spotify desconectado. Volviendo al audio del bosque.';
          return;
        }
        Promise.resolve(spMod.connect()).then((res) => {
          if (res && res.ok === false && res.reason === 'missing_client_id') {
            spNotice = 'Falta Client ID en spotify.js';
            spNoticeUntil = performance.now() + 4500;
            srStatus.textContent = 'Configura tu Client ID de Spotify en spotify.js para conectar tu cuenta.';
          }
        });
      });
    }
    function switchChannel(dir) {
      if (playlist.length <= 1) return;
      const wasPlaying = playing;
      if (radioMod) radioMod.stop();
      if (audio && !audio.paused) {
        try { audio.pause(); } catch (e) { /* nada */ }
      }
      trackIdx = (trackIdx + dir + playlist.length) % playlist.length;
      track = playlist[trackIdx];
      broken = false;
      curTime = 0;
      duration = track.synth ? 0 : (audio && isFinite(audio.duration) ? audio.duration : 0);
      playing = false;
      fade = 0;
      fadeTarget = 0;
      updatePlayLabel();
      srStatus.textContent = 'Canal: ' + track.label;
      if (wasPlaying) doPlay();
    }
    if (btnPrev) {
      btnPrev.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (spConnected()) spMod.previous();
        else switchChannel(-1);
      });
    }
    if (btnNext) {
      btnNext.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (spConnected()) spMod.next();
        else switchChannel(1);
      });
    }
    function updateTimerLabels() {
      if (!tmMod || !tmState) return;
      if (btnMode) {
        btnMode.setAttribute('aria-label', mode === 'timer' ? 'Volver a música' : 'Abrir cronómetro de estudio');
      }
      if (btnTmPlay) {
        btnTmPlay.setAttribute(
          'aria-label',
          tmState.ringing ? 'Detener alarma del cronómetro' : tmState.running ? 'Pausar cronómetro' : 'Iniciar cronómetro'
        );
      }
    }
    function syncFromTimer(nextTm) {
      const wasRinging = !!(tmState && tmState.ringing);
      tmState = nextTm || (tmMod ? tmMod.getState() : null);
      if (tmState && tmState.ringing && !wasRinging) {
        mode = 'timer';
        expand();
        srStatus.textContent = '¡Tiempo de estudio completado! Alarma sonando.';
      }
      updateTimerLabels();
      applyMode();
    }
    if (btnMode) {
      btnMode.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        mode = mode === 'timer' ? 'music' : 'timer';
        updateTimerLabels();
        applyMode();
      });
    }
    if (btnTmPlay) {
      btnTmPlay.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (tmMod) tmMod.toggle();
      });
    }
    if (btnTmReset) {
      btnTmReset.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (tmMod) tmMod.reset();
      });
    }
    if (btnTmMinus5) {
      btnTmMinus5.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (tmMod) tmMod.addMinutes(-5);
      });
    }
    if (btnTmPlus5) {
      btnTmPlus5.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (tmMod) tmMod.addMinutes(5);
      });
    }
    if (btnAmb) {
      btnAmb.addEventListener('click', (e) => {
        e.preventDefault();
        bump();
        if (R.ambiente && typeof R.ambiente.setMuted === 'function' && typeof R.ambiente.isMuted === 'function') {
          const nextMute = !R.ambiente.isMuted();
          R.ambiente.setMuted(nextMute);
          btnAmb.setAttribute('aria-label', nextMute ? 'Activar sonido del bosque' : 'Silenciar sonido del bosque');
          srStatus.textContent = nextMute ? 'Sonido del bosque silenciado.' : 'Sonido del bosque activado.';
        }
      });
    }
    function doPlayOrPause() {
      toggle();
    }
    function beginDrag(ctl) {
      dragging = true;
      dragCtl = ctl;
      if (ctl === 'seek') seeking = true;
      bump();
    }
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      dragCtl = null;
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
      if (spConnected()) spMod.setVolume(volume);
      else if (track.synth && radioMod) radioMod.setVolume(volume);
      else if (audio) audio.volume = clamp01(volume * (fade * fade * (3 - 2 * fade)));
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
    function showSkipControls() {
      return spConnected() || (!!radioMod && playlist.length > 1);
    }

    function applyMode() {
      const ready = controlsReady();
      const timerView = ready && tmMod && mode === 'timer';
      const musicView = ready && !timerView;
      const skipOn = musicView && showSkipControls();
      lastReady = ready;
      hit.classList.toggle('is-open', expanded);
      btnPlay.hidden = timerView;
      btnPlay.tabIndex = timerView ? -1 : 0;
      btnPlay.style.pointerEvents = timerView ? 'none' : 'auto';
      rngSeek.hidden = !musicView;
      rngVol.hidden = !musicView;
      rngSeek.tabIndex = musicView ? 0 : -1;
      rngVol.tabIndex = musicView ? 0 : -1;
      rngSeek.style.pointerEvents = musicView ? 'auto' : 'none';
      rngVol.style.pointerEvents = musicView ? 'auto' : 'none';
      if (btnSpotify) {
        btnSpotify.hidden = !ready;
        btnSpotify.tabIndex = ready ? 0 : -1;
        btnSpotify.style.pointerEvents = ready ? 'auto' : 'none';
      }
      if (btnPrev) {
        btnPrev.hidden = !skipOn;
        btnPrev.tabIndex = skipOn ? 0 : -1;
        btnPrev.style.pointerEvents = skipOn ? 'auto' : 'none';
      }
      if (btnNext) {
        btnNext.hidden = !skipOn;
        btnNext.tabIndex = skipOn ? 0 : -1;
        btnNext.style.pointerEvents = skipOn ? 'auto' : 'none';
      }
      if (btnMode) {
        btnMode.hidden = !ready;
        btnMode.tabIndex = ready ? 0 : -1;
        btnMode.style.pointerEvents = ready ? 'auto' : 'none';
      }
      if (btnAmb) {
        const showAmb = ready && !!(R.ambiente && typeof R.ambiente.isMuted === 'function');
        btnAmb.hidden = !showAmb;
        btnAmb.tabIndex = showAmb ? 0 : -1;
        btnAmb.style.pointerEvents = showAmb ? 'auto' : 'none';
      }
      const tmBtns = [btnTmPlay, btnTmReset, btnTmMinus5, btnTmPlus5];
      for (let i = 0; i < tmBtns.length; i++) {
        const b = tmBtns[i];
        if (!b) continue;
        b.hidden = !timerView;
        b.tabIndex = timerView ? 0 : -1;
        b.style.pointerEvents = timerView ? 'auto' : 'none';
      }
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
      const spOn = showSkipControls();
      const playBox = local(mixRect(BOX.rest.play, spOn ? BOX.sp.play : BOX.exp.play, false));
      const seekBox = local(spOn ? BOX.sp.seek : BOX.exp.seek);
      const volBox = local(BOX.exp.vol);
      const spBtnBox = btnSpotify ? local(BOX.exp.spotify) : null;
      const prevBox = btnPrev ? local(BOX.sp.prev) : null;
      const nextBox = btnNext ? local(BOX.sp.next) : null;

      if (controlsReady()) {
        const lo = -hx;
        const hi = CW * s - hx;
        const avail = hi - lo;
        // 2 px de holgura entre áreas: el redondeo subpíxel del navegador
        // volvería a tocarlas si se colocan a hueso.
        let gap = 2;
        if (!spOn) {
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
        } else {
          prevBox.x = Math.max(lo, prevBox.x);
          playBox.x = Math.max(prevBox.x + prevBox.w + gap, playBox.x);
          nextBox.x = Math.max(playBox.x + playBox.w + gap, nextBox.x);
          seekBox.x = Math.max(nextBox.x + nextBox.w + gap, seekBox.x);
          if (volBox.x + volBox.w > hi) volBox.x = hi - volBox.w;
          const maxSeekW = Math.max(20, volBox.x - gap - seekBox.x);
          if (seekBox.w > maxSeekW) seekBox.w = maxSeekW;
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
      if (btnSpotify && spBtnBox) place(btnSpotify, spBtnBox);
      if (btnPrev && prevBox) place(btnPrev, prevBox);
      if (btnNext && nextBox) place(btnNext, nextBox);
      if (btnMode) place(btnMode, local(BOX.exp.mode));
      if (btnAmb) place(btnAmb, local(BOX.exp.amb));
      if (btnTmPlay) place(btnTmPlay, local(BOX.tm.play));
      if (btnTmReset) place(btnTmReset, local(BOX.tm.reset));
      if (btnTmMinus5) place(btnTmMinus5, local(BOX.tm.minus5));
      if (btnTmPlus5) place(btnTmPlus5, local(BOX.tm.plus5));
      if (!(tmMod && mode === 'timer' && controlsReady())) btnPlay.style.pointerEvents = 'auto';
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
      // No se recoge mientras el puntero esté encima, haya un arrastre activo,
      // suene la alarma del cronómetro o el foco de teclado viva dentro.
      if (dragging || hoverInside || keyboardCtl() || (tmState && tmState.ringing)) return;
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
      // Si la alarma está sonando, tocar la isla la silencia al instante
      if (tmMod && tmState && tmState.ringing) {
        tmMod.stopAlarm();
      }
      // En táctil el hover es pegajoso y puede suprimir el pointerenter tras
      // un colapso por inactividad: el toque siempre debe poder reabrir.
      if (!expanded) {
        if (tmActive()) mode = 'timer';
        expand();
      }
    });
    /* Si el pulsado empieza sobre la cápsula en reposo justo mientras se abre,
       se resuelve aquí antes de que el surco u otro control lo reciba. */
    function restZone(e) {
      if (!expanded || performance.now() - expandedAt > TAP_GRACE) return null;
      // Si el clic ya cae sobre un rango visible (listo), es suyo: la gracia
      // solo protege los clics que van al hit o al botón que aún se desplaza.
      if (
        e.target === rngSeek ||
        e.target === rngVol ||
        e.target === btnSpotify ||
        e.target === btnPrev ||
        e.target === btnNext ||
        e.target === btnMode ||
        e.target === btnAmb ||
        e.target === btnTmPlay ||
        e.target === btnTmReset ||
        e.target === btnTmMinus5 ||
        e.target === btnTmPlus5
      ) return null;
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
    if (spMod) {
      spUnsub = spMod.onChange(syncFromSpotify);
      Promise.resolve(spMod.init()).then((st) => syncFromSpotify(st));
    }
    if (tmMod) {
      tmUnsub = tmMod.onChange(syncFromTimer);
      syncFromTimer(tmMod.init());
    }

    /* ---------- fuente pixel-art 1-bit hecha a mano (4×6 / 5×6) ----------
       Dibuja cada carácter píxel a píxel sin depender del suavizado del
       navegador ni de la carga de fuentes externas: siempre nítida y legible. */
    const GLYPHS = {
      ' ': ['..', '..', '..', '..', '..', '..'],
      '·': ['..', '..', '.#', '.#', '..', '..'],
      '.': ['..', '..', '..', '..', '..', '.#'],
      ',': ['..', '..', '..', '..', '.#', '#.'],
      "'": ['.#', '.#', '..', '..', '..', '..'],
      '!': ['.#', '.#', '.#', '.#', '..', '.#'],
      '?': ['.##.', '#..#', '..#.', '.#..', '....', '.#..'],
      '(': ['.#', '#.', '#.', '#.', '#.', '.#'],
      ')': ['#.', '.#', '.#', '.#', '.#', '#.'],
      '&': ['.##.', '#..#', '.##.', '#.#.', '#..#', '.###'],
      '+': ['...', '.#.', '###', '.#.', '...', '...'],
      ':': ['..', '.#', '..', '..', '.#', '..'],
      '-': ['...', '...', '###', '...', '...', '...'],
      '/': ['..#', '..#', '.#.', '.#.', '#..', '#..'],
      '0': ['.##.', '#..#', '#..#', '#..#', '#..#', '.##.'],
      '1': ['.#.', '##.', '.#.', '.#.', '.#.', '###'],
      '2': ['.##.', '#..#', '..#.', '.#..', '#...', '####'],
      '3': ['###.', '...#', '.##.', '...#', '...#', '###.'],
      '4': ['#..#', '#..#', '####', '...#', '...#', '...#'],
      '5': ['####', '#...', '###.', '...#', '...#', '###.'],
      '6': ['.##.', '#...', '###.', '#..#', '#..#', '.##.'],
      '7': ['####', '...#', '..#.', '.#..', '.#..', '.#..'],
      '8': ['.##.', '#..#', '.##.', '#..#', '#..#', '.##.'],
      '9': ['.##.', '#..#', '.###', '...#', '..#.', '##..'],
      A: ['.##.', '#..#', '####', '#..#', '#..#', '#..#'],
      B: ['###.', '#..#', '###.', '#..#', '#..#', '###.'],
      C: ['.###', '#...', '#...', '#...', '#...', '.###'],
      D: ['###.', '#..#', '#..#', '#..#', '#..#', '###.'],
      E: ['####', '#...', '###.', '#...', '#...', '####'],
      F: ['####', '#...', '###.', '#...', '#...', '#...'],
      G: ['.###', '#...', '#.##', '#..#', '#..#', '.###'],
      H: ['#..#', '#..#', '####', '#..#', '#..#', '#..#'],
      I: ['###', '.#.', '.#.', '.#.', '.#.', '###'],
      J: ['..##', '...#', '...#', '#..#', '#..#', '.##.'],
      K: ['#..#', '#.#.', '##..', '#.#.', '#..#', '#..#'],
      L: ['#...', '#...', '#...', '#...', '#...', '####'],
      M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#'],
      N: ['#..#', '##.#', '####', '#.##', '#..#', '#..#'],
      O: ['.##.', '#..#', '#..#', '#..#', '#..#', '.##.'],
      P: ['###.', '#..#', '###.', '#...', '#...', '#...'],
      Q: ['.##.', '#..#', '#..#', '#..#', '#.##', '.###'],
      R: ['###.', '#..#', '###.', '#.#.', '#..#', '#..#'],
      S: ['.###', '#...', '.##.', '...#', '...#', '###.'],
      T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..'],
      U: ['#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
      V: ['#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
      W: ['#...#', '#...#', '#...#', '#.#.#', '##.##', '#...#'],
      X: ['#..#', '#..#', '.##.', '.##.', '#..#', '#..#'],
      Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
      Z: ['####', '...#', '..#.', '.#..', '#...', '####'],
      a: ['....', '....', '.##.', '#..#', '#..#', '.###'],
      b: ['#...', '#...', '###.', '#..#', '#..#', '###.'],
      c: ['....', '....', '.###', '#...', '#...', '.###'],
      d: ['...#', '...#', '.###', '#..#', '#..#', '.###'],
      e: ['....', '....', '.##.', '####', '#...', '.###'],
      f: ['..##', '.#..', '###.', '.#..', '.#..', '.#..'],
      g: ['....', '....', '.###', '#..#', '.###', '..#.'],
      h: ['#...', '#...', '###.', '#..#', '#..#', '#..#'],
      i: ['.#', '..', '##', '.#', '.#', '.#'],
      j: ['..#', '...', '..#', '..#', '#.#', '.#.'],
      k: ['#...', '#...', '#.#.', '##..', '#.#.', '#..#'],
      l: ['##', '.#', '.#', '.#', '.#', '.#'],
      m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#'],
      n: ['....', '....', '###.', '#..#', '#..#', '#..#'],
      o: ['....', '....', '.##.', '#..#', '#..#', '.##.'],
      p: ['....', '....', '###.', '#..#', '###.', '#...'],
      q: ['....', '....', '.###', '#..#', '.###', '...#'],
      r: ['...', '...', '#.#', '##.', '#..', '#..'],
      s: ['....', '....', '.###', '##..', '..##', '###.'],
      t: ['.#.', '###', '.#.', '.#.', '.#.', '..#'],
      u: ['....', '....', '#..#', '#..#', '#..#', '.###'],
      v: ['...', '...', '#.#', '#.#', '#.#', '.#.'],
      w: ['.....', '.....', '#...#', '#.#.#', '#.#.#', '.#.#.'],
      x: ['...', '...', '#.#', '.#.', '.#.', '#.#'],
      y: ['....', '....', '#..#', '#..#', '.###', '..#.'],
      z: ['....', '....', '####', '..#.', '.#..', '####'],
    };

    const ACCENTS = {
      á: 'a', à: 'a', ä: 'a', â: 'a', ã: 'a', Á: 'A', À: 'A', Ä: 'A', Â: 'A',
      é: 'e', è: 'e', ë: 'e', ê: 'e', É: 'E', È: 'E', Ë: 'E', Ê: 'E',
      í: 'i', ì: 'i', ï: 'i', î: 'i', Í: 'I', Ì: 'I', Ï: 'I', Î: 'I',
      ó: 'o', ò: 'o', ö: 'o', ô: 'o', õ: 'o', Ó: 'O', Ò: 'O', Ö: 'O', Ô: 'O',
      ú: 'u', ù: 'u', ü: 'u', û: 'u', Ú: 'U', Ù: 'U', Ü: 'U', Û: 'U',
      ñ: 'n', Ñ: 'N', ç: 'c', Ç: 'C', '—': '-', '–': '-', '’': "'", '‘': "'",
    };

    function glyphOf(ch) {
      const n = ACCENTS[ch] || ch;
      return GLYPHS[n] || GLYPHS[n.toUpperCase()] || GLYPHS[' '];
    }

    function pixelText(text, color) {
      const key = text + '|' + color;
      let c = textCache.get(key);
      if (c) return c;
      const pad = 2;
      const glyphs = [];
      let tw = 0;
      for (let i = 0; i < text.length; i++) {
        const g = glyphOf(text.charAt(i));
        glyphs.push(g);
        tw += g[0].length + (i < text.length - 1 ? 1 : 0);
      }
      const off = document.createElement('canvas');
      off.width = Math.max(1, tw) + pad * 2;
      off.height = 10;
      const mctx = off.getContext('2d');
      mctx.fillStyle = color;
      let cx = pad;
      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        const gw = g[0].length;
        for (let r = 0; r < g.length; r++) {
          const row = g[r];
          for (let col = 0; col < gw; col++) {
            if (row.charAt(col) === '#') {
              mctx.fillRect(cx + col, 2 + r, 1, 1);
            }
          }
        }
        cx += gw + 1;
      }
      c = { canvas: off, w: Math.max(1, tw), h: 10, pad };
      if (textCache.size >= 28) textCache.clear();
      textCache.set(key, c);
      return c;
    }

    /* Micro-dígitos 3×5 para mostrar tiempo transcurrido/total al expandir */
    const MINI = {
      '0': ['###', '#.#', '#.#', '#.#', '###'],
      '1': ['.#.', '##.', '.#.', '.#.', '###'],
      '2': ['###', '..#', '###', '#..', '###'],
      '3': ['###', '..#', '###', '..#', '###'],
      '4': ['#.#', '#.#', '###', '..#', '..#'],
      '5': ['###', '#..', '###', '..#', '###'],
      '6': ['###', '#..', '###', '#.#', '###'],
      '7': ['###', '..#', '..#', '.#.', '.#.'],
      '8': ['###', '#.#', '###', '#.#', '###'],
      '9': ['###', '#.#', '###', '..#', '###'],
      ':': ['.', '#', '.', '#', '.'],
      '/': ['..#', '..#', '.#.', '#..', '#..'],
      ' ': ['.', '.', '.', '.', '.'],
    };

    function drawMiniText(c, text, x, y, color) {
      c.fillStyle = color;
      let cx = Math.round(x);
      const cy = Math.round(y);
      for (let i = 0; i < text.length; i++) {
        const g = MINI[text.charAt(i)] || MINI[' '];
        const gw = g[0].length;
        for (let r = 0; r < g.length; r++) {
          for (let col = 0; col < gw; col++) {
            if (g[r].charAt(col) === '#') c.fillRect(cx + col, cy + r, 1, 1);
          }
        }
        cx += gw + 1;
      }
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

    /* Recorte con la misma silueta escalonada de las cápsulas: el contenido
       expandido no asoma por las esquinas mientras el marco crece o se recoge. */
    function clipCapsule(c, x, y, w, h) {
      if (w <= 0 || h <= 0) return;
      const r = Math.min(3, Math.floor(h / 2), Math.floor(w / 2));
      c.beginPath();
      for (let row = 0; row < h; row++) {
        let cut = 0;
        if (row < r) cut = r - row;
        else if (row >= h - r) cut = row - (h - r - 1);
        const run = w - cut * 2;
        if (run > 0) c.rect(x + cut, y + row, run, 1);
      }
      c.clip();
    }

    function plot(c, x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(Math.round(x), Math.round(y), w || 1, h || 1);
    }

    function fillCircle(c, cx, cy, r, color) {
      c.fillStyle = color;
      for (let dy = -r; dy <= r; dy++) {
        const span = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
        if (span <= 0 && dy !== 0) continue;
        c.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
      }
    }

    /* Píldora de 5×7 px con las esquinas de 1 px comidas (tirador del surco). */
    function fillKnob(c, x, y, color) {
      c.fillStyle = color;
      c.fillRect(x + 1, y, 3, 1);
      c.fillRect(x, y + 1, 5, 5);
      c.fillRect(x + 1, y + 6, 3, 1);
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

    function drawSkip(c, cx, cy, dir, color) {
      c.fillStyle = color;
      if (dir < 0) {
        // anterior: |<
        c.fillRect(cx - 3, cy - 2, 1, 5);
        c.fillRect(cx - 1, cy, 1, 1);
        c.fillRect(cx, cy - 1, 1, 3);
        c.fillRect(cx + 1, cy - 2, 1, 5);
      } else {
        // siguiente: >|
        c.fillRect(cx - 2, cy - 2, 1, 5);
        c.fillRect(cx - 1, cy - 1, 1, 3);
        c.fillRect(cx, cy, 1, 1);
        c.fillRect(cx + 2, cy - 2, 1, 5);
      }
    }

    function drawClockIcon(c, cx, cy, color, handColor) {
      drawRing(c, cx, cy, 4, color);
      plot(c, cx, cy - 6, 3, 1, color);
      plot(c, cx - 1, cy - 6, 3, 1, color);
      c.fillStyle = handColor || color;
      c.fillRect(cx, cy - 2, 1, 3);
      c.fillRect(cx, cy, 3, 1);
    }

    function drawNoteIcon(c, cx, cy, color) {
      c.fillStyle = color;
      c.fillRect(cx - 2, cy + 1, 2, 2);
      c.fillRect(cx - 1, cy - 3, 1, 5);
      c.fillRect(cx - 1, cy - 3, 4, 1);
      c.fillRect(cx + 2, cy - 3, 1, 4);
      c.fillRect(cx + 1, cy, 2, 2);
    }

    function drawResetIcon(c, cx, cy, color) {
      drawArc(c, cx, cy, 4, -Math.PI * 0.7, Math.PI * 0.85, color);
      c.fillStyle = color;
      c.fillRect(cx - 4, cy - 3, 2, 1);
      c.fillRect(cx - 4, cy - 2, 1, 2);
    }

    function drawPillBtn(c, box, label, hot, accentCol) {
      const bg = hot ? pal.panelHi : pal.panelLo;
      const border = hot ? pal.cream : accentCol || pal.barkLit;
      fillCapsule(c, box.x, box.y + 1, box.w, box.h - 2, border, 0);
      fillCapsule(c, box.x + 1, box.y + 2, box.w - 2, box.h - 4, bg, 0);
      const tx = pixelText(label, hot ? pal.cream : accentCol || pal.cream);
      const dx = Math.round(box.x + (box.w - tx.w) / 2);
      const dy = Math.round(box.y + 3);
      c.drawImage(tx.canvas, dx - tx.pad, dy);
    }

    function drawLeafIcon(c, cx, cy, muted, color) {
      c.fillStyle = color;
      c.fillRect(cx - 2, cy - 2, 4, 1);
      c.fillRect(cx - 3, cy - 1, 6, 2);
      c.fillRect(cx - 2, cy + 1, 4, 1);
      c.fillRect(cx - 1, cy + 2, 2, 1);
      c.fillRect(cx - 3, cy + 2, 2, 1);
      if (muted) {
        c.fillStyle = pal.panel;
        for (let i = -3; i <= 3; i++) c.fillRect(cx + i, cy + i, 1, 1);
        c.fillStyle = '#ff9b73';
        for (let i = -2; i <= 2; i++) c.fillRect(cx + i, cy + i, 1, 1);
      }
    }

    function drawSpotifyBadge(c, cx, cy, connected, hot) {
      const connecting = !!(spState && spState.connecting);
      const bg = connected ? '#1ed760' : hot ? '#1ed760' : '#1db954';
      const ring = hot ? pal.cream : connecting ? pal.accent : connected ? '#a8f5c2' : '#0f5c2a';
      const wave = '#09150d';
      drawRing(c, cx, cy, 5, ring);
      fillCircle(c, cx, cy, 4, bg);
      // tres ondas características en pixel-art
      c.fillStyle = wave;
      c.fillRect(cx - 2, cy - 2, 5, 1);
      c.fillRect(cx - 2, cy, 4, 1);
      c.fillRect(cx - 1, cy + 2, 3, 1);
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
      const restAlpha = stepAlpha((0.7 - openT) / 0.2);
      const expAlpha = stepAlpha((openT - 0.7) / 0.3);
      const playCol = broken ? pal.dim : playing ? pal.accent : pal.cream;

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

      /* brillo vivo recorriendo el borde superior cuando suena música */
      if (playing && !reduced && !broken) {
        const span = Math.max(8, rect.w - 14);
        const gx = rect.x + 7 + Math.floor(((t * 22) % span + span) % span);
        plot(c, gx, rect.y + 2, 3, 1, pal.accent);
        plot(c, gx + 1, rect.y + 1, 1, 1, pal.cream);
      }

      /* micro-notas musicales pixel-art flotando suavemente al reproducir */
      if (playing && !reduced && !broken && openT < 0.15) {
        const nt = (t * 0.55) % 1;
        const nx = Math.round(102 + Math.sin(t * 2.4) * 5);
        const ny = Math.round(13 - nt * 9);
        if (ny >= 2 && ny <= 14) {
          c.save();
          c.globalAlpha = Math.sin(nt * Math.PI) * 0.85;
          c.fillStyle = pal.accent;
          c.fillRect(nx, ny, 1, 3);
          c.fillRect(nx + 1, ny, 1, 1);
          c.fillRect(nx - 1, ny + 2, 2, 1);
          c.restore();
        }
      }

      /* brizna de musgo en la esquina superior izquierda */
      const mx = rect.x + 5;
      const my = rect.y;
      plot(c, mx, my - 1, 1, 1, pal.mossHi);
      plot(c, mx + 1, my - 2, 1, 1, pal.mossHi);
      plot(c, mx - 1, my, 2, 1, pal.moss);
      plot(c, mx + 1, my + 1, 1, 1, pal.moss);
      plot(c, rect.x + 2, rect.y + 3, 1, 1, pal.moss);
      if (!reduced && pulse > 0.62) plot(c, mx + 2, my + 1, 1, 1, pal.mossHi);

      /* ornamentos de marco solo en la isla abierta: el reposo queda intacto */
      if (expAlpha > 0) {
        c.save();
        c.globalAlpha = expAlpha;
        // bisel interior: sombra tenue bajo la luz superior del panel
        c.fillStyle = pal.panelLo;
        c.fillRect(rect.x + 5, rect.y + 3, rect.w - 10, 1);
        // vetas de corteza en los cantos superior e inferior: solo con el
        // marco casi completo, para que sus offsets fijos no queden fuera
        // de la cápsula mientras el marco crece o se recoge
        if (rect.w >= 186 && rect.h >= 40) {
          c.fillStyle = pal.barkHi;
          c.fillRect(rect.x + 11, rect.y + 1, 7, 1);
          c.fillRect(rect.x + 34, rect.y + 1, 9, 1);
          c.fillRect(rect.x + 78, rect.y + 1, 11, 1);
          c.fillRect(rect.x + 126, rect.y + 1, 8, 1);
          c.fillRect(rect.x + 152, rect.y + 1, 10, 1);
          c.fillRect(rect.x + 14, rect.y + rect.h - 2, 7, 1);
          c.fillRect(rect.x + 54, rect.y + rect.h - 2, 11, 1);
          c.fillRect(rect.x + 94, rect.y + rect.h - 2, 6, 1);
          c.fillRect(rect.x + 138, rect.y + rect.h - 2, 10, 1);
          c.fillRect(rect.x + 170, rect.y + rect.h - 2, 8, 1);
          c.fillStyle = pal.barkLit;
          c.fillRect(rect.x + 21, rect.y + 1, 3, 1);
          c.fillRect(rect.x + 58, rect.y + 1, 3, 1);
          c.fillRect(rect.x + 103, rect.y + 1, 4, 1);
          c.fillRect(rect.x + 174, rect.y + 1, 4, 1);
          c.fillRect(rect.x + 35, rect.y + rect.h - 2, 3, 1);
          c.fillRect(rect.x + 118, rect.y + rect.h - 2, 4, 1);
          c.fillRect(rect.x + 160, rect.y + rect.h - 2, 3, 1);
        }
        // fibras verticales en los cantos
        c.fillStyle = pal.barkHi;
        c.fillRect(rect.x + 1, rect.y + 9, 1, 6);
        c.fillRect(rect.x + 1, rect.y + 27, 1, 5);
        c.fillRect(rect.x + rect.w - 2, rect.y + 12, 1, 7);
        c.fillRect(rect.x + rect.w - 2, rect.y + 30, 1, 4);
        // musgo extra: brote junto al de reposo y mata en el extremo derecho
        plot(c, rect.x + 10, rect.y - 1, 1, 1, pal.moss);
        plot(c, rect.x + 11, rect.y - 2, 1, 1, pal.moss);
        plot(c, rect.x + 12, rect.y - 1, 1, 1, pal.mossHi);
        plot(c, rect.x + 11, rect.y + 1, 1, 1, pal.moss);
        const rx = rect.x + rect.w - 9;
        plot(c, rx, rect.y - 1, 1, 1, pal.moss);
        plot(c, rx + 1, rect.y - 2, 1, 1, pal.mossHi);
        plot(c, rx + 2, rect.y - 1, 1, 1, pal.moss);
        plot(c, rx + 1, rect.y, 1, 1, pal.moss);
        plot(c, rect.x + rect.w - 7, rect.y + rect.h - 1, 1, 1, pal.moss);
        plot(c, rect.x + rect.w - 6, rect.y + rect.h - 1, 1, 1, pal.mossHi);
        if (!reduced && pulse > 0.62) plot(c, rx + 2, rect.y, 1, 1, pal.mossHi);
        c.restore();
      }

      /* contenido recortado a la cápsula mientras el marco crece */
      c.save();
      c.beginPath();
      c.rect(rect.x, rect.y, rect.w, rect.h);
      c.clip();

      if (restAlpha > 0) {
        c.save();
        c.globalAlpha = restAlpha;
        if (tmActive()) {
          /* ----- reposo con cronómetro activo: cuenta atrás compacta ----- */
          const urgent = tmState.ringing || tmState.remaining <= 60;
          const clockCol = tmState.ringing && !reduced && pulse > 0.5 ? pal.cream : urgent ? '#ff9b73' : pal.accent;
          drawClockIcon(c, 77, 26, clockCol, pal.cream);
          const lbl = tmState.ringing ? 'LISTO!' : tmState.formatted;
          const tx = pixelText(lbl, urgent ? clockCol : pal.cream);
          const txS = pixelText(lbl, pal.shadow);
          const dx = Math.round(86 + Math.max(0, (44 - tx.w) / 2));
          c.drawImage(txS.canvas, dx - txS.pad + 1, 21);
          c.drawImage(tx.canvas, dx - tx.pad, 20);
          // barra fina de progreso del estudio en la base de la cápsula
          const barW = 56;
          c.fillStyle = pal.groove;
          c.fillRect(72, 31, barW, 2);
          c.fillStyle = urgent ? '#ff9b73' : pal.mossHi;
          c.fillRect(72, 31, Math.max(2, Math.round(barW * (1 - tmState.progress))), 2);
        } else {
        /* ----- reposo: cero palabras (solo la canción se rotula al expandir) ----- */
        const pcx = 82;
        const pcy = 26;
        const vcx = 102;
        const vcy = 26;
        // anillo de progreso alrededor del botón (2 px de grosor)
        drawRing(c, pcx, pcy, 9, broken ? pal.groove : pal.accentDim);
        drawRing(c, pcx, pcy, 8, broken ? pal.groove : pal.accentDim);
        if (!broken) {
          drawArc(c, pcx, pcy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, pal.accent);
          drawArc(c, pcx, pcy, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog, pal.accent);
          if (prog < 0.004 && (playing ? true : pulse > 0.4)) {
            plot(c, pcx, pcy - 9, 1, 1, pal.accent);
            plot(c, pcx, pcy - 8, 1, 1, pal.accent);
          }
        }
        drawDisc(c, pcx, pcy, 6, pal.vinyl, pal.vinylLo, pal.vinylHi, 0);
        drawPlayPause(c, pcx, pcy, playing, playCol);
        // vinilo con etiqueta cálida (verde Spotify si está enlazado)
        const vLabel = spConnected() ? '#1db954' : pal.label;
        const vLabelLo = spConnected() ? '#137a37' : pal.labelLo;
        drawDisc(c, vcx, vcy, 7, pal.vinyl, pal.vinylLo, pal.vinylHi, spin, vLabel, vLabelLo);
        // cuatro barritas de ecualizador con tope dorado flotante (peak-hold)
        const restH = [2, 4, 3, 5];
        for (let i = 0; i < 4; i++) {
          const liveH = Math.round(2 + bands[i] * 7);
          const h = broken ? 2 : Math.min(9, Math.max(playing ? 2 : restH[i], liveH));
          const bx = 113 + i * 4;
          const by = 32 - h;
          c.fillStyle = pal.groove;
          c.fillRect(bx, 23, 3, 9);
          c.fillStyle = i === 3 && bands[i] > 0.6 ? pal.accent : broken ? pal.accentDim : pal.mossHi;
          c.fillRect(bx, by, 3, h);
          if (h > 2) {
            c.fillStyle = pal.moss;
            c.fillRect(bx, by + h - 1, 3, 1);
          }
          if (playing && !reduced && !broken) {
            const pkH = Math.min(9, Math.max(h, Math.round(2 + peaks[i] * 7)));
            const py = 32 - pkH;
            c.fillStyle = pal.accent;
            c.fillRect(bx, py, 3, 1);
          }
        }
        // lengüeta de corteza bajo el musgo
        c.fillStyle = pal.barkHi;
        c.fillRect(rect.x + 3, rect.y + rect.h - 4, 2, 1);
        }
        c.restore();
      }

      if (expAlpha > 0) {
        c.save();
        c.globalAlpha = expAlpha;
        // el contenido solo ocupa el interior del panel (borde de 3 px libre)
        clipCapsule(c, rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6);
        /* ----- expandida: modo estudio (cronómetro) o modo música ----- */
        const expHot = (ctl) => playHover(ctl) || focusCtl === ctl || (dragging && dragCtl === ctl);
        const spOn = spConnected();
        const timerView = !!(tmMod && mode === 'timer');

        if (timerView) {
          const urgent = tmState.ringing || (tmState.running && tmState.remaining <= 60);
          const accent = tmState.ringing && !reduced && pulse > 0.5 ? pal.cream : urgent ? '#ff9b73' : pal.accent;
          const hasAmb = !!(btnAmb && R.ambiente && typeof R.ambiente.isMuted === 'function');
          // fila superior: reloj + tiempo grande + ambiente + volver a música + Spotify
          drawClockIcon(c, 18, 15, accent, pal.cream);
          const header = tmState.ringing ? 'TIEMPO! · PARAR' : 'ESTUDIO · ' + tmState.formatted;
          const splitAt = header.indexOf(' · ');
          const tx = pixelText(header, pal.cream);
          const tAvail = (hasAmb ? 138 : spMod ? 152 : 168) - 31;
          const drawX = Math.round(31 + Math.max(0, (tAvail - tx.w) / 2));
          const txS = pixelText(header, pal.shadow);
          c.drawImage(txS.canvas, drawX - txS.pad + 1, LAY.title.y + 1);
          if (splitAt > 0) {
            const txA = pixelText(header.slice(0, splitAt), pal.dim);
            const txB = pixelText(header.slice(splitAt), accent);
            c.drawImage(txA.canvas, drawX - txA.pad, LAY.title.y);
            c.drawImage(txB.canvas, drawX + txA.w + 1 - txB.pad, LAY.title.y);
          } else {
            c.drawImage(tx.canvas, drawX - tx.pad, LAY.title.y);
          }
          c.fillStyle = pal.groove;
          c.fillRect(31, LAY.title.underlineY, tAvail, 1);
          c.fillStyle = urgent ? '#ff9b73' : pal.mossHi;
          c.fillRect(31, LAY.title.underlineY, Math.max(4, Math.round(tAvail * (1 - tmState.progress))), 1);

          // botón ambiente + volver a música + Spotify
          if (hasAmb) {
            const aHot = expHot('amb');
            const aMuted = R.ambiente.isMuted();
            fillCapsule(c, BOX.exp.amb.x, BOX.exp.amb.y + 1, BOX.exp.amb.w, BOX.exp.amb.h - 2, aHot ? pal.cream : aMuted ? pal.barkHi : pal.moss, 0);
            fillCapsule(c, BOX.exp.amb.x + 1, BOX.exp.amb.y + 2, BOX.exp.amb.w - 2, BOX.exp.amb.h - 4, pal.panelLo, 0);
            drawLeafIcon(c, LAY.amb.cx, LAY.amb.cy, aMuted, aHot ? pal.cream : aMuted ? pal.dim : pal.mossHi);
          }
          const mHot = expHot('mode');
          fillCapsule(c, BOX.exp.mode.x, BOX.exp.mode.y + 1, BOX.exp.mode.w, BOX.exp.mode.h - 2, mHot ? pal.cream : pal.barkLit, 0);
          fillCapsule(c, BOX.exp.mode.x + 1, BOX.exp.mode.y + 2, BOX.exp.mode.w - 2, BOX.exp.mode.h - 4, pal.panelLo, 0);
          drawNoteIcon(c, LAY.mode.cx, LAY.mode.cy, mHot ? pal.cream : pal.accent);
          if (spMod) drawSpotifyBadge(c, LAY.spotify.cx, LAY.spotify.cy, spOn, expHot('spotify'));

          // fila inferior: play/pausa, reset, -5, +5 y barra amplia de avance
          const pHot = expHot('tmPlay');
          drawRing(c, 19, 35, 7, pHot ? pal.cream : tmState.ringing ? '#ff9b73' : tmState.running ? pal.accent : pal.accentDim);
          fillCircle(c, 19, 35, 5, pal.groove);
          if (tmState.ringing) {
            c.fillStyle = '#ff9b73';
            c.fillRect(16, 32, 6, 6);
          } else {
            drawPlayPause(c, 19, 35, tmState.running, tmState.running ? pal.accent : pal.cream);
          }
          const rHot = expHot('tmReset');
          drawResetIcon(c, 38, 35, rHot ? pal.cream : pal.dim);
          drawPillBtn(c, BOX.tm.minus5, '-5', expHot('tmMinus5'), pal.dim);
          drawPillBtn(c, BOX.tm.plus5, '+5', expHot('tmPlus5'), pal.accent);

          // indicador visual restante amplio a la derecha
          const bx = 108;
          const bw = 78;
          fillCapsule(c, bx, 34, bw, 5, pal.groove, 0);
          const remW = Math.max(4, Math.round(bw * (1 - tmState.progress)));
          fillCapsule(c, bx, 34, remW, 5, urgent ? '#ff9b73' : tmState.running ? pal.accent : pal.moss, 0);
          drawMiniText(c, fmtTime(tmState.remaining), bx + 2, 27, pal.cream);
          const totStr = fmtTime(tmState.total);
          drawMiniText(c, totStr, bx + bw - totStr.length * 4 + 1, 27, pal.dim);
        } else {
        // fila superior: vinilo girando + brazo de aguja, rótulo nítido y ecualizador
        const vLabel = spOn ? '#1db954' : pal.label;
        const vLabelLo = spOn ? '#137a37' : pal.labelLo;
        drawDisc(c, LAY.vinyl.cx, LAY.vinyl.cy, LAY.vinyl.r, pal.vinyl, pal.vinylLo, pal.vinylHi, spin, vLabel, vLabelLo);
        // Brazo minimalista del tocadiscos: pivota sobre el vinilo al reproducir
        const pivX = LAY.vinyl.cx + 8;
        const pivY = LAY.vinyl.cy - 6;
        plot(c, pivX, pivY, 2, 2, pal.barkLit);
        const tipX = Math.round(pivX - 1 - armAngle * 3);
        const tipY = Math.round(pivY + 5 + armAngle * 2);
        c.fillStyle = pal.dim;
        c.fillRect(Math.round((pivX + tipX) / 2), Math.round((pivY + tipY) / 2), 1, 2);
        plot(c, tipX, tipY, 1, 1, playing ? pal.accent : pal.cream);

        // Rótulo de canción en dos tonos (título en crema vivo · artista en dorado suave)
        const hasAmb = !!(btnAmb && R.ambiente && typeof R.ambiente.isMuted === 'function');
        const hasNotice = spNotice && performance.now() < spNoticeUntil;
        const title = hasNotice ? spNotice : spOn ? (spState.label || 'Spotify conectado') : track.label;
        const splitAt = title.indexOf(' · ');
        const tx = pixelText(title, pal.cream);
        const titleX1 = hasAmb && spMod ? 120 : tmMod && spMod ? 136 : spMod ? 151 : LAY.title.x1;
        const tAvail = titleX1 - LAY.title.x0;
        let scrollOff = 0;
        if (tx.w > tAvail && !reduced) {
          const overflow = tx.w - tAvail + 6;
          const period = overflow / 16 + 3;
          const ph = t % period;
          if (ph > 1.2) scrollOff = Math.min(overflow, Math.floor((ph - 1.2) * 16));
        }
        const drawX = tx.w > tAvail
          ? LAY.title.x0 - scrollOff
          : Math.round(LAY.title.x0 + Math.max(0, (tAvail - tx.w) / 2));
        const txShadow = pixelText(title, pal.shadow);
        c.save();
        c.beginPath();
        c.rect(LAY.title.x0 - 1, LAY.title.y - 1, tAvail + 2, 13);
        c.clip();
        c.drawImage(txShadow.canvas, drawX - txShadow.pad + 1, LAY.title.y + 1);
        if (splitAt > 0) {
          const partA = title.slice(0, splitAt);
          const partB = title.slice(splitAt);
          const txA = pixelText(partA, pal.cream);
          const txB = pixelText(partB, pal.accent);
          c.drawImage(txA.canvas, drawX - txA.pad, LAY.title.y);
          c.drawImage(txB.canvas, drawX + txA.w + 1 - txB.pad, LAY.title.y);
        } else {
          c.drawImage(tx.canvas, drawX - tx.pad, LAY.title.y);
        }
        c.restore();
        // subrayado de musgo y acento dorado del título
        const ulW = Math.min(tAvail, tx.w + 4);
        const ulX = tx.w > tAvail ? LAY.title.x0 : drawX - 2;
        c.fillStyle = spOn ? '#1db954' : pal.moss;
        c.fillRect(ulX, LAY.title.underlineY, ulW, 1);
        c.fillStyle = playing ? pal.accent : pal.mossHi;
        const hiW = playing && !reduced ? Math.max(6, Math.round(ulW * Math.max(0.18, prog))) : 6;
        c.fillRect(ulX, LAY.title.underlineY, hiW, 1);

        // ecualizador de 4 barras con tope dorado flotante al final de la fila superior
        const eqX = hasAmb && spMod ? 123 : tmMod && spMod ? 139 : spMod ? 154 : LAY.eq.x;
        const eqRest = [3, 6, 4, 8];
        for (let i = 0; i < 4; i++) {
          const bx = eqX + i * 4;
          const liveH = reduced || !playing ? 0 : Math.round(2 + bands[i] * (LAY.eq.maxH - 2));
          const baseH = playing && !reduced ? 2 : eqRest[i];
          const h = broken ? 2 : Math.min(LAY.eq.maxH, Math.max(baseH, liveH));
          c.fillStyle = pal.groove;
          c.fillRect(bx, LAY.eq.y - LAY.eq.maxH, 3, LAY.eq.maxH);
          c.fillStyle = i === 3 && bands[i] > 0.6 && !reduced ? pal.accent : broken ? pal.accentDim : pal.mossHi;
          c.fillRect(bx, LAY.eq.y - h, 3, h);
          if (h > 2) {
            c.fillStyle = pal.moss;
            c.fillRect(bx, LAY.eq.y - 1, 3, 1);
          }
          if (playing && !reduced && !broken) {
            const pkH = Math.min(LAY.eq.maxH, Math.max(h, Math.round(2 + peaks[i] * (LAY.eq.maxH - 2))));
            c.fillStyle = pal.accent;
            c.fillRect(bx, LAY.eq.y - pkH, 3, 1);
          }
        }

        // botón de sonido ambiente + cronómetro de estudio + botón Spotify
        if (hasAmb) {
          const aHot = expHot('amb');
          const aMuted = R.ambiente.isMuted();
          fillCapsule(c, BOX.exp.amb.x, BOX.exp.amb.y + 1, BOX.exp.amb.w, BOX.exp.amb.h - 2, aHot ? pal.cream : aMuted ? pal.barkHi : pal.moss, 0);
          fillCapsule(c, BOX.exp.amb.x + 1, BOX.exp.amb.y + 2, BOX.exp.amb.w - 2, BOX.exp.amb.h - 4, pal.panelLo, 0);
          drawLeafIcon(c, LAY.amb.cx, LAY.amb.cy, aMuted, aHot ? pal.cream : aMuted ? pal.dim : pal.mossHi);
        }
        if (tmMod) {
          const mHot = expHot('mode');
          const tmLit = tmActive();
          fillCapsule(c, BOX.exp.mode.x, BOX.exp.mode.y + 1, BOX.exp.mode.w, BOX.exp.mode.h - 2, mHot ? pal.cream : tmLit ? pal.accent : pal.barkLit, 0);
          fillCapsule(c, BOX.exp.mode.x + 1, BOX.exp.mode.y + 2, BOX.exp.mode.w - 2, BOX.exp.mode.h - 4, pal.panelLo, 0);
          drawClockIcon(c, LAY.mode.cx, LAY.mode.cy, mHot ? pal.cream : tmLit ? pal.accent : pal.mossHi, pal.cream);
        }
        if (spMod) {
          drawSpotifyBadge(c, LAY.spotify.cx, LAY.spotify.cy, spOn, expHot('spotify'));
        }

        // fila inferior: play con anillo de estado (y anterior/siguiente si Spotify o radio está activo), surco y volumen
        const skipOn = showSkipControls();
        const pcx = skipOn ? LAY.spPlay.cx : LAY.play.cx;
        const pcy = skipOn ? LAY.spPlay.cy : LAY.play.cy;
        const sy = LAY.seek.y;
        const playHot = expHot('play');
        if (skipOn) {
          drawSkip(c, LAY.spPrev.cx, LAY.spPrev.cy, -1, expHot('prev') ? pal.cream : pal.dim);
          drawSkip(c, LAY.spNext.cx, LAY.spNext.cy, 1, expHot('next') ? pal.cream : pal.dim);
        }
        drawRing(c, pcx, pcy, LAY.play.r, broken && !spOn ? pal.groove : playHot ? pal.cream : playing ? pal.accent : pal.accentDim);
        fillCircle(c, pcx, pcy, 5, pal.groove);
        drawPlayPause(c, pcx, pcy, playing, spOn ? (playing ? pal.accent : pal.cream) : playCol);

        // surco de progreso: pista redondeada, relleno, muescas y tirador píldora
        const sx0 = skipOn ? LAY.spSeek.x0 : LAY.seek.x0;
        const sx1 = skipOn ? LAY.spSeek.x1 : LAY.seek.x1;
        const sw = sx1 - sx0 + 1;
        const progX = Math.round(sx0 + (sx1 - sx0) * prog);
        const seekHot = expHot('seek');
        fillCapsule(c, sx0, sy - 1, sw, 4, pal.groove, 0);
        if (progX > sx0) {
          const fw = Math.min(sw, progX - sx0 + 1);
          if (broken) {
            c.fillStyle = pal.barkHi;
            if (fw > 4) c.fillRect(sx0 + 2, sy, fw - 4, 1);
          } else {
            fillCapsule(c, sx0, sy - 1, fw, 4, pal.accentDim, 0);
            const hw = fw - 4;
            if (hw > 0) {
              c.fillStyle = seekHot ? pal.cream : pal.accent;
              c.fillRect(sx0 + 2, sy - 1, hw, 1);
            }
          }
        }
        // muescas de 25 / 50 / 75 % y tiempo en micro-dígitos cuando hay duración
        c.fillStyle = pal.barkHi;
        for (let k = 1; k < 4; k++) c.fillRect(Math.round(sx0 + ((sx1 - sx0) * k) / 4), sy + 4, 1, 1);
        if (duration > 0 && !broken) {
          drawMiniText(c, fmtTime(curTime), sx0, sy + 5, pal.dim);
          const tot = fmtTime(duration);
          drawMiniText(c, tot, sx1 - tot.length * 4 + 1, sy + 5, pal.accentDim);
        }
        // tirador: píldora de 5×7 con sombra dura y muesca de agarre
        const kx = clamp(progX, sx0 + 2, sx1 - 2);
        const knobC = broken ? pal.dim : seekHot ? pal.cream : pal.accent;
        fillKnob(c, kx - 1, sy - 2, pal.shadow);
        fillKnob(c, kx - 2, sy - 3, knobC);
        c.fillStyle = broken ? pal.groove : pal.accentDim;
        c.fillRect(kx, sy - 1, 1, 3);

        // volumen: bocina, ondas proporcionales y 10 teclas
        const volHot = expHot('vol');
        const spC = broken ? pal.dim : volHot ? pal.cream : pal.dim;
        c.fillStyle = spC;
        c.fillRect(142, sy - 1, 3, 3);
        c.fillRect(145, sy - 2, 1, 5);
        c.fillRect(146, sy - 3, 2, 7);
        if (!broken && volume > 0.02) {
          c.fillStyle = spC;
          c.fillRect(150, sy - 2, 1, 1);
          c.fillRect(151, sy - 1, 1, 3);
          c.fillRect(150, sy + 2, 1, 1);
        }
        if (!broken && volume > 0.45) {
          c.fillStyle = spC;
          c.fillRect(153, sy - 4, 1, 1);
          c.fillRect(154, sy - 3, 1, 1);
          c.fillRect(155, sy - 2, 1, 5);
          c.fillRect(154, sy + 3, 1, 1);
          c.fillRect(153, sy + 4, 1, 1);
        }
        const vx0 = LAY.vol.ticksX;
        const vTicks = LAY.vol.ticks;
        for (let i = 0; i < vTicks; i++) {
          const on = (i + 0.5) / vTicks <= volume;
          const h = 3 + ((i * 2) % 3);
          c.fillStyle = on ? (broken ? pal.accentDim : i >= 7 ? pal.accent : pal.mossHi) : pal.groove;
          c.fillRect(vx0 + i * LAY.vol.step, sy - Math.floor(h / 2), LAY.vol.tickW, h);
        }
        if (volHot) {
          const vi = Math.min(vTicks - 1, Math.max(0, Math.floor(volume * vTicks)));
          c.fillStyle = pal.cream;
          c.fillRect(vx0 + vi * LAY.vol.step, sy - 4, LAY.vol.tickW, 1);
        }
        }
        c.restore();
      }
      c.restore();

      /* horquillas de foco (lector visual): el foco lo dibuja el lienzo */
      if (focusCtl) {
        let fx = null;
        let fy = 0;
        let fw = 0;
        let fh = 0;
        if (expanded) {
          const skipOn = showSkipControls();
          const f =
            skipOn && focusCtl === 'play'
              ? { x: 20, y: 27, w: 19, h: 17 }
              : skipOn && focusCtl === 'seek'
                ? { x: 51, y: 28, w: 88, h: 15 }
                : FOCUS[focusCtl];
          if (f) {
            fx = f.x;
            fy = f.y;
            fw = f.w;
            fh = f.h;
          }
        } else if (focusCtl === 'play') {
          const b = BOX.rest.play;
          fx = b.x - 2;
          fy = b.y + 1;
          fw = b.w + 4;
          fh = b.h - 2;
        }
        if (fx != null) {
          c.fillStyle = pal.accent;
          c.fillRect(fx, fy, 3, 1);
          c.fillRect(fx, fy, 1, 3);
          c.fillRect(fx + fw - 3, fy, 3, 1);
          c.fillRect(fx + fw - 1, fy, 1, 3);
          c.fillRect(fx, fy + fh - 1, 3, 1);
          c.fillRect(fx, fy + fh - 3, 1, 3);
          c.fillRect(fx + fw - 3, fy + fh - 1, 3, 1);
          c.fillRect(fx + fw - 1, fy + fh - 3, 1, 3);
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

      /* nivel del analizador (o pulso sintético si no hay AudioContext);
         con reduced-motion el ecualizador queda estático */
      let lv = 0;
      const b0 = bands[0];
      const b1 = bands[1];
      const b2 = bands[2];
      const b3 = bands[3];
      if (playing && fade > 0.01 && !reduced) {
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

      /* topes flotantes del ecualizador (peak-hold) y brazo del tocadiscos */
      for (let i = 0; i < 4; i++) {
        if (bands[i] >= peaks[i]) {
          peaks[i] = bands[i];
          peakHold[i] = 0.24;
        } else if (peakHold[i] > 0) {
          peakHold[i] = Math.max(0, peakHold[i] - dt);
        } else {
          peaks[i] = Math.max(bands[i], peaks[i] - dt * 1.45);
        }
      }
      const armGoal = playing && !broken ? 1 : 0;
      if (reduced) armAngle = armGoal;
      else armAngle += (armGoal - armAngle) * Math.min(1, dt * 8);

      /* giro del vinilo (quieto con reduced-motion) */
      if (playing && !reduced) spin += dt * 2.3;

      /* progreso */
      if (tmMod) {
        tmState = tmMod.getState();
      }
      if (spConnected()) {
        const curSp = spMod.getState();
        spState = curSp;
        playing = !!curSp.playing;
        fade = playing ? 1 : 0;
        fadeTarget = fade;
        if (!seeking && !dragging) {
          curTime = curSp.position || 0;
          duration = curSp.duration || 0;
        }
      } else if (audio) {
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
        label: spConnected() ? (spState.label || 'Spotify conectado') : track.label,
        spotifyConnected: spConnected(),
        mode,
        timer: tmState ? Object.assign({}, tmState) : null,
      }),
      setMode(m) {
        if (m === 'timer' || m === 'music') {
          mode = m;
          updateTimerLabels();
          applyMode();
        }
      },
      destroy() {
        if (radioMod) radioMod.stop();
        if (spUnsub) {
          spUnsub();
          spUnsub = null;
        }
        if (tmUnsub) {
          tmUnsub();
          tmUnsub = null;
        }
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
