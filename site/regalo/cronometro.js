/* Un bosque que florece contigo · cronómetro de estudio con alarma suave.
   Permite sumar/restar de a 5 o 10 minutos, reproducir, pausar y reiniciar.
   Persiste el instante objetivo en localStorage (preciso aunque la pestaña
   pase a segundo plano) y reproduce una melodía de campanas con Web Audio API
   al llegar a 00:00 (cero recursos externos). */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const STORE_KEY = 'regalo.cronometro.v1';
  const DEFAULT_SEC = 25 * 60;
  const MIN_SEC = 60;
  const MAX_SEC = 180 * 60;
  const ALARM_MAX_SEC = 18;
  const BASE_TITLE = (typeof document !== 'undefined' && document.title) || 'Un bosque que florece contigo';

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function fmt(sec) {
    const s = Math.max(0, Math.ceil(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const mm = (h > 0 && m < 10 ? '0' : '') + m;
    const ss = (r < 10 ? '0' : '') + r;
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  const listeners = new Set();
  let totalSec = DEFAULT_SEC;
  let remainingSec = DEFAULT_SEC;
  let running = false;
  let endAt = 0; // Date.now() ms cuando terminará
  let finished = false;
  let ringing = false;
  let alarmStartedAt = 0;
  let alarmTimer = 0;
  let tickTimer = 0;
  let actx = null;
  let initDone = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p.totalSec === 'number' && isFinite(p.totalSec)) {
        totalSec = clamp(Math.round(p.totalSec), MIN_SEC, MAX_SEC);
      }
      if (p.running && typeof p.endAt === 'number' && isFinite(p.endAt)) {
        const left = (p.endAt - Date.now()) / 1000;
        if (left > 0.5) {
          running = true;
          endAt = p.endAt;
          remainingSec = left;
          finished = false;
          return;
        }
        // Expiró mientras la pestaña estaba cerrada: lo dejamos listo en 00:00
        running = false;
        endAt = 0;
        remainingSec = 0;
        finished = true;
        return;
      }
      if (typeof p.remainingSec === 'number' && isFinite(p.remainingSec)) {
        remainingSec = clamp(p.remainingSec, 0, MAX_SEC);
        finished = remainingSec <= 0;
      }
    } catch (e) {
      /* sin almacenamiento */
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          totalSec,
          remainingSec: Math.round(remainingSec),
          running,
          endAt: running ? endAt : 0,
        })
      );
    } catch (e) {
      /* nada */
    }
  }

  function syncTitle() {
    if (typeof document === 'undefined') return;
    if (ringing) document.title = '¡Tiempo! · ' + BASE_TITLE;
    else if (running) document.title = fmt(remainingSec) + ' · ' + BASE_TITLE;
    else document.title = BASE_TITLE;
  }

  function getState() {
    const rem = running && endAt > 0 ? Math.max(0, (endAt - Date.now()) / 1000) : remainingSec;
    const tot = Math.max(1, totalSec);
    return {
      total: totalSec,
      remaining: rem,
      running,
      finished,
      ringing,
      progress: clamp(1 - rem / tot, 0, 1),
      formatted: fmt(rem),
    };
  }

  function emit() {
    syncTitle();
    const snap = getState();
    for (const fn of listeners) {
      try {
        fn(snap);
      } catch (e) {
        /* aislar oyentes */
      }
    }
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- alarma sintetizada (campanas cálidas con Web Audio API) ---------- */
  function ensureAudioCtx() {
    if (actx) {
      if (actx.state === 'suspended' && actx.resume) {
        try {
          const p = actx.resume();
          if (p && p.catch) p.catch(() => {});
        } catch (e) {
          /* nada */
        }
      }
      return actx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      return actx;
    } catch (e) {
      return null;
    }
  }

  function playChimeBurst() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    // Arpegio cálido tipo celesta / campana de bosque: C5 - E5 - G5 - C6
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    for (let i = 0; i < notes.length; i++) {
      const t0 = now + i * 0.16;
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t0);
      over.type = 'triangle';
      over.frequency.setValueAtTime(notes[i] * 2, t0);
      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.14, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);

      osc.connect(gain);
      over.connect(overGain);
      overGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t0);
      over.start(t0);
      osc.stop(t0 + 1.2);
      over.stop(t0 + 1.2);
    }
  }

  function startAlarm() {
    if (ringing) return;
    ringing = true;
    alarmStartedAt = Date.now();
    playChimeBurst();
    if (alarmTimer) clearInterval(alarmTimer);
    alarmTimer = setInterval(() => {
      if (!ringing || (Date.now() - alarmStartedAt) / 1000 >= ALARM_MAX_SEC) {
        stopAlarm();
        return;
      }
      playChimeBurst();
    }, 2400);
    emit();
  }

  function stopAlarm() {
    if (!ringing && !alarmTimer) return;
    ringing = false;
    if (alarmTimer) {
      clearInterval(alarmTimer);
      alarmTimer = 0;
    }
    emit();
  }

  /* ---------- motor de cuenta atrás ---------- */
  function stopTicker() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = 0;
    }
  }

  function checkClock() {
    if (!running) return;
    const left = (endAt - Date.now()) / 1000;
    if (left <= 0.05) {
      remainingSec = 0;
      running = false;
      endAt = 0;
      finished = true;
      stopTicker();
      saveState();
      startAlarm();
      return;
    }
    remainingSec = left;
    syncTitle();
    emit();
  }

  function startTicker() {
    stopTicker();
    tickTimer = setInterval(checkClock, 500);
  }

  /* ---------- controles públicos ---------- */
  function start() {
    stopAlarm();
    // Preparar AudioContext con gesto del usuario para que la alarma suene sin bloqueo
    ensureAudioCtx();
    if (remainingSec <= 0.5) {
      remainingSec = totalSec > 0 ? totalSec : DEFAULT_SEC;
    }
    running = true;
    finished = false;
    endAt = Date.now() + remainingSec * 1000;
    saveState();
    startTicker();
    emit();
    return getState();
  }

  function pause() {
    if (!running) return getState();
    remainingSec = Math.max(0, (endAt - Date.now()) / 1000);
    running = false;
    endAt = 0;
    stopTicker();
    saveState();
    emit();
    return getState();
  }

  function toggle() {
    if (ringing) {
      stopAlarm();
      return getState();
    }
    return running ? pause() : start();
  }

  function reset() {
    stopAlarm();
    running = false;
    endAt = 0;
    finished = false;
    remainingSec = totalSec;
    stopTicker();
    saveState();
    emit();
    return getState();
  }

  function addMinutes(deltaMin) {
    stopAlarm();
    const delta = Math.round((Number(deltaMin) || 0) * 60);
    if (!delta) return getState();
    if (running) {
      const left = Math.max(0, (endAt - Date.now()) / 1000);
      const next = clamp(left + delta, MIN_SEC, MAX_SEC);
      remainingSec = next;
      totalSec = clamp(Math.max(totalSec, Math.round(next)), MIN_SEC, MAX_SEC);
      endAt = Date.now() + remainingSec * 1000;
    } else {
      const base = remainingSec <= 0 ? 0 : remainingSec;
      const next = clamp(base + delta, MIN_SEC, MAX_SEC);
      remainingSec = next;
      totalSec = next;
      finished = false;
    }
    saveState();
    emit();
    return getState();
  }

  function setMinutes(min) {
    stopAlarm();
    const sec = clamp(Math.round((Number(min) || 25) * 60), MIN_SEC, MAX_SEC);
    totalSec = sec;
    remainingSec = sec;
    finished = false;
    if (running) endAt = Date.now() + sec * 1000;
    saveState();
    emit();
    return getState();
  }

  function init() {
    if (initDone) return getState();
    initDone = true;
    loadState();
    if (running) startTicker();
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && running) checkClock();
      });
    }
    emit();
    return getState();
  }

  function destroy() {
    stopAlarm();
    stopTicker();
    saveState();
    if (actx && actx.close) {
      try {
        actx.close();
      } catch (e) {
        /* nada */
      }
      actx = null;
    }
  }

  R.cronometro = {
    init,
    start,
    pause,
    toggle,
    reset,
    addMinutes,
    setMinutes,
    stopAlarm,
    getState,
    onChange,
    format: fmt,
    destroy,
  };
})();
