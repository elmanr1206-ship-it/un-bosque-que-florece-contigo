/* Un bosque que florece contigo · integración opcional con Spotify (OAuth PKCE + Web API + Web Playback SDK).
   No carga ningún recurso externo mientras no exista una sesión conectada.
   Para activarlo: crea una app en https://developer.spotify.com/dashboard,
   registra la URL de la página en Redirect URIs y pega el Client ID abajo. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  const DEFAULT_CONFIG = {
    /* Client ID público de tu app en Spotify Developer Dashboard (OAuth PKCE). */
    clientId: '5ca807d09d5448dd9b6f96d3877a2bc9',
    /* Déjalo vacío para usar automáticamente la URL actual sin query ni hash.
       Debe coincidir exactamente con una Redirect URI del Dashboard. */
    redirectUri: '',
    /* Nombre del dispositivo en Spotify Connect (Web Playback SDK). */
    playerName: 'Un bosque que florece contigo',
    scopes: [
      'streaming',
      'user-read-email',
      'user-read-private',
      'user-read-playback-state',
      'user-modify-playback-state',
      'user-read-currently-playing',
      'user-read-recently-played',
      'user-library-read',
    ],
  };

  const TOKEN_KEY = 'regalo.spotify.token.v1';
  const PKCE_KEY = 'regalo.spotify.pkce.v1';
  const CONFIG_KEY = 'regalo.spotify.config.v1';
  const SCOPE_VERSION = 2;
  const POLL_MS = 3000;
  const AUTH_URL = 'https://accounts.spotify.com/authorize';
  const TOKEN_URL = 'https://accounts.spotify.com/api/token';
  const API_BASE = 'https://api.spotify.com/v1';
  const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function readConfig() {
    const ext = (window.REGALO_SPOTIFY_CONFIG && typeof window.REGALO_SPOTIFY_CONFIG === 'object')
      ? window.REGALO_SPOTIFY_CONFIG
      : null;
    let stored = null;
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch (e) {
      stored = null;
    }
    const clientId = String(
      ext && Object.prototype.hasOwnProperty.call(ext, 'clientId')
        ? ext.clientId
        : (stored && stored.clientId) || DEFAULT_CONFIG.clientId || ''
    ).trim();
    const redirectUri = String(
      (ext && ext.redirectUri) ||
      (stored && stored.redirectUri) ||
      DEFAULT_CONFIG.redirectUri ||
      ''
    ).trim();
    return {
      clientId,
      redirectUri: redirectUri || defaultRedirectUri(),
      playerName: (ext && ext.playerName) || DEFAULT_CONFIG.playerName,
      scopes: (ext && Array.isArray(ext.scopes) ? ext.scopes : DEFAULT_CONFIG.scopes),
    };
  }

  function defaultRedirectUri() {
    try {
      return location.origin + location.pathname;
    } catch (e) {
      return '';
    }
  }

  /* ---------- PKCE helpers ---------- */
  function base64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomString(len) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const buf = new Uint8Array(len);
    crypto.getRandomValues(buf);
    let out = '';
    for (let i = 0; i < len; i++) out += chars.charAt(buf[i] % chars.length);
    return out;
  }

  async function sha256Base64Url(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return base64Url(new Uint8Array(digest));
  }

  /* ---------- almacenamiento de tokens ---------- */
  function loadToken() {
    try {
      const raw = localStorage.getItem(TOKEN_KEY);
      if (!raw) return null;
      const t = JSON.parse(raw);
      if (!t || !t.access_token) return null;
      return t;
    } catch (e) {
      return null;
    }
  }

  function saveToken(tok) {
    try {
      localStorage.setItem(TOKEN_KEY, JSON.stringify(tok));
    } catch (e) {
      /* sin almacenamiento */
    }
  }

  function clearToken() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      /* nada */
    }
  }

  /* ---------- estado compartido ---------- */
  const listeners = new Set();
  let token = loadToken();
  let pollTimer = 0;
  let volTimer = 0;
  let sdkLoaded = false;
  let sdkPlayer = null;
  let sdkDeviceId = null;
  let sdkFailed = false;
  let initDone = false;
  let retryAfterUntil = 0;
  let pendingAutoPlay = false;
  let pendingTimer = 0;

  const state = {
    configured: !!readConfig().clientId,
    connected: !!token,
    connecting: false,
    playing: false,
    title: '',
    artist: '',
    label: 'Spotify conectado',
    duration: 0,
    position: 0,
    updatedAt: 0,
    volume: 0.55,
    deviceId: null,
    deviceName: '',
    hasDevice: false,
    error: '',
    premiumRequired: false,
  };

  function emit() {
    const snap = getState();
    for (const fn of listeners) {
      try {
        fn(snap);
      } catch (e) {
        /* aislar fallos de oyentes */
      }
    }
  }

  function getState() {
    let pos = state.position;
    if (state.playing && state.updatedAt > 0) {
      const elapsed = Math.max(0, (performance.now() - state.updatedAt) / 1000);
      pos = state.duration > 0 ? Math.min(state.duration, pos + elapsed) : pos + elapsed;
    }
    return {
      configured: !!readConfig().clientId,
      connected: state.connected,
      connecting: state.connecting,
      playing: state.playing,
      title: state.title,
      artist: state.artist,
      label: state.label,
      duration: state.duration,
      position: pos,
      volume: state.volume,
      deviceId: state.deviceId || sdkDeviceId,
      deviceName: state.deviceName,
      hasDevice: state.hasDevice || !!sdkDeviceId,
      error: state.error,
      premiumRequired: state.premiumRequired,
    };
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- intercambio y refresco de token ---------- */
  async function exchangeCode(code, verifier) {
    const cfg = readConfig();
    if (!cfg.clientId) return false;
    const body = new URLSearchParams({
      client_id: cfg.clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: cfg.redirectUri,
      code_verifier: verifier,
    });
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data || !data.access_token) return false;
    token = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || '',
      expires_at: Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000,
      scopeVersion: SCOPE_VERSION,
    };
    saveToken(token);
    state.connected = true;
    state.error = '';
    state.premiumRequired = false;
    emit();
    return true;
  }

  let refreshPromise = null;
  async function refreshToken() {
    if (refreshPromise) return refreshPromise;
    const cfg = readConfig();
    if (!cfg.clientId || !token || !token.refresh_token) return null;
    refreshPromise = (async () => {
      try {
        const body = new URLSearchParams({
          client_id: cfg.clientId,
          grant_type: 'refresh_token',
          refresh_token: token.refresh_token,
        });
        const res = await fetch(TOKEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
        });
        if (!res.ok) {
          disconnect();
          return null;
        }
        const data = await res.json();
        if (!data || !data.access_token) {
          disconnect();
          return null;
        }
        token = {
          access_token: data.access_token,
          refresh_token: data.refresh_token || token.refresh_token,
          expires_at: Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000,
          scopeVersion: token.scopeVersion || 1,
        };
        saveToken(token);
        return token.access_token;
      } catch (e) {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  async function getValidToken() {
    if (!token) return null;
    if (token.expires_at && Date.now() < token.expires_at - 60000) {
      return token.access_token;
    }
    return refreshToken();
  }

  /* ---------- Web API ---------- */
  async function apiFetch(endpoint, opts) {
    const access = await getValidToken();
    if (!access) return null;
    const res = await fetch(API_BASE + endpoint, Object.assign({}, opts, {
      headers: Object.assign(
        { Authorization: 'Bearer ' + access },
        (opts && opts.headers) || {}
      ),
    }));
    if (res.status === 401) {
      const nextAccess = await refreshToken();
      if (!nextAccess) return null;
      return fetch(API_BASE + endpoint, Object.assign({}, opts, {
        headers: Object.assign(
          { Authorization: 'Bearer ' + nextAccess },
          (opts && opts.headers) || {}
        ),
      }));
    }
    if (res.status === 429) {
      const ra = Number(res.headers && res.headers.get && res.headers.get('Retry-After')) || 5;
      retryAfterUntil = Date.now() + Math.min(30, Math.max(2, ra)) * 1000;
      return res;
    }
    if (res.status === 403) {
      try {
        const err = await res.clone().json();
        if (err && err.error && err.error.reason === 'PREMIUM_REQUIRED') {
          state.premiumRequired = true;
          state.error = 'Requiere Spotify Premium';
          emit();
        }
      } catch (e) {
        /* nada */
      }
    }
    return res;
  }

  function applyPlayerPayload(data) {
    if (!data || !data.item) {
      state.playing = false;
      state.title = '';
      state.artist = '';
      state.label = 'Abre Spotify para escuchar';
      state.duration = 0;
      state.position = 0;
      state.updatedAt = performance.now();
      state.hasDevice = !!(data && data.device && data.device.id) || !!sdkDeviceId;
      state.deviceId = (data && data.device && data.device.id) || sdkDeviceId || null;
      state.deviceName = (data && data.device && data.device.name) || '';
      emit();
      return;
    }
    const item = data.item;
    const title = item.name || 'Sin título';
    const artists = Array.isArray(item.artists)
      ? item.artists.map((a) => a && a.name).filter(Boolean).join(', ')
      : '';
    state.playing = !!data.is_playing;
    state.title = title;
    state.artist = artists;
    state.label = artists ? title + ' · ' + artists : title;
    state.duration = (Number(item.duration_ms) || 0) / 1000;
    state.position = (Number(data.progress_ms) || 0) / 1000;
    state.updatedAt = performance.now();
    if (data.device) {
      state.deviceId = data.device.id || state.deviceId;
      state.deviceName = data.device.name || '';
      state.hasDevice = true;
      if (typeof data.device.volume_percent === 'number' && isFinite(data.device.volume_percent)) {
        state.volume = clamp01(data.device.volume_percent / 100);
      }
    }
    state.error = '';
    emit();
  }

  async function pollNow() {
    if (!state.connected) return;
    if (retryAfterUntil && Date.now() < retryAfterUntil) return;
    try {
      const res = await apiFetch('/me/player');
      if (!res) return;
      if (res.status === 204) {
        applyPlayerPayload(null);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      applyPlayerPayload(data);
    } catch (e) {
      state.error = 'Sin conexión con Spotify';
      emit();
    }
  }

  function startPolling() {
    stopPolling();
    if (!state.connected) return;
    pollNow();
    pollTimer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      pollNow();
    }, POLL_MS);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = 0;
    }
  }

  /* ---------- Web Playback SDK (carga perezosa solo al conectar) ---------- */
  function ensureSdk() {
    if (sdkLoaded || !state.connected || typeof document === 'undefined') return;
    sdkLoaded = true;
    const cfg = readConfig();
    const mountPlayer = () => {
      if (!window.Spotify || !window.Spotify.Player || sdkPlayer || !state.connected) return;
      try {
        sdkPlayer = new window.Spotify.Player({
          name: cfg.playerName,
          getOAuthToken: (cb) => {
            getValidToken().then((t) => {
              if (t) cb(t);
            });
          },
          volume: state.volume,
        });
        sdkPlayer.addListener('ready', ({ device_id }) => {
          sdkDeviceId = device_id || null;
          sdkFailed = false;
          state.hasDevice = true;
          if (pendingTimer) {
            clearTimeout(pendingTimer);
            pendingTimer = 0;
          }
          emit();
          if (pendingAutoPlay && sdkDeviceId) {
            pendingAutoPlay = false;
            play().catch(() => {});
          }
        });
        sdkPlayer.addListener('not_ready', () => {
          sdkDeviceId = null;
          emit();
        });
        sdkPlayer.addListener('initialization_error', () => {
          sdkFailed = true;
          pendingAutoPlay = false;
          state.error = 'Abre Spotify en tu cel o PC';
          emit();
        });
        sdkPlayer.addListener('authentication_error', () => {
          sdkFailed = true;
          pendingAutoPlay = false;
          state.error = 'Vuelve a conectar Spotify';
          emit();
        });
        sdkPlayer.addListener('playback_error', () => {
          state.error = 'Pulsa Play otra vez';
          emit();
        });
        sdkPlayer.addListener('player_state_changed', (st) => {
          if (!st || !st.track_window || !st.track_window.current_track) return;
          const tr = st.track_window.current_track;
          const artists = Array.isArray(tr.artists)
            ? tr.artists.map((a) => a && a.name).filter(Boolean).join(', ')
            : '';
          state.playing = !st.paused;
          state.title = tr.name || 'Sin título';
          state.artist = artists;
          state.label = artists ? state.title + ' · ' + artists : state.title;
          state.duration = (Number(st.duration) || 0) / 1000;
          state.position = (Number(st.position) || 0) / 1000;
          state.updatedAt = performance.now();
          state.deviceId = sdkDeviceId || state.deviceId;
          state.hasDevice = true;
          state.error = '';
          emit();
        });
        sdkPlayer.addListener('account_error', () => {
          state.premiumRequired = true;
          state.error = 'Requiere Spotify Premium';
          emit();
        });
        sdkPlayer.connect();
      } catch (e) {
        /* SDK opcional: seguimos con Web API */
      }
    };
    if (window.Spotify && window.Spotify.Player) {
      mountPlayer();
      return;
    }
    const prevReady = window.onSpotifyWebPlaybackSDKReady;
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (typeof prevReady === 'function') prevReady();
      mountPlayer();
    };
    const sc = document.createElement('script');
    sc.src = SDK_URL;
    sc.async = true;
    sc.onerror = () => {
      sdkFailed = true;
      pendingAutoPlay = false;
      state.error = 'Abre Spotify en tu cel o PC';
      emit();
    };
    document.head.appendChild(sc);
  }

  /* ---------- acciones de control ---------- */
  async function connect() {
    const cfg = readConfig();
    if (!cfg.clientId) {
      state.error = 'Falta Client ID en spotify.js';
      emit();
      return { ok: false, reason: 'missing_client_id' };
    }
    const verifier = randomString(64);
    const challenge = await sha256Base64Url(verifier);
    const authState = randomString(24);
    try {
      sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state: authState }));
    } catch (e) {
      return { ok: false, reason: 'no_storage' };
    }
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      response_type: 'code',
      redirect_uri: cfg.redirectUri,
      scope: cfg.scopes.join(' '),
      code_challenge_method: 'S256',
      code_challenge: challenge,
      state: authState,
    });
    const authUrl = AUTH_URL + '?' + params.toString();

    // Intentar abrir en ventana emergente para NO reiniciar el bosque
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      const w = 460;
      const h = 660;
      const left = Math.max(0, Math.round((window.screenX || 0) + ((window.outerWidth || 900) - w) / 2));
      const top = Math.max(0, Math.round((window.screenY || 0) + ((window.outerHeight || 700) - h) / 2));
      const pop = window.open(
        authUrl,
        'regalo-spotify-auth',
        'width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',menubar=no,toolbar=no,status=no'
      );
      if (pop) {
        state.connecting = true;
        state.error = '';
        emit();
        return { ok: true, mode: 'popup' };
      }
    }

    location.assign(authUrl);
    return { ok: true, mode: 'redirect' };
  }

  async function fetchSeedUris() {
    // Busca canciones recientes o guardadas del usuario para reproducir
    // directamente en el navegador sin obligarle a abrir la app de Spotify.
    const uris = [];
    const seen = new Set();
    const pushUri = (u) => {
      if (u && typeof u === 'string' && !seen.has(u)) {
        seen.add(u);
        uris.push(u);
      }
    };
    try {
      const rec = await apiFetch('/me/player/recently-played?limit=20');
      if (rec && rec.ok) {
        const data = await rec.json();
        const items = data && Array.isArray(data.items) ? data.items : [];
        for (let i = 0; i < items.length; i++) {
          const tr = items[i] && items[i].track;
          if (tr && tr.uri) pushUri(tr.uri);
        }
      }
    } catch (e) {
      /* continuar con guardadas */
    }
    if (uris.length < 5) {
      try {
        const fav = await apiFetch('/me/tracks?limit=20');
        if (fav && fav.ok) {
          const data = await fav.json();
          const items = data && Array.isArray(data.items) ? data.items : [];
          for (let i = 0; i < items.length; i++) {
            const tr = items[i] && items[i].track;
            if (tr && tr.uri) pushUri(tr.uri);
          }
        }
      } catch (e) {
        /* nada */
      }
    }
    return uris;
  }

  function disconnect() {
    stopPolling();
    if (volTimer) {
      clearTimeout(volTimer);
      volTimer = 0;
    }
    if (sdkPlayer) {
      try {
        sdkPlayer.disconnect();
      } catch (e) {
        /* nada */
      }
      sdkPlayer = null;
    }
    sdkDeviceId = null;
    token = null;
    clearToken();
    state.connected = false;
    state.playing = false;
    state.title = '';
    state.artist = '';
    state.label = 'Spotify desconectado';
    state.duration = 0;
    state.position = 0;
    state.deviceId = null;
    state.deviceName = '';
    state.hasDevice = false;
    state.error = '';
    state.premiumRequired = false;
    emit();
  }

  async function transferToBestDevice() {
    if (sdkDeviceId) {
      const tr = await apiFetch('/me/player', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_ids: [sdkDeviceId], play: true }),
      });
      if (tr && (tr.ok || tr.status === 204)) return true;
    }
    try {
      const devRes = await apiFetch('/me/player/devices');
      if (devRes && devRes.ok) {
        const payload = await devRes.json();
        const list = payload && Array.isArray(payload.devices) ? payload.devices : [];
        const pick = list.find((d) => d && !d.is_restricted && d.id);
        if (pick) {
          const tr = await apiFetch('/me/player', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ device_ids: [pick.id], play: true }),
          });
          if (tr && (tr.ok || tr.status === 204)) return true;
        }
      }
    } catch (e) {
      /* nada */
    }
    return false;
  }

  async function playOnBrowserWithSeeds() {
    if (!sdkDeviceId) return false;
    const uris = await fetchSeedUris();
    if (!uris.length) return false;
    const res = await apiFetch('/me/player/play?device_id=' + encodeURIComponent(sdkDeviceId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uris }),
    });
    return !!(res && (res.ok || res.status === 204));
  }

  async function play() {
    if (!state.connected) return false;
    // Necesario en Chrome/Safari para desbloquear audio del Web Playback SDK
    if (sdkPlayer && typeof sdkPlayer.activateElement === 'function') {
      try {
        await sdkPlayer.activateElement();
      } catch (e) {
        /* nada */
      }
    }
    if (sdkPlayer && state.deviceId && state.deviceId === sdkDeviceId) {
      try {
        await sdkPlayer.resume();
        state.playing = true;
        state.error = '';
        state.updatedAt = performance.now();
        emit();
        return true;
      } catch (e) {
        /* fallback a Web API */
      }
    }
    const q = !state.deviceId && sdkDeviceId ? '?device_id=' + encodeURIComponent(sdkDeviceId) : '';
    const res = await apiFetch('/me/player/play' + q, { method: 'PUT' });
    if (res && (res.ok || res.status === 204)) {
      state.playing = true;
      state.error = '';
      state.updatedAt = performance.now();
      emit();
      setTimeout(pollNow, 350);
      return true;
    }
    if (res && (res.status === 404 || res.status === 403)) {
      // 1) Intentar transferir a cualquier dispositivo disponible primero
      const moved = await transferToBestDevice();
      if (moved) {
        state.playing = true;
        state.error = '';
        state.updatedAt = performance.now();
        emit();
        setTimeout(pollNow, 450);
        return true;
      }
      // 2) Si el navegador está listo, reproducir canciones recientes/guardadas aquí
      const seeded = await playOnBrowserWithSeeds();
      if (seeded) {
        state.playing = true;
        state.deviceId = sdkDeviceId;
        state.error = '';
        state.updatedAt = performance.now();
        emit();
        setTimeout(pollNow, 450);
        return true;
      }
      if (token && (!token.scopeVersion || token.scopeVersion < SCOPE_VERSION)) {
        state.error = 'Reconecta Spotify (clic verde)';
        emit();
        return false;
      }
      if (!sdkDeviceId && !sdkFailed) {
        pendingAutoPlay = true;
        state.error = 'Conectando reproductor...';
        emit();
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = setTimeout(() => {
          pendingTimer = 0;
          if (pendingAutoPlay && !sdkDeviceId) {
            pendingAutoPlay = false;
            state.error = 'Abre Spotify o usa la radio';
            emit();
          }
        }, 5000);
        return false;
      }
      state.error = 'Abre Spotify o usa la radio';
      emit();
    }
    return false;
  }

  async function pause() {
    if (!state.connected) return false;
    if (sdkPlayer && state.deviceId && state.deviceId === sdkDeviceId) {
      try {
        await sdkPlayer.pause();
        state.playing = false;
        state.updatedAt = performance.now();
        emit();
        return true;
      } catch (e) {
        /* fallback a Web API */
      }
    }
    const res = await apiFetch('/me/player/pause', { method: 'PUT' });
    if (res && (res.ok || res.status === 204)) {
      state.playing = false;
      state.updatedAt = performance.now();
      emit();
      setTimeout(pollNow, 350);
      return true;
    }
    return false;
  }

  function toggle() {
    return state.playing ? pause() : play();
  }

  async function next() {
    if (!state.connected) return false;
    const res = await apiFetch('/me/player/next', { method: 'POST' });
    if (res && (res.ok || res.status === 204)) {
      setTimeout(pollNow, 350);
      return true;
    }
    return false;
  }

  async function previous() {
    if (!state.connected) return false;
    const res = await apiFetch('/me/player/previous', { method: 'POST' });
    if (res && (res.ok || res.status === 204)) {
      setTimeout(pollNow, 350);
      return true;
    }
    return false;
  }

  async function seek(seconds) {
    if (!state.connected) return false;
    const ms = Math.max(0, Math.round((Number(seconds) || 0) * 1000));
    state.position = ms / 1000;
    state.updatedAt = performance.now();
    emit();
    const res = await apiFetch('/me/player/seek?position_ms=' + ms, { method: 'PUT' });
    return !!(res && (res.ok || res.status === 204));
  }

  function setVolume(vol) {
    if (!state.connected) return;
    const v = clamp01(Number(vol));
    state.volume = v;
    if (sdkPlayer && state.deviceId && state.deviceId === sdkDeviceId) {
      try {
        sdkPlayer.setVolume(v);
      } catch (e) {
        /* nada */
      }
    }
    if (volTimer) clearTimeout(volTimer);
    volTimer = setTimeout(() => {
      volTimer = 0;
      const pct = Math.round(state.volume * 100);
      apiFetch('/me/player/volume?volume_percent=' + pct, { method: 'PUT' }).catch(() => {});
    }, 180);
  }

  function configure(partial) {
    if (!partial || typeof partial !== 'object') return readConfig();
    const nextCfg = Object.assign({}, readConfig(), partial);
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify({
        clientId: String(nextCfg.clientId || '').trim(),
        redirectUri: String(nextCfg.redirectUri || '').trim(),
      }));
    } catch (e) {
      /* nada */
    }
    state.configured = !!readConfig().clientId;
    emit();
    return readConfig();
  }

  async function finishPopupAuth(code, returnedState) {
    state.connecting = false;
    let saved = null;
    try {
      const raw = sessionStorage.getItem(PKCE_KEY);
      if (raw) saved = JSON.parse(raw);
      sessionStorage.removeItem(PKCE_KEY);
    } catch (e) {
      saved = null;
    }
    if (saved && saved.verifier && (!saved.state || saved.state === returnedState)) {
      const ok = await exchangeCode(code, saved.verifier);
      if (ok) {
        pendingAutoPlay = true;
        startPolling();
        ensureSdk();
      }
    }
    emit();
  }

  /* ---------- arranque y callback OAuth ---------- */
  async function init() {
    if (initDone) return getState();
    initDone = true;
    try {
      const q = new URLSearchParams(location.search);
      const code = q.get('code');
      const returnedState = q.get('state');
      const authErr = q.get('error');

      // Si somos el popup de autorización, avisamos a la ventana principal y cerramos sin recargar el bosque
      if ((code || authErr) && typeof window !== 'undefined' && window.opener && window.opener !== window) {
        try {
          window.opener.postMessage(
            { type: 'regalo-spotify-oauth', code: code || '', state: returnedState || '', error: authErr || '' },
            location.origin
          );
          window.close();
          return getState();
        } catch (e) {
          /* continuar en esta ventana si postMessage falló */
        }
      }

      if (authErr) {
        state.error = 'Conexión cancelada';
        cleanOAuthParams();
        emit();
      } else if (code) {
        let saved = null;
        try {
          const raw = sessionStorage.getItem(PKCE_KEY);
          if (raw) saved = JSON.parse(raw);
          sessionStorage.removeItem(PKCE_KEY);
        } catch (e) {
          saved = null;
        }
        cleanOAuthParams();
        if (saved && saved.verifier && (!saved.state || saved.state === returnedState)) {
          const ok = await exchangeCode(code, saved.verifier);
          if (ok) pendingAutoPlay = true;
        }
      }
    } catch (e) {
      /* entorno sin location.search */
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('message', (ev) => {
        if (!ev || !ev.data || ev.data.type !== 'regalo-spotify-oauth') return;
        if (ev.origin && typeof location !== 'undefined' && ev.origin !== location.origin) return;
        if (ev.data.error) {
          state.connecting = false;
          state.error = 'Conexión cancelada';
          emit();
          return;
        }
        if (ev.data.code) {
          finishPopupAuth(ev.data.code, ev.data.state);
        }
      });
    }

    if (state.connected && token && (!token.scopeVersion || token.scopeVersion < SCOPE_VERSION)) {
      // Token anterior sin permisos de biblioteca/recientes: limpiar para reconexión limpia
      disconnect();
    }
    if (state.connected) {
      startPolling();
      ensureSdk();
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && state.connected) pollNow();
      });
    }
    return getState();
  }

  function cleanOAuthParams() {
    try {
      const u = new URL(location.href);
      u.searchParams.delete('code');
      u.searchParams.delete('state');
      u.searchParams.delete('error');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {
      /* nada */
    }
  }

  R.spotify = {
    init,
    connect,
    disconnect,
    play,
    pause,
    toggle,
    next,
    previous,
    seek,
    setVolume,
    pollNow,
    configure,
    getConfig: readConfig,
    getState,
    onChange,
  };
})();
