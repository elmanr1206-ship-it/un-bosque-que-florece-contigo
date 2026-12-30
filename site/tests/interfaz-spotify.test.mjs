import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPOTIFY_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'spotify.js'), 'utf8');
const ISLA_SRC = fs.readFileSync(path.join(SITE, 'regalo', 'isla.js'), 'utf8');

function makeEnv({ search = '', clientId = '', fetchImpl = null, storedToken = null } = {}) {
  const localMap = new Map();
  const sessionMap = new Map();
  if (storedToken) localMap.set('regalo.spotify.token.v1', JSON.stringify(storedToken));

  const assignedUrls = [];
  const replacedUrls = [];
  const fetchCalls = [];
  const headChildren = [];

  const localStorage = {
    getItem: (k) => (localMap.has(k) ? localMap.get(k) : null),
    setItem: (k, v) => localMap.set(k, String(v)),
    removeItem: (k) => localMap.delete(k),
  };
  const sessionStorage = {
    getItem: (k) => (sessionMap.has(k) ? sessionMap.get(k) : null),
    setItem: (k, v) => sessionMap.set(k, String(v)),
    removeItem: (k) => sessionMap.delete(k),
  };

  const location = {
    origin: 'http://127.0.0.1:5173',
    pathname: '/regalo/',
    search,
    hash: '',
    get href() {
      return this.origin + this.pathname + this.search + this.hash;
    },
    assign(url) {
      assignedUrls.push(String(url));
    },
  };

  const history = {
    replaceState(_st, _t, url) {
      replacedUrls.push(String(url));
      const u = new URL(String(url), location.origin);
      location.pathname = u.pathname;
      location.search = u.search;
      location.hash = u.hash;
    },
  };

  const fetch = async (url, opts = {}) => {
    fetchCalls.push({ url: String(url), method: opts.method || 'GET', body: opts.body, headers: opts.headers });
    if (fetchImpl) return fetchImpl(String(url), opts);
    return { ok: true, status: 204, json: async () => ({}), clone() { return this; } };
  };

  const sandbox = {
    console,
    Math,
    Map,
    Set,
    Promise,
    Date,
    JSON,
    URL,
    URLSearchParams,
    TextEncoder,
    Uint8Array,
    Uint8ClampedArray,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    crypto: crypto.webcrypto,
    isFinite,
    parseInt,
    parseFloat,
    Number,
    String,
    Object,
    Array,
    encodeURIComponent,
    localStorage,
    sessionStorage,
    location,
    history,
    fetch,
    performance: { now: () => 1000 },
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    document: {
      hidden: false,
      head: { appendChild: (el) => headChildren.push(el) },
      createElement: (tag) => ({ tagName: tag.toUpperCase() }),
      addEventListener: () => {},
    },
    REGALO_SPOTIFY_CONFIG: clientId !== null ? { clientId } : undefined,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(SPOTIFY_SRC, ctx, { filename: 'spotify.js' });
  return { sandbox, sp: sandbox.REGALO.spotify, localMap, sessionMap, assignedUrls, replacedUrls, fetchCalls, headChildren };
}

describe('Spotify · integración OAuth PKCE y Web API', () => {
  it('sin Client ID no hace peticiones ni redirige y devuelve missing_client_id', async () => {
    const env = makeEnv();
    const st0 = await env.sp.init();
    expect(st0.configured).toBe(false);
    expect(st0.connected).toBe(false);
    expect(env.fetchCalls).toEqual([]);
    expect(env.headChildren).toEqual([]);

    const res = await env.sp.connect();
    expect(res).toEqual({ ok: false, reason: 'missing_client_id' });
    expect(env.assignedUrls).toEqual([]);
  });

  it('con Client ID genera PKCE S256 y redirige a accounts.spotify.com', async () => {
    const env = makeEnv({ clientId: 'test-client-123' });
    await env.sp.init();
    const res = await env.sp.connect();
    expect(res).toEqual({ ok: true, mode: 'redirect' });
    expect(env.assignedUrls.length).toBe(1);
    const u = new URL(env.assignedUrls[0]);
    expect(u.origin).toBe('https://accounts.spotify.com');
    expect(u.pathname).toBe('/authorize');
    expect(u.searchParams.get('client_id')).toBe('test-client-123');
    expect(u.searchParams.get('response_type')).toBe('code');
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:5173/regalo/');
    const pkce = JSON.parse(env.sessionMap.get('regalo.spotify.pkce.v1'));
    expect(pkce.verifier.length).toBe(64);
    expect(pkce.state).toBe(u.searchParams.get('state'));
  });

  it('al volver del callback intercambia el código por token y limpia la URL', async () => {
    const env = makeEnv({
      clientId: 'test-client-123',
      search: '?code=abc999&state=st-ok&hora=14',
      fetchImpl: async (url) => {
        if (url.includes('/api/token')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ access_token: 'tok-1', refresh_token: 'ref-1', expires_in: 3600 }),
            clone() { return this; },
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            is_playing: true,
            progress_ms: 42000,
            item: { name: 'Ojitos Lindos', duration_ms: 258000, artists: [{ name: 'Bad Bunny' }, { name: 'Bomba Estéreo' }] },
            device: { id: 'dev-1', name: 'Teléfono', volume_percent: 70 },
          }),
          clone() { return this; },
        };
      },
    });
    env.sessionMap.set('regalo.spotify.pkce.v1', JSON.stringify({ verifier: 'ver-1', state: 'st-ok' }));
    await env.sp.init();
    await env.sp.pollNow();

    const st = env.sp.getState();
    expect(st.connected).toBe(true);
    expect(st.playing).toBe(true);
    expect(st.label).toBe('Ojitos Lindos · Bad Bunny, Bomba Estéreo');
    expect(st.duration).toBeCloseTo(258, 2);
    expect(st.volume).toBeCloseTo(0.7, 2);
    expect(env.replacedUrls[0]).toBe('/regalo/?hora=14');
    expect(env.localMap.has('regalo.spotify.token.v1')).toBe(true);
  });

  it('controles play/pause/next/previous/seek y disconnect funcionan correctamente', async () => {
    const env = makeEnv({
      clientId: 'test-client-123',
      storedToken: { access_token: 'tok-live', refresh_token: 'ref-1', expires_at: Date.now() + 3600_000, scopeVersion: 2 },
    });
    await env.sp.init();
    await env.sp.play();
    await env.sp.pause();
    await env.sp.next();
    await env.sp.previous();
    await env.sp.seek(65);

    const endpoints = env.fetchCalls.map((c) => c.method + ' ' + c.url.replace('https://api.spotify.com/v1', ''));
    expect(endpoints).toContain('PUT /me/player/play');
    expect(endpoints).toContain('PUT /me/player/pause');
    expect(endpoints).toContain('POST /me/player/next');
    expect(endpoints).toContain('POST /me/player/previous');
    expect(endpoints).toContain('PUT /me/player/seek?position_ms=65000');

    env.sp.disconnect();
    expect(env.sp.getState().connected).toBe(false);
    expect(env.localMap.has('regalo.spotify.token.v1')).toBe(false);
  });

  it('isla.js se integra con REGALO.spotify y vuelve al MP3 local al desconectar', () => {
    const listeners = new Set();
    let spSt = {
      configured: true,
      connected: true,
      playing: true,
      title: 'Canción',
      artist: 'Artista',
      label: 'Canción · Artista',
      duration: 200,
      position: 30,
      volume: 0.6,
      error: '',
    };
    const calls = [];
    const fakeSpotify = {
      init: async () => spSt,
      getState: () => spSt,
      onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
      connect: async () => ({ ok: true }),
      disconnect: () => {
        calls.push('disconnect');
        spSt = Object.assign({}, spSt, { connected: false, playing: false });
        for (const fn of listeners) fn(spSt);
      },
      play: () => { calls.push('play'); },
      pause: () => { calls.push('pause'); },
      next: () => { calls.push('next'); },
      previous: () => { calls.push('previous'); },
      seek: (s) => { calls.push('seek:' + Math.round(s)); },
      setVolume: (v) => { calls.push('vol:' + Math.round(v * 100)); },
    };

    const makeEl = (tag) => {
      const el = {
        tagName: tag.toUpperCase(),
        style: {},
        dataset: {},
        children: [],
        hidden: false,
        disabled: false,
        value: '',
        textContent: '',
        _attrs: new Map(),
        _listeners: new Map(),
        _classes: new Set(),
        classList: { toggle: () => {}, remove: () => {}, add: () => {}, contains: () => false },
        setAttribute: (k, v) => el._attrs.set(k, String(v)),
        getAttribute: (k) => (el._attrs.has(k) ? el._attrs.get(k) : null),
        addEventListener: (t, fn) => { if (!el._listeners.has(t)) el._listeners.set(t, []); el._listeners.get(t).push(fn); },
        fire: (t) => { for (const fn of el._listeners.get(t) || []) fn({ preventDefault() {}, stopPropagation() {}, target: el }); },
        appendChild: (c) => { el.children.push(c); return c; },
        contains: (n) => n === el || el.children.some((c) => c.contains(n)),
        matches: () => false,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 156 }),
        getContext: () => ({
          imageSmoothingEnabled: false,
          clearRect() {}, fillRect() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, drawImage() {},
        }),
      };
      return el;
    };

    const doc = {
      body: makeEl('body'),
      documentElement: makeEl('html'),
      activeElement: null,
      hidden: false,
      fonts: { ready: { then: () => {} } },
      createElement: makeEl,
      addEventListener: () => {},
    };
    const sandbox = {
      console, Math, Map, Set, Promise, Date, JSON, isFinite, parseInt, parseFloat, Number, String, Object, Array,
      document: doc,
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      performance: { now: () => 1000 },
      setTimeout: (fn) => { fn(); return 0; },
      clearTimeout: () => {},
      matchMedia: () => ({ matches: false }),
      addEventListener: () => {},
      REGALO: { spotify: fakeSpotify },
    };
    sandbox.window = sandbox;
    const ctx = vm.createContext(sandbox);
    vm.runInContext(ISLA_SRC, ctx, { filename: 'isla.js' });

    const root = makeEl('div');
    const api = sandbox.REGALO.isla.init({ root, scale: 3, reduced: false });
    api.expand();
    for (let i = 0; i < 30; i++) api.tick(0.02, { night: 0, hour: 14 }, 1 + i * 0.02);

    expect(api.status().spotifyConnected).toBe(true);
    expect(api.status().label).toBe('Canción · Artista');

    const hit = root.children[1];
    const btnPlay = hit.children[0];
    const btnSpotify = hit.children[3];
    const btnPrev = hit.children[4];
    const btnNext = hit.children[5];

    btnPlay.fire('click');
    btnNext.fire('click');
    btnPrev.fire('click');
    expect(calls).toEqual(['pause', 'next', 'previous']);

    btnSpotify.fire('click');
    expect(api.status().spotifyConnected).toBe(false);
    expect(api.status().label).toBe('So Fine · Mint Condition');
  });
});
