/* Un bosque que florece contigo · paisaje sonoro sintetizado (T-15/T-19).
   Sin muestras externas: ruido filtrado para viento, agua y lluvia, LFOs
   lentos para el movimiento, grillos y pájaros deterministas. T-19 añade
   setDuck() para bajar el ambiente cuando se lee la carta y sfx() para los
   momentos del camino de los girasoles. Nada suena antes del primer gesto. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  let ctx = null;
  let nodos = null;
  let duck = 1;
  let duckTc = 0.5;
  let lastVol = 1;

  // generador determinista (nada de Math.random): mismo paisaje cada vez
  let semilla = 0x9e3779b9;
  function rnd() {
    semilla = (semilla * 1664525 + 1013904223) >>> 0;
    return semilla / 4294967296;
  }

  let cricketT = 0;
  let nextCricket = 0.35;
  let birdT = 0;
  let nextBird = 2.4;

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function num(v, d) {
    return typeof v === 'number' && isFinite(v) ? v : d;
  }

  function volumenIsla() {
    try {
      const isla = R.isla;
      const cur = isla && isla.current;
      if (cur && typeof cur.status === 'function') {
        const st = cur.status();
        if (st && typeof st.volume === 'number' && isFinite(st.volume)) return clamp01(st.volume);
      }
    } catch (e) {
      /* isla dormida: volumen neutro */
    }
    return 1;
  }

  function ruido(segundos) {
    const sr = ctx.sampleRate || 44100;
    const len = Math.max(1, Math.floor(sr * segundos));
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = rnd() * 2 - 1;
    return buf;
  }

  // el LFO reutiliza su ganancia ya creada (el contrato fija 10 ganancias)
  function lfo(frecuencia, ganancia, destino) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frecuencia;
    osc.connect(ganancia);
    ganancia.connect(destino);
    osc.start();
    return osc;
  }

  function construir() {
    // orden de creación del contrato sonoro T-19:
    // maestro, viento, LFO viento, agua, LFO agua, agua2, lluvia, llovizna,
    // ráfaga, LFO ráfaga
    const master = ctx.createGain();
    const wind = ctx.createGain();
    const windLfo = ctx.createGain();
    const water = ctx.createGain();
    const waterLfo = ctx.createGain();
    const water2 = ctx.createGain();
    const rain = ctx.createGain();
    const drizzle = ctx.createGain();
    const gust = ctx.createGain();
    const gustLfo = ctx.createGain();

    master.gain.value = 0;
    wind.gain.value = 0.02;
    windLfo.gain.value = 0.012;
    water.gain.value = 0.04;
    waterLfo.gain.value = 0.008;
    water2.gain.value = 0.02;
    rain.gain.value = 0;
    drizzle.gain.value = 0;
    gust.gain.value = 0.02;
    gustLfo.gain.value = 0.01;

    master.connect(ctx.destination);
    wind.connect(master);
    water.connect(master);
    water2.connect(master);
    rain.connect(master);
    drizzle.connect(master);
    gust.connect(master);

    // viento: ruido en banda con vaivén lento
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = ruido(2.4);
    windSrc.loop = true;
    windSrc.connect(windFilter);
    windFilter.connect(wind);
    lfo(0.11, windLfo, wind.gain);

    // ráfaga: segunda lectura del mismo viento, más aguda y con su LFO
    const gustFilter = ctx.createBiquadFilter();
    gustFilter.type = 'bandpass';
    gustFilter.frequency.value = 780;
    gustFilter.Q.value = 1.2;
    windSrc.connect(gustFilter);
    gustFilter.connect(gust);
    lfo(0.17, gustLfo, gust.gain);

    // agua: cuerpo grave y brillo aparte
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.value = 900;
    waterFilter.Q.value = 0.7;
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = ruido(2.2);
    waterSrc.loop = true;
    waterSrc.connect(waterFilter);
    waterFilter.connect(water);
    lfo(0.23, waterLfo, water.gain);

    const water2Filter = ctx.createBiquadFilter();
    water2Filter.type = 'bandpass';
    water2Filter.frequency.value = 1650;
    water2Filter.Q.value = 0.9;
    waterSrc.connect(water2Filter);
    water2Filter.connect(water2);

    // lluvia: siseo alto; llovizna: capa fina que cede con la lluvia fuerte
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.5;
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = ruido(2);
    rainSrc.loop = true;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rain);

    const drizzleFilter = ctx.createBiquadFilter();
    drizzleFilter.type = 'bandpass';
    drizzleFilter.frequency.value = 5200;
    drizzleFilter.Q.value = 0.8;
    const drizzleSrc = ctx.createBufferSource();
    drizzleSrc.buffer = ruido(1.8);
    drizzleSrc.loop = true;
    drizzleSrc.connect(drizzleFilter);
    drizzleFilter.connect(drizzle);

    // 7 fuentes en bucle: 4 ruidos + 3 LFO
    windSrc.start();
    waterSrc.start();
    rainSrc.start();
    drizzleSrc.start();

    nodos = {
      master: master,
      wind: wind,
      water: water,
      water2: water2,
      rain: rain,
      drizzle: drizzle,
      gust: gust,
    };
  }

  function grillo(fuerza) {
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    const t = ctx.currentTime || 0;
    osc.type = 'square';
    osc.frequency.value = 3800;
    osc.connect(ganancia);
    ganancia.connect(nodos ? nodos.master : ctx.destination);
    ganancia.gain.setValueAtTime(0, t);
    ganancia.gain.linearRampToValueAtTime(0.012 * fuerza, t + 0.01);
    ganancia.gain.linearRampToValueAtTime(0, t + 0.07);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  function pajaro() {
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    const t = ctx.currentTime || 0;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1800, t);
    osc.frequency.exponentialRampToValueAtTime(2600, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(1500, t + 0.14);
    osc.connect(ganancia);
    ganancia.connect(nodos ? nodos.master : ctx.destination);
    ganancia.gain.setValueAtTime(0.0001, t);
    ganancia.gain.exponentialRampToValueAtTime(0.02, t + 0.02);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  function init() {
    /* sin estado que preparar: el contexto nace en start() */
  }

  function start() {
    if (ctx) {
      if (ctx.state === 'suspended' && ctx.resume) {
        try {
          const p = ctx.resume();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {
          /* el gesto no desbloqueó el audio */
        }
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return;
    }
    if (ctx.state === 'suspended' && ctx.resume) {
      try {
        const p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {
        /* seguimos: el navegador decidirá */
      }
    }
    try {
      construir();
    } catch (e) {
      nodos = null;
    }
  }

  function update(dt, snap) {
    if (!ctx || !nodos) return;
    const s = snap || {};
    const vol = volumenIsla();
    if (typeof vol === 'number' && isFinite(vol)) lastVol = clamp01(vol);

    const ahora = ctx.currentTime || 0;
    const viento = clamp01((num(s.wind, 0.6) - 0.6) / 1.6);
    const oleaje = clamp01(num(s.swell, 0.5));
    const lluvia = clamp01(num(s.rain, 0));
    const noche = clamp01(num(s.night, 0));
    const rafaga = clamp01(num(s.wind, 1) / 2.2);

    function seguir(param, valor, tc) {
      try {
        param.setTargetAtTime(valor, ahora, tc);
      } catch (e) {
        /* param sin automatización: se ignora */
      }
    }

    seguir(nodos.master.gain, 0.5 * lastVol * duck, duckTc);
    seguir(nodos.wind.gain, 0.025 + 0.11 * viento, 0.6);
    seguir(nodos.water.gain, 0.04 + 0.02 * oleaje, 0.5);
    seguir(nodos.water2.gain, 0.02 + 0.025 * oleaje, 0.7);
    seguir(nodos.rain.gain, 0.13 * lluvia, 0.4);
    seguir(
      nodos.drizzle.gain,
      0.06 * clamp01(lluvia / 0.25) * clamp01((0.9 - lluvia) / 0.3),
      0.8,
    );
    seguir(nodos.gust.gain, 0.02 + 0.06 * rafaga * (0.4 + 0.6 * clamp01(num(s.gust, 0.5))), 1.2);

    const paso = typeof dt === 'number' && isFinite(dt) ? dt : 0;
    if (noche > 0.45 && lluvia < 0.55) {
      cricketT += paso;
      if (cricketT >= nextCricket) {
        cricketT = 0;
        nextCricket = 0.9 + rnd() * 1.1;
        grillo(0.4 + 0.6 * noche);
      }
    } else {
      cricketT = 0;
    }

    if (noche < 0.35 && lluvia < 0.3) {
      birdT += paso;
      if (birdT >= nextBird) {
        birdT = 0;
        nextBird = 2.6 + rnd() * 3.4;
        pajaro();
      }
    } else {
      birdT = 0;
    }
  }

  function setDuck(valor, tc) {
    if (!ctx) return 1;
    duck = clamp01(typeof valor === 'number' && isFinite(valor) ? valor : 1);
    duckTc = typeof tc === 'number' && isFinite(tc) && tc > 0 ? tc : 0.5;
    if (nodos) {
      try {
        nodos.master.gain.setTargetAtTime(0.5 * lastVol * duck, ctx.currentTime || 0, duckTc);
      } catch (e) {
        /* sin automatización: el próximo update lo corrige */
      }
    }
    return duck;
  }

  function sfx(nombre, fuerza) {
    if (!ctx) return false;
    const f = clamp01(typeof fuerza === 'number' && isFinite(fuerza) ? fuerza : 0.8);
    const t = ctx.currentTime || 0;
    const osc = ctx.createOscillator();
    const ganancia = ctx.createGain();
    let dur = 0.22;
    switch (nombre) {
      case 'esporas':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1500, t);
        osc.frequency.exponentialRampToValueAtTime(2600, t + 0.18);
        break;
      case 'agua':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(700, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.22);
        dur = 0.24;
        break;
      case 'semilla':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, t);
        osc.frequency.setValueAtTime(1320, t + 0.05);
        dur = 0.16;
        break;
      case 'aleteo':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, t);
        osc.frequency.linearRampToValueAtTime(140, t + 0.08);
        osc.frequency.linearRampToValueAtTime(200, t + 0.16);
        dur = 0.18;
        break;
      case 'flor':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, t);
        osc.frequency.exponentialRampToValueAtTime(990, t + 0.2);
        dur = 0.26;
        break;
      case 'sobre':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(780, t + 0.18);
        dur = 0.3;
        break;
      default:
        return false;
    }
    osc.connect(ganancia);
    ganancia.connect(nodos ? nodos.master : ctx.destination);
    ganancia.gain.setValueAtTime(0.0001, t);
    ganancia.gain.exponentialRampToValueAtTime(Math.max(0.005, 0.05 * f), t + 0.02);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    return true;
  }

  R.ambiente = {
    init: init,
    start: start,
    update: update,
    setDuck: setDuck,
    sfx: sfx,
    get active() {
      return !!ctx;
    },
  };
})();