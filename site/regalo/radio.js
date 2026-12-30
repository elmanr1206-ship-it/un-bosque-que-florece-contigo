/* Un bosque que florece contigo · radio generativa pixel-art (Web Audio API).
   Tres canales musicales relajantes e infinitos 100 % locales (cero red,
   cero cortes): Lo-Fi del Bosque, Lluvia y Noche, y Caja de Música.
   Pensado para estudiar y relajarse en cualquier equipo. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const CHANNELS = [
    {
      id: 'lofi-bosque',
      title: 'Lofi del Bosque',
      artist: 'Estudio',
      label: 'Lofi del Bosque · Estudio',
    },
    {
      id: 'lluvia-calma',
      title: 'Lluvia y Noche',
      artist: 'Calma',
      label: 'Lluvia y Noche · Calma',
    },
    {
      id: 'caja-musica',
      title: 'Caja de Musica',
      artist: 'Bosque',
      label: 'Caja de Musica · Bosque',
    },
  ];

  // Progresiones cálidas en Hz
  const LOFI_CHORDS = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [164.81, 196.0, 246.94, 293.66], // Em7
    [146.83, 174.61, 220.0, 261.63], // Dm7
    [130.81, 164.81, 196.0, 246.94], // Cmaj7
  ];
  const AMBIENT_CHORDS = [
    [110.0, 164.81, 196.0, 246.94, 329.63], // Am9
    [87.31, 130.81, 174.61, 220.0, 261.63], // Fmaj7
    [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
    [98.0, 146.83, 196.0, 246.94, 329.63], // G6
  ];
  const BOX_NOTES = [523.25, 659.25, 783.99, 987.77, 1046.5, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 523.25];

  let actx = null;
  let master = null;
  let filter = null;
  let noiseNode = null;
  let noiseGain = null;
  let timer = 0;
  let activeId = null;
  let playing = false;
  let volume = 0.55;
  let step = 0;
  let energy = 0;

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function ensureAudio() {
    if (actx) {
      if (actx.state === 'suspended' && actx.resume) {
        const p = actx.resume();
        if (p && p.catch) p.catch(() => {});
      }
      return actx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = clamp01(volume) * 0.42;

    filter = actx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1650;
    filter.Q.value = 0.5;
    filter.connect(master);
    master.connect(actx.destination);
    return actx;
  }

  function startNoiseBed(level, cutoff) {
    stopNoiseBed();
    if (!actx || !master) return;
    try {
      const len = Math.floor(actx.sampleRate * 2);
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.04 * w) / 1.04;
        data[i] = last * 2.4;
      }
      noiseNode = actx.createBufferSource();
      noiseNode.buffer = buf;
      noiseNode.loop = true;
      const bp = actx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = cutoff;
      noiseGain = actx.createGain();
      noiseGain.gain.value = level;
      noiseNode.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(master);
      noiseNode.start();
    } catch (e) {
      /* opcional */
    }
  }

  function stopNoiseBed() {
    if (noiseNode) {
      try {
        noiseNode.stop();
      } catch (e) {
        /* nada */
      }
      noiseNode = null;
    }
    noiseGain = null;
  }

  function playVoice(freq, dur, peak, type, delay) {
    if (!actx || !filter) return;
    const t0 = actx.currentTime + (delay || 0);
    const osc = actx.createOscillator();
    const g = actx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.09, dur * 0.18));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(filter);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function playLofiStep() {
    const chord = LOFI_CHORDS[step % LOFI_CHORDS.length];
    for (let i = 0; i < chord.length; i++) {
      playVoice(chord[i], 3.1, 0.095, 'sine', i * 0.045);
      playVoice(chord[i] * 2, 1.9, 0.025, 'triangle', i * 0.045);
    }
    // nota melódica suave en el segundo compás
    const top = chord[chord.length - 1] * 2;
    playVoice(top, 1.2, 0.045, 'sine', 1.55);
    energy = 0.62;
    step++;
  }

  function playAmbientStep() {
    const chord = AMBIENT_CHORDS[step % AMBIENT_CHORDS.length];
    for (let i = 0; i < chord.length; i++) {
      playVoice(chord[i], 5.2, 0.07, 'sine', i * 0.12);
    }
    energy = 0.45;
    step++;
  }

  function playBoxStep() {
    const n1 = BOX_NOTES[step % BOX_NOTES.length];
    const n2 = BOX_NOTES[(step + 4) % BOX_NOTES.length] * 0.5;
    playVoice(n1, 1.35, 0.085, 'sine', 0);
    playVoice(n1 * 2, 0.75, 0.022, 'triangle', 0);
    if (step % 2 === 0) playVoice(n2, 1.8, 0.05, 'sine', 0.02);
    energy = 0.58;
    step++;
  }

  function schedule() {
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
    if (!playing) return;
    if (activeId === 'lofi-bosque') {
      if (filter) filter.frequency.value = 1350;
      startNoiseBed(0.035, 950);
      playLofiStep();
      timer = setInterval(playLofiStep, 3200);
    } else if (activeId === 'lluvia-calma') {
      if (filter) filter.frequency.value = 1100;
      startNoiseBed(0.085, 1600);
      playAmbientStep();
      timer = setInterval(playAmbientStep, 4800);
    } else if (activeId === 'caja-musica') {
      if (filter) filter.frequency.value = 2600;
      stopNoiseBed();
      playBoxStep();
      timer = setInterval(playBoxStep, 780);
    }
  }

  function play(channelId, vol) {
    if (typeof vol === 'number' && isFinite(vol)) volume = clamp01(vol);
    const ch = CHANNELS.find((c) => c.id === channelId) || CHANNELS[0];
    if (!ensureAudio()) return false;
    activeId = ch.id;
    playing = true;
    step = 0;
    if (master) master.gain.value = clamp01(volume) * 0.42;
    schedule();
    return true;
  }

  function stop() {
    playing = false;
    energy = 0;
    if (timer) {
      clearInterval(timer);
      timer = 0;
    }
    stopNoiseBed();
  }

  function setVolume(vol) {
    volume = clamp01(vol);
    if (master) master.gain.value = volume * 0.42;
  }

  function level() {
    if (!playing) return 0;
    energy = Math.max(0.28, energy * 0.96);
    return energy;
  }

  R.radio = {
    CHANNELS,
    play,
    stop,
    setVolume,
    isPlaying: () => playing,
    currentId: () => activeId,
    level,
  };
})();
