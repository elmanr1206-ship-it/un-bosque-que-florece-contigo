/* Un bosque que florece contigo · reloj, épocas y clima.
   Todo ocurre solo; el cursor sobre el astro acelera la hora y un clic fija
   el estado. El sesgo (Niño / Niña / neutro) cambia duraciones y probabilidades. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const EPOCHS = ['seca', 'brisa', 'lluvia', 'remanso'];
  const EPOCH_SECS = {
    neutro: { seca: 450, brisa: 450, lluvia: 450, remanso: 450 },
    nino: { seca: 660, brisa: 420, lluvia: 300, remanso: 420 },
    nina: { seca: 300, brisa: 420, lluvia: 660, remanso: 420 },
  };
  const DEFAULT_WEATHER = {
    seca: 'despejado',
    brisa: 'despejado',
    lluvia: 'llovizna',
    remanso: 'despejado',
  };
  const WEIGHTS = {
    seca: { despejado: 0.46, rafaga: 0.28, llovizna: 0.12, niebla: 0.03, aguacero: 0.11 },
    brisa: { despejado: 0.36, rafaga: 0.3, llovizna: 0.2, niebla: 0.05, aguacero: 0.09 },
    lluvia: { despejado: 0.07, rafaga: 0.07, llovizna: 0.35, niebla: 0.16, aguacero: 0.35 },
    remanso: { despejado: 0.5, rafaga: 0.1, llovizna: 0.25, niebla: 0.05, aguacero: 0.1 },
  };
  const BIAS_W = {
    nino: { despejado: 1.3, rafaga: 1.25, llovizna: 0.65, niebla: 0.7, aguacero: 0.55 },
    nina: { despejado: 0.7, rafaga: 0.85, llovizna: 1.2, niebla: 1.15, aguacero: 1.45 },
    neutro: { despejado: 1, rafaga: 1, llovizna: 1, niebla: 1, aguacero: 1 },
  };

  const WEATHERS = ['despejado', 'llovizna', 'aguacero', 'niebla', 'rafaga'];

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function epochForMonth(m) {
    if (m >= 11 || m <= 2) return 'seca';
    if (m >= 3 && m <= 4) return 'lluvia';
    if (m >= 5 && m <= 7) return 'brisa';
    return 'lluvia';
  }
  function dayPart(h) {
    if (h >= 5 && h < 11) return 'amanecer';
    if (h >= 11 && h < 17.5) return 'tarde';
    if (h >= 17.5 && h < 20) return 'atardecer';
    return 'noche';
  }
  function nightAt(h) {
    if (h >= 20.5 || h < 4.5) return 1;
    if (h >= 18.5 && h < 20.5) return smooth(clamp((h - 18.5) / 2, 0, 1));
    if (h >= 4.5 && h < 6.5) return 1 - smooth(clamp((h - 4.5) / 2, 0, 1));
    return 0;
  }
  function temperatureAt(h, night, rain, fog) {
    // 24 °C de día despejado; baja de noche y con lluvia o niebla.
    const wave = Math.cos(((h - 14) / 24) * Math.PI * 2);
    const t = 22 + 2.4 * wave - 1.2 * night - 3.2 * rain - 1.0 * fog;
    return Math.round(t);
  }

  let cfg = null;
  let state = null;
  let snap = null;

  function init(opts) {
    const o = opts || {};
    const bias = o.bias === 'nino' || o.bias === 'nina' ? o.bias : 'neutro';
    const month = new Date().getMonth();
    const now = new Date();
    const realHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const hour = o.hour != null ? o.hour : realHour;
    const epoch = o.epoch || epochForMonth(month);
    const weather = o.weather || DEFAULT_WEATHER[epoch];
    cfg = {
      daySeconds: (o.dayMinutes || 7.5) * 60,
      bias,
      pinned: !!o.pinned,
      still: !!o.still,
      reduced: !!o.reduced,
      hover: false,
      speed: 1,
    };
    state = {
      hour: ((hour % 24) + 24) % 24,
      epoch,
      epochT: 0,
      weather,
      weatherT: 0,
      weatherClock: rand(120, 300),
      phase: 'calm',
      swell: 0,
      rain: 0,
      fog: 0,
      wind: 1,
      weights: { seca: 0, brisa: 0, lluvia: 0, remanso: 0 },
    };
    for (const e of EPOCHS) state.weights[e] = e === epoch ? 1 : 0;
    snap = {
      hour: 0,
      dayPart: 'tarde',
      epoch,
      weather,
      epochT: 0,
      epochDur: 1,
      weatherT: 0,
      phase: 'calm',
      bias,
      temperature: 24,
      night: 0,
      rain: 0,
      fog: 0,
      wind: 1,
      swell: 0,
      rainbow: 0,
      weights: state.weights,
      astro: { x: 286, y: 40, day: true, u: 0.5 },
      hourStep: 0,
      pinned: cfg.pinned,
      hover: false,
      speed: 1,
    };
    return api;
  }

  function pickWeather() {
    const w = Object.assign({}, WEIGHTS[state.epoch]);
    const mod = BIAS_W[cfg.bias];
    let total = 0;
    for (const k in w) {
      w[k] *= mod[k] || 1;
      total += w[k];
    }
    let r = Math.random() * total;
    for (const k in w) {
      r -= w[k];
      if (r <= 0) return k;
    }
    return DEFAULT_WEATHER[state.epoch];
  }

  function nextEpoch() {
    const i = EPOCHS.indexOf(state.epoch);
    state.epoch = EPOCHS[(i + 1) % EPOCHS.length];
    state.epochT = 0;
    state.weather = DEFAULT_WEATHER[state.epoch];
    state.weatherT = 0;
    state.phase = 'calm';
    state.weatherClock = rand(120, 300);
    return state.epoch;
  }

  function update(dt) {
    if (!state || !cfg) return;
    if (cfg.still || cfg.pinned) {
      updateDerived(dt, 0);
      return;
    }
    // el cursor sobre el astro acelera solo la hora; épocas y clima siguen su reloj
    const hSpeed = cfg.hover ? (cfg.reduced ? 4 : 8) : cfg.reduced ? 0 : 1;
    state.hour = (state.hour + (dt * hSpeed * 24) / cfg.daySeconds) % 24;
    const adv = cfg.reduced ? 0 : dt;

    if (adv > 0) {
      // épocas
      const dur = EPOCH_SECS[cfg.bias][state.epoch];
      state.epochT += adv;
      if (state.epochT >= dur) nextEpoch();

      // clima: episodios de 40–90 s cada 2–5 min
      state.weatherClock -= adv;
      state.weatherT += adv;
      if (state.weatherClock <= 0) {
        if (state.phase === 'calm') {
          state.weather = pickWeather();
          state.weatherT = 0;
          state.phase = 'episode';
          state.weatherClock = rand(40, 90);
        } else {
          state.weather = DEFAULT_WEATHER[state.epoch];
          state.weatherT = 0;
          state.phase = 'calm';
          state.weatherClock = rand(120, 300);
        }
      }
    }
    updateDerived(dt, adv);
  }

  function updateDerived(dt, adv) {
    const targetRain = state.weather === 'llovizna' ? 0.34 : state.weather === 'aguacero' ? 1 : 0;
    const epochFog = state.epoch === 'lluvia' ? 0.3 : state.epoch === 'remanso' ? 0.1 : state.epoch === 'brisa' ? 0.06 : 0;
    const targetFog = state.weather === 'niebla' ? 1 : epochFog;
    const targetWind =
      state.weather === 'rafaga' ? 2.2 : state.weather === 'aguacero' ? 1.6 : state.weather === 'llovizna' ? 1.2 : state.weather === 'niebla' ? 0.6 : 1;
    const targetSwell = state.weather === 'aguacero' ? 1 : 0;
    state.rain += (targetRain - state.rain) * Math.min(1, dt / 2.2);
    state.fog += (targetFog - state.fog) * Math.min(1, dt / 3.2);
    state.wind += (targetWind - state.wind) * Math.min(1, dt / 1.8);
    state.swell += (targetSwell - state.swell) * Math.min(1, dt / (targetSwell > state.swell ? 3 : 90));
    if (state.rain < 0.002) state.rain = 0;
    if (state.fog < 0.002) state.fog = 0;
    const targetEpoch = state.epoch;
    for (const e of EPOCHS) {
      const goal = e === targetEpoch ? 1 : 0;
      state.weights[e] += (goal - state.weights[e]) * Math.min(1, dt / 5);
    }
    if (adv > 0) state.epochT = Math.min(state.epochT, EPOCH_SECS[cfg.bias][state.epoch]);
  }

  function snapshot() {
    const h = state.hour;
    const night = nightAt(h);
    const rainbow =
      state.epoch === 'remanso' && h > 7 && h < 17 && state.rain > 0.05 && state.rain < 0.55
        ? Math.sin(((state.rain - 0.05) / 0.5) * Math.PI) * 0.7
        : 0;
    snap.hour = h;
    snap.dayPart = dayPart(h);
    snap.epoch = state.epoch;
    snap.weather = state.weather;
    snap.epochT = state.epochT;
    snap.epochDur = EPOCH_SECS[cfg.bias][state.epoch];
    snap.weatherT = state.weatherT;
    snap.phase = state.phase;
    snap.bias = cfg.bias;
    snap.night = night;
    snap.rain = state.rain;
    snap.fog = state.fog;
    snap.wind = state.wind;
    snap.swell = state.swell;
    snap.rainbow = rainbow;
    snap.temperature = temperatureAt(h, night, state.rain, state.fog);
    snap.astro = R.paletas.astroPos(h);
    snap.hourStep = R.paletas.hourStep(h);
    snap.pinned = cfg.pinned;
    snap.hover = cfg.hover;
    snap.speed = cfg.pinned ? 0 : cfg.hover ? (cfg.reduced ? 4 : 8) : cfg.reduced ? 0 : 1;
    return snap;
  }

  function setHour(h) {
    if (!isFinite(h)) return;
    state.hour = ((h % 24) + 24) % 24;
  }
  function setEpoch(e) {
    if (EPOCHS.indexOf(e) < 0) return;
    state.epoch = e;
    state.epochT = 0;
    state.weather = DEFAULT_WEATHER[e];
    state.weatherT = 0;
    state.phase = 'calm';
    state.weatherClock = rand(120, 300);
    for (const k of EPOCHS) state.weights[k] = k === e ? 1 : 0;
  }
  function setWeather(w) {
    if (WEATHERS.indexOf(w) < 0) return;
    state.weather = w;
    state.weatherT = 0;
    state.phase = 'episode';
    state.weatherClock = rand(40, 90);
  }
  function pin(v) {
    cfg.pinned = !!v;
  }
  function setHover(v) {
    cfg.hover = !!v;
  }
  function setBias(b) {
    if (b === 'nino' || b === 'nina' || b === 'neutro') cfg.bias = b;
  }
  function current() {
    return state;
  }

  const api = {
    init,
    update,
    snapshot,
    setHour,
    setEpoch,
    setWeather,
    pin,
    setHover,
    setBias,
    current,
    EPOCHS,
    WEATHERS,
    DEFAULT_WEATHER,
    epochForMonth,
  };
  R.mundo = api;
})();
