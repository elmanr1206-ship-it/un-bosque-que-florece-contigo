import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/400.css';

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { AsciiPass } from '../ascii/ascii';
import { AudioEngine } from '../lib/audio';
import { FilmShader } from './film';
import { BEAT_SECONDS, smoothstep } from './math';
import { createShow } from './show';

/**
 * Entrada aislada del prototipo BLOOM.
 *
 * `bloom.html?t=12.4` congela el guion en un instante concreto: es la vía para
 * revisar el encuadre sin depender del reloj. Sin `t`, corre solo y el primer
 * gesto enciende la música alineada con el pulso de la escena.
 */

const LEGACY_BLOOM = {
  qrTarget: 'self',
  wordmark: 'SOLAZ',
  song: { src: 'audio/so-fine.mp3', volume: 0.55, loop: true },
} as const;

const params = new URLSearchParams(window.location.search);

const parsedFreeze = Number.parseFloat(params.get('t') ?? '');
const freeze = Number.isFinite(parsedFreeze) ? Math.max(0, parsedFreeze) : null;
const seed = Number.parseInt(params.get('seed') ?? '', 10);
const countParam = Number.parseInt(params.get('count') ?? '', 10);
const audioEnabled = params.get('audio') !== '0' && freeze === null;
const rawRender = params.has('raw');
const asciiDisabled = params.get('ascii') === '0';
const bloomParam = Number.parseFloat(params.get('bloom') ?? '');
const stage = params.get('only');

const END_TIME = 22.2;
const SONG_OFFSET_BEATS = 27;
const SONG_OFFSET = SONG_OFFSET_BEATS * BEAT_SECONDS;

function resolveTarget(): string {
  const target = LEGACY_BLOOM.qrTarget;
  if (target !== 'self') return target;

  const url = new URL(window.location.href);
  url.hash = '';
  url.search = '';
  if (url.pathname.endsWith('/bloom.html')) {
    url.pathname = url.pathname.slice(0, -'bloom.html'.length);
  }
  return url.toString();
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#bloom-canvas');
  if (!canvas) return;

  await Promise.all([
    document.fonts.load('italic 130px "Instrument Serif"').catch(() => undefined),
    document.fonts.load('400 64px "JetBrains Mono"').catch(() => undefined),
  ]);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 1);

  const defaultCount = window.innerWidth < 720 ? 140 : 250;

  const show = await createShow({
    wordsUrl: `${import.meta.env.BASE_URL}textures/bloom/words.json`,
    qrTarget: resolveTarget(),
    wordmark: LEGACY_BLOOM.wordmark,
    seed: Number.isFinite(seed) ? seed : 20260913,
    wordCount: Number.isFinite(countParam)
      ? Math.min(420, Math.max(80, countParam))
      : defaultCount,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(show.scene, show.camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    Number.isFinite(bloomParam) ? bloomParam : 0.34,
    0.72,
    Number.isFinite(bloomParam) ? 0.62 : 0.92,
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const ascii = new AsciiPass();
  ascii.setTone(0.26, 0.86);
  ascii.setEdges(0.32, 0.2);
  ascii.setFloor(0.09);
  composer.addPass(ascii);

  const film = new ShaderPass(FilmShader);
  composer.addPass(film);

  if (stage === 'words') {
    show.setStage({ flower: false, dust: false, backdrop: false });
  } else if (stage === 'flower') {
    show.setStage({ words: false, dust: false, card: false });
  } else if (stage === 'none') {
    show.setStage({ flower: false, dust: false, backdrop: false, words: false, card: false });
  }

  const resize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    ascii.setViewport(width, height, dpr);
    show.resize(width, height, dpr);
    renderer.setClearColor(0x000000, 1);
  };

  resize();
  window.addEventListener('resize', resize);

  const audio = audioEnabled
    ? new AudioEngine({
        src: `${import.meta.env.BASE_URL}${LEGACY_BLOOM.song.src}`,
        volume: LEGACY_BLOOM.song.volume,
        loop: LEGACY_BLOOM.song.loop,
        onError: (error) => {
          console.warn('[bloom] No se pudo iniciar el audio:', error);
        },
      })
    : null;

  let audioStarted = false;
  const unlockAudio = (): void => {
    if (!audio || audioStarted) return;
    audioStarted = true;

    const duration = Number.isFinite(audio.element.duration) ? audio.element.duration : 0;
    const start = SONG_OFFSET + time;
    audio.element.currentTime = duration > 0 ? start % duration : start;
    void audio.unlockAndPlay();
  };

  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio);

  let time = freeze ?? 0;
  let last = performance.now();

  const restart = (): void => {
    time = 0;
    if (audio && audioStarted) {
      const duration = Number.isFinite(audio.element.duration) ? audio.element.duration : 0;
      audio.element.currentTime = duration > 0 ? SONG_OFFSET % duration : SONG_OFFSET;
    }
  };

  window.addEventListener('keydown', (event) => {
    if (event.key === 'r' || event.key === 'R') restart();
  });

  const start = performance.now();
  let lastHud = 0;

  const frame = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;

    if (freeze !== null) {
      time = freeze;
    } else {
      time += dt;
      // Con música, el reloj de la escena sale del propio elemento de audio:
      // si el navegador baja de frames o bufferea, la flor no se desalinea
      // del pulso de la canción.
      if (audio && audioStarted) {
        const element = audio.element;
        const duration = Number.isFinite(element.duration) ? element.duration : 0;
        if (!element.paused && element.readyState >= 2) {
          let songTime = element.currentTime - SONG_OFFSET;
          if (duration > 0 && songTime < -1) songTime += duration;
          if (songTime >= 0) time = songTime;
        }
      }
      if (time > END_TIME) time = END_TIME;
      if (time < 0) time = 0;
    }

    show.update(time);

    ascii.setAmount(asciiDisabled ? 0 : 1 - smoothstep(1.9, 4.8, time));

    const fade = smoothstep(0.12, 1.3, time);
    const filmUniforms = film.uniforms;
    if (filmUniforms.uFade) filmUniforms.uFade.value = fade;
    if (filmUniforms.uTime) filmUniforms.uTime.value = time;

    if (rawRender) renderer.render(show.scene, show.camera);
    else composer.render();

    if (now - lastHud > 150) {
      lastHud = now;
      document.body.dataset.t = time.toFixed(2);
      if (audio) {
        document.body.dataset.audio = audioStarted
          ? audio.element.paused
            ? 'paused'
            : 'playing'
          : 'idle';
      }
    }

    if (!document.body.dataset.ready) {
      document.body.dataset.ready = '1';
      // Solo para medir en desarrollo; no se muestra nada en pantalla.
      console.info('[bloom] listo en %d ms', Math.round(performance.now() - start));
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

void boot();
