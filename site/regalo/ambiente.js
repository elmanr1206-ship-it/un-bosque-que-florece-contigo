/* Un bosque que florece contigo · ambiente sonoro sintetizado (T-15).
   Viento, arroyo, lluvia, pájaros (día) y grillos (noche) con WebAudio:
   sin archivos externos ni red. Arranca con el primer gesto (política de
   autoplay) y sigue el volumen de la isla. Todo es opcional: si WebAudio
   no está o falla, el bosque sigue en silencio. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  /* PRNG sembrado: ruido y agendas deterministas, sin Math.random */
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

  let ctx = null;
  let master = null;
  let layers = null;
  let started = false;
  let failed = false;
  let muted = false;
  let paused = false;
  let birdT = 3.2;
  let cricketT = 0.8;
  let lastVol = 0.55;
  let rnd = rng(0xa1b2c3);

  function noiseBuffer(seconds) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const r = rng(0x51f0a7);
    for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
    return buf;
  }

  function loopSource(buffer) {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    return s;
  }

  /* ---------- arranque perezoso ---------- */
  function init() {
    if (ctx || failed) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        failed = true;
        return;
      }
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const noise = noiseBuffer(2.6);

      // viento: ruido en banda baja, mecido por un LFO lento
      const windSrc = loopSource(noise);
      const windBp = ctx.createBiquadFilter();
      windBp.type = 'bandpass';
      windBp.frequency.value = 430;
      windBp.Q.value = 0.6;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      const windLfo = ctx.createOscillator();
      windLfo.frequency.value = 0.07;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 0.012;
      windLfo.connect(windLfoGain).connect(windGain.gain);
      windSrc.connect(windBp).connect(windGain).connect(master);

      // arroyo: ruido en banda media, con vaivén suave
      const waterSrc = loopSource(noise);
      const waterBp = ctx.createBiquadFilter();
      waterBp.type = 'bandpass';
      waterBp.frequency.value = 1750;
      waterBp.Q.value = 0.45;
      const waterGain = ctx.createGain();
      waterGain.gain.value = 0;
      const waterLfo = ctx.createOscillator();
      waterLfo.frequency.value = 0.13;
      const waterLfoGain = ctx.createGain();
      waterLfoGain.gain.value = 0.008;
      waterLfo.connect(waterLfoGain).connect(waterGain.gain);
      waterSrc.connect(waterBp).connect(waterGain).connect(master);

      // lluvia: ruido agudo, solo cuando llueve
      const rainSrc = loopSource(noise);
      const rainHp = ctx.createBiquadFilter();
      rainHp.type = 'highpass';
      rainHp.frequency.value = 2600;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainHp).connect(rainGain).connect(master);

      windSrc.start();
      waterSrc.start();
      rainSrc.start();
      windLfo.start();
      waterLfo.start();
      layers = { windGain, waterGain, rainGain };
    } catch (e) {
      failed = true;
      ctx = null;
    }
  }

  function start() {
    init();
    if (!ctx || started) return;
    started = true;
    try {
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) {
      /* seguimos en silencio */
    }
  }

  /* ---------- voces puntuales ---------- */
  function chirp(vol) {
    const t0 = ctx.currentTime + 0.02;
    const notes = 2 + ((rnd() * 2) | 0);
    for (let k = 0; k < notes; k++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      const f = 2300 + rnd() * 1500;
      const ts = t0 + k * 0.085;
      o.frequency.setValueAtTime(f, ts);
      o.frequency.exponentialRampToValueAtTime(f * (1.2 + rnd() * 0.35), ts + 0.05);
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(vol, ts + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.075);
      o.connect(g).connect(master);
      o.start(ts);
      o.stop(ts + 0.09);
    }
  }

  function cricket(vol) {
    const t0 = ctx.currentTime + 0.02;
    const n = 3 + ((rnd() * 3) | 0);
    for (let k = 0; k < n; k++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = 3600 + rnd() * 400;
      const ts = t0 + k * 0.05;
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(vol, ts + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.032);
      o.connect(g).connect(master);
      o.start(ts);
      o.stop(ts + 0.04);
    }
  }

  function setMuted(v) {
    muted = !!v;
    if (ctx && master && started && !failed) {
      try {
        master.gain.setTargetAtTime(muted ? 0 : 0.5 * lastVol, ctx.currentTime, 0.15);
      } catch (e) {
        /* sin efecto */
      }
    }
  }

  function isMuted() {
    return muted;
  }

  function pause() {
    paused = true;
    if (!ctx || !started || failed) return;
    try {
      if (ctx.state === 'running' && typeof ctx.suspend === 'function') ctx.suspend();
    } catch (e) {
      /* sin efecto */
    }
  }

  function resume() {
    paused = false;
    if (!ctx || !started || failed) return;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
    } catch (e) {
      /* sin efecto */
    }
  }

  function stop() {
    started = false;
    paused = false;
    layers = null;
    master = null;
    if (ctx) {
      try {
        if (typeof ctx.close === 'function') ctx.close();
      } catch (e) {
        /* sin efecto */
      }
      ctx = null;
    }
  }

  /* ---------- seguimiento del estado del bosque ---------- */
  function update(dt, snap) {
    if (!ctx || !started || !layers || failed || paused) return;
    try {
      // el volumen de la isla gobierna todo el paisaje sonoro
      const isla = R.isla && R.isla.current;
      const vol = isla && isla.status ? isla.status().volume : lastVol;
      lastVol = clamp01(typeof vol === 'number' ? vol : lastVol);
      master.gain.setTargetAtTime(muted ? 0 : 0.5 * lastVol, ctx.currentTime, 0.5);

      const wind = clamp01((snap.wind - 0.6) / 1.6);
      layers.windGain.gain.setTargetAtTime(0.025 + 0.11 * wind, ctx.currentTime, 1.1);
      layers.waterGain.gain.setTargetAtTime(0.04 + 0.02 * clamp01(snap.swell), ctx.currentTime, 1.1);
      layers.rainGain.gain.setTargetAtTime(0.13 * clamp01(snap.rain), ctx.currentTime, 0.7);

      // pájaros: de día, con calma y sin niebla densa
      if (snap.night < 0.35 && snap.rain < 0.5 && snap.fog < 0.6) {
        birdT -= dt;
        if (birdT <= 0) {
          chirp(0.05 + rnd() * 0.03);
          birdT = 3 + rnd() * 6.5;
        }
      } else {
        birdT = Math.max(birdT, 1.2);
      }
      // grillos: de noche
      if (snap.night > 0.5) {
        cricketT -= dt;
        if (cricketT <= 0) {
          cricket(0.03 + rnd() * 0.015);
          cricketT = 0.5 + rnd() * 0.5;
        }
      } else {
        cricketT = Math.max(cricketT, 0.6);
      }
    } catch (e) {
      /* si algo falla, el bosque sigue en silencio */
    }
  }

  R.ambiente = {
    init,
    start,
    update,
    setMuted,
    isMuted,
    pause,
    resume,
    stop,
    get active() {
      return started && !failed;
    },
  };
})();
