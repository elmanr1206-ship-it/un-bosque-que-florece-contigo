import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/departure-mono/400.css';
import '@fontsource/jetbrains-mono/400.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/intro.css';
import './styles/letter.css';
import './styles/final.css';

import { content } from './content';
import { AudioEngine } from './lib/audio';
import { daysSince, formatLongDate } from './lib/days';
import { byId, copyText, nextFrame, prefersReducedMotion, wait } from './lib/dom';
import { prettyUrl, renderQrSvg, resolveQrTarget } from './lib/qr';
import { LakeScene } from './scenes/lake';
import { HeartScene } from './scenes/heart';
import { SunflowerScene } from './scenes/sunflower';
import type { CanvasScene, SceneContext } from './scenes/base';

type Phase = 'intro' | 'title' | 'lake' | 'heart' | 'sunflower' | 'letter' | 'final';
type SceneName = 'lake' | 'heart' | 'sunflower';

const SCENE_NAMES: readonly SceneName[] = ['lake', 'heart', 'sunflower'];

/* ------------------------------------------------------------------ */
/* DOM                                                                 */
/* ------------------------------------------------------------------ */

const intro = byId<HTMLElement>('intro');
const introKicker = byId('intro-kicker');
const introTitle = byId('intro-title');
const introCaller = byId('intro-caller');
const introWaiting = byId('intro-waiting');
const introHint = byId('intro-hint');
const answerButton = byId<HTMLButtonElement>('answer');

const titleScreen = byId<HTMLElement>('title-screen');
const titleKicker = byId('title-kicker');
const titleWord = byId('title-word');
const titleSub = byId('title-sub');
const bootBox = byId('boot');
const enterHint = byId('enter-hint');

const lakeUi = byId<HTMLElement>('lake-ui');
const lakeKicker = byId('lake-kicker');
const lakeLine = byId('lake-line');
const lakeSub = byId('lake-sub');
const lakeHint = byId('lake-hint');
const lakeContinue = byId<HTMLButtonElement>('lake-continue');
const lakeCopy = document.querySelector<HTMLElement>('.lake-copy');

const heartUi = byId<HTMLElement>('heart-ui');
const heartKicker = byId('heart-kicker');
const heartLine = byId('heart-line');
const heartDays = byId('heart-days');
const heartDaysLabel = byId('heart-days-label');
const heartSub = byId('heart-sub');
const heartHint = byId('heart-hint');
const heartContinue = byId<HTMLButtonElement>('heart-continue');

const sunflowerUi = byId<HTMLElement>('sunflower-ui');
const sunflowerKicker = byId('sunflower-kicker');
const sunflowerLine1 = byId('sunflower-line-1');
const sunflowerLine2 = byId('sunflower-line-2');
const sunflowerHint = byId('sunflower-hint');
const sunflowerContinue = byId<HTMLButtonElement>('sunflower-continue');

const letterScreen = byId<HTMLElement>('letter-screen');
const letterKicker = byId('letter-kicker');
const letterGreeting = byId('letter-greeting');
const letterBody = byId('letter-body');
const letterPs = byId('letter-ps');
const letterSignature = byId('letter-signature');
const letterDate = byId('letter-date');
const letterRevealButton = byId<HTMLButtonElement>('letter-reveal');
const letterContinue = byId<HTMLButtonElement>('letter-continue');
const letterActions = document.querySelector<HTMLElement>('.letter__actions');

const finalScreen = byId<HTMLElement>('final-screen');
const finalKicker = byId('final-kicker');
const finalTitle = byId('final-title');
const qrBox = byId('qr');
const finalCaption = byId('final-caption');
const finalUrl = byId('final-url');
const finalSign = byId('final-sign');
const finalCopy = byId<HTMLButtonElement>('final-copy');
const finalReplay = byId<HTMLButtonElement>('final-replay');
const finalCredits = byId<HTMLButtonElement>('final-credits');
const finalFoot = document.querySelector<HTMLElement>('.final-foot');

const audioUi = byId<HTMLElement>('audio-ui');
const audioToggle = byId<HTMLButtonElement>('audio-toggle');
const songTitle = byId('song-title');
const songArtist = byId('song-artist');
const eqBars = Array.from(document.querySelectorAll<HTMLElement>('.eq i'));

const skipButton = byId<HTMLButtonElement>('skip');
const veil = byId('veil');
const veilLabel = byId('veil-label');
const cursorGlow = byId('cursor-glow');
const toastBox = byId('toast');

const creditsModal = byId<HTMLElement>('credits-modal');
const creditsTitle = byId('credits-title');
const creditsBody = byId('credits-body');
const creditsClose = byId<HTMLButtonElement>('credits-close');

const lakeForeground = byId<HTMLElement>('lake-foreground');
const lakeCanvas = byId<HTMLCanvasElement>('lake-canvas');
const heartCanvas = byId<HTMLCanvasElement>('heart-canvas');
const sunflowerCanvas = byId<HTMLCanvasElement>('sunflower-canvas');

/* ------------------------------------------------------------------ */
/* Estado                                                              */
/* ------------------------------------------------------------------ */

let phase: Phase = 'intro';
let busy = false;
let answering = false;
let booted = false;
let currentDays = 0;
let qrTargetUrl = '';
let toastTimer = 0;
let skipTimer = 0;
let enterTimer = 0;
let waitingTimer = 0;
let waitingIndex = 0;
let lastFocus: HTMLElement | null = null;
let letterToken = 0;

const reducedMotion = prefersReducedMotion();
const scenes = new Map<SceneName, { scene: CanvasScene; canvas: HTMLCanvasElement }>();

const sceneContext: SceneContext = {
  getAudioLevel: () => audio.level,
  getBands: () => audio.bands,
};

const audio = new AudioEngine({
  src: `${import.meta.env.BASE_URL}${content.song.src}`,
  volume: content.song.volume,
  loop: content.song.loop,
  onError: (error) => {
    console.warn('[solaz] No se pudo iniciar el audio:', error);
  },
});

/* ------------------------------------------------------------------ */
/* Textos                                                              */
/* ------------------------------------------------------------------ */

function setText(element: HTMLElement | null, value: string): void {
  if (element) element.textContent = value;
}

function populate(): void {
  document.title = `${content.meta.title} — para ${content.people.her}`;

  setText(introKicker, content.intro.kicker);
  setText(introTitle, content.intro.title);
  setText(introCaller, content.intro.caller);
  setText(introHint, content.intro.hint);
  setText(answerButton, content.intro.answerLabel);
  setText(document.querySelector('.intro__foot'), content.intro.foot);

  setText(titleKicker, content.title.kicker);
  setText(titleWord, content.title.word);
  setText(titleSub, content.title.subtitle);
  setText(enterHint, content.title.enterHint);

  setText(lakeKicker, content.lake.kicker);
  setText(lakeLine, content.lake.line);
  setText(lakeSub, content.lake.lineSecondary);
  setText(lakeHint, content.lake.hint);
  setText(lakeContinue, `${content.lake.continueLabel} →`);
  setText(lakeUi.querySelector('.chapter-date'), content.lake.meta);

  setText(heartKicker, content.heart.kicker);
  setText(heartLine, content.heart.line);
  setText(heartDaysLabel, content.heart.daysLabel);
  setText(heartSub, content.heart.daysFuture);
  setText(heartHint, content.heart.hint);
  setText(heartContinue, `${content.heart.continueLabel} →`);
  setText(heartUi.querySelector('.chapter-date'), content.heart.meta);

  setText(sunflowerKicker, content.sunflower.kicker);
  setText(sunflowerLine1, content.sunflower.line1);
  setText(sunflowerLine2, content.sunflower.line2);
  setText(sunflowerHint, content.sunflower.hint);
  setText(sunflowerContinue, `${content.sunflower.continueLabel} →`);
  setText(sunflowerUi.querySelector('.chapter-date'), content.sunflower.meta);

  setText(letterKicker, content.letter.kicker);
  setText(letterGreeting, content.letter.greeting);
  setText(letterPs, content.letter.ps);
  setText(letterSignature, content.letter.signature);
  setText(letterDate, content.letter.date);
  setText(letterRevealButton, content.letter.revealLabel);
  setText(letterContinue, `${content.letter.continueLabel} →`);

  setText(finalKicker, content.final.kicker);
  setText(finalTitle, content.final.title);
  setText(finalCaption, content.final.caption);
  setText(finalSign, content.final.sign);
  setText(finalCopy, content.final.copyLabel);
  setText(finalReplay, content.final.replayLabel);
  setText(finalCredits, content.final.creditsLabel);
  setText(finalFoot, content.final.foot);

  setText(songTitle, content.song.title);
  setText(songArtist, content.song.artist);

  setText(creditsTitle, content.credits.title);
  setText(creditsClose, content.credits.closeLabel);

  const dates = document.querySelectorAll<HTMLElement>('.chapter-date');
  const dateValues = [content.lake.meta, content.heart.meta, content.sunflower.meta];
  dates.forEach((date, index) => {
    setText(date, dateValues[index] ?? '');
  });

  document.body.dataset.start = formatLongDate(content.meta.startDate);
}

function adaptToTouch(): void {
  if (!window.matchMedia('(pointer: coarse)').matches) return;

  setText(introHint, 'o toca la pantalla');
  setText(enterHint, 'toca para entrar');
  setText(lakeHint, 'desliza · el lago responde');
  setText(heartHint, 'toca · el corazón late');
  setText(sunflowerHint, 'toca la flor · ella te sigue');
}

function buildBoot(): void {
  bootBox.replaceChildren();
  content.title.bootLines.forEach((line, index) => {
    const row = document.createElement('div');
    row.className = 'boot__line';
    if (index === content.title.bootLines.length - 1) row.classList.add('boot__ok');
    const prompt = document.createElement('span');
    prompt.className = 'boot__prompt';
    prompt.textContent = '> ';
    const text = document.createElement('span');
    text.textContent = line.replace(/^>\s*/, '');
    row.append(prompt, text);
    bootBox.append(row);
  });
}

function buildLetter(): void {
  letterBody.replaceChildren();
  content.letter.body.forEach((paragraph) => {
    const p = document.createElement('p');
    p.textContent = paragraph;
    letterBody.append(p);
  });
}

function buildCredits(): void {
  creditsBody.replaceChildren();
  content.credits.lines.forEach((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    creditsBody.append(p);
  });
}

/* ------------------------------------------------------------------ */
/* Escenas                                                             */
/* ------------------------------------------------------------------ */

function ensureScene(name: SceneName): { scene: CanvasScene; canvas: HTMLCanvasElement } {
  const existing = scenes.get(name);
  if (existing) return existing;

  const canvas =
    name === 'lake' ? lakeCanvas : name === 'heart' ? heartCanvas : sunflowerCanvas;
  const scene =
    name === 'lake'
      ? new LakeScene(canvas, sceneContext)
      : name === 'heart'
        ? new HeartScene(canvas, sceneContext)
        : new SunflowerScene(canvas, sceneContext);

  const entry = { scene, canvas };
  scenes.set(name, entry);
  return entry;
}

function activateScene(name: SceneName): void {
  for (const key of SCENE_NAMES) {
    if (key === name) continue;
    const entry = scenes.get(key);
    if (!entry) continue;
    entry.scene.stop();
    entry.canvas.classList.remove('is-active');
  }

  const { scene, canvas } = ensureScene(name);
  scene.start();
  canvas.classList.add('is-active');
  scene.resize();
}

function deactivateScenes(): void {
  for (const key of SCENE_NAMES) {
    const entry = scenes.get(key);
    if (!entry) continue;
    entry.scene.stop();
    entry.canvas.classList.remove('is-active');
  }
}

/* ------------------------------------------------------------------ */
/* UI helpers                                                          */
/* ------------------------------------------------------------------ */

function hideChapterUis(): void {
  lakeUi.hidden = true;
  heartUi.hidden = true;
  sunflowerUi.hidden = true;
}

function toast(message: string): void {
  window.clearTimeout(toastTimer);
  toastBox.textContent = message;
  toastBox.hidden = false;
  toastTimer = window.setTimeout(() => {
    toastBox.hidden = true;
  }, 2400);
}

async function veilTransition(label: string, work: () => Promise<void> | void): Promise<void> {
  if (busy) return;
  busy = true;
  veilLabel.textContent = label;
  veil.classList.add('is-on');
  await wait(reducedMotion ? 250 : 760);

  try {
    await work();
  } finally {
    await wait(reducedMotion ? 100 : 320);
    veil.classList.remove('is-on');
  }

  await wait(reducedMotion ? 220 : 780);
  busy = false;
}

function showSkipFor(ms = 7500): void {
  window.clearTimeout(skipTimer);
  skipButton.hidden = true;
  skipTimer = window.setTimeout(() => {
    if (phase === 'lake' || phase === 'heart' || phase === 'sunflower') {
      skipButton.hidden = false;
    }
  }, ms);
}

function hideSkip(): void {
  window.clearTimeout(skipTimer);
  skipButton.hidden = true;
}

function animateDays(element: HTMLElement, target: number): void {
  if (reducedMotion) {
    element.textContent = String(target);
    return;
  }
  const start = performance.now();
  const duration = 2400;
  const tick = (now: number): void => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = String(Math.round(eased * target));
    if (progress < 1) requestAnimationFrame(tick);
    else element.textContent = String(target);
  };
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ */
/* Intro                                                               */
/* ------------------------------------------------------------------ */

function startWaitingLines(): void {
  const lines = content.intro.waitingLines;
  if (!lines.length) return;

  const showNext = (): void => {
    if (phase !== 'intro') return;
    const line = lines[waitingIndex % lines.length] ?? '';
    waitingIndex += 1;
    introWaiting.textContent = line;
    introWaiting.classList.add('is-visible');
    waitingTimer = window.setTimeout(() => {
      introWaiting.classList.remove('is-visible');
      waitingTimer = window.setTimeout(showNext, 900);
    }, 2500);
  };

  waitingTimer = window.setTimeout(showNext, 1600);
}

async function answer(): Promise<void> {
  if (phase !== 'intro' || answering) return;
  answering = true;

  window.clearTimeout(waitingTimer);
  introWaiting.classList.remove('is-visible');
  setText(introKicker, 'conectando…');
  void audio.unlockAndPlay();

  intro.classList.add('is-leaving');
  await wait(reducedMotion ? 220 : 1050);
  intro.hidden = true;

  phase = 'title';
  await showScreen(titleScreen);
  revealAudioUi();
  void bootSequence();
}

async function bootSequence(): Promise<void> {
  buildBoot();
  const lines = Array.from(bootBox.children) as HTMLElement[];

  for (const line of lines) {
    await wait(reducedMotion ? 80 : 520);
    line.classList.add('is-visible');
  }

  await wait(reducedMotion ? 120 : 700);
  enterHint.hidden = false;
  booted = true;

  enterTimer = window.setTimeout(() => {
    if (phase === 'title') void enterLake();
  }, 4800);
}

/* ------------------------------------------------------------------ */
/* Capítulos                                                           */
/* ------------------------------------------------------------------ */

async function showScreen(element: HTMLElement): Promise<void> {
  element.hidden = false;
  await nextFrame();
  element.classList.add('is-visible');
}

async function enterLake(): Promise<void> {
  if (phase !== 'title' || !booted) return;
  phase = 'lake';
  window.clearTimeout(enterTimer);
  hideSkip();

  await veilTransition(`${content.lake.kicker}`, async () => {
    titleScreen.hidden = true;
    hideChapterUis();
    lakeUi.hidden = false;

    lakeCopy?.classList.remove('is-visible');
    lakeSub.classList.remove('is-visible');

    activateScene('lake');
    lakeForeground.classList.add('is-visible');
    await wait(reducedMotion ? 80 : 500);
    lakeCopy?.classList.add('is-visible');

    window.setTimeout(() => {
      if (phase === 'lake') lakeSub.classList.add('is-visible');
    }, reducedMotion ? 1200 : 4600);

    showSkipFor(9000);
  });

  audio.fadeTo(content.song.volume, 2.4);
}

async function enterHeart(): Promise<void> {
  if (phase !== 'lake') return;
  phase = 'heart';
  hideSkip();

  await veilTransition(content.heart.kicker, async () => {
    lakeForeground.classList.remove('is-visible');
    hideChapterUis();
    heartUi.hidden = false;

    heartDays.textContent = '0';
    heartDays.setAttribute(
      'aria-label',
      `${currentDays} ${currentDays === 1 ? 'día' : 'días'} desde el ${formatLongDate(content.meta.startDate)}`,
    );

    activateScene('heart');
    showSkipFor(9000);
  });

  animateDays(heartDays, currentDays);
}

async function enterSunflower(): Promise<void> {
  if (phase !== 'heart') return;
  phase = 'sunflower';
  hideSkip();

  await veilTransition(content.sunflower.kicker, async () => {
    hideChapterUis();
    sunflowerUi.hidden = false;
    activateScene('sunflower');
    showSkipFor(10000);
  });
}

async function enterLetter(): Promise<void> {
  if (phase !== 'sunflower') return;
  phase = 'letter';
  hideSkip();

  await veilTransition(content.letter.kicker, async () => {
    hideChapterUis();
    deactivateScenes();
    letterScreen.hidden = false;
    letterScreen.classList.add('is-visible');
    letterScreen.scrollTop = 0;
    prepareLetter();
  });

  void revealLetter();
  audio.fadeTo(content.song.volume * 0.8, 2);
}

async function enterFinal(): Promise<void> {
  if (phase !== 'letter') return;
  phase = 'final';
  hideSkip();

  await veilTransition(content.final.kicker, async () => {
    letterScreen.classList.remove('is-visible');
    await wait(reducedMotion ? 50 : 400);
    letterScreen.hidden = true;

    await prepareFinal();
    finalScreen.hidden = false;
    await nextFrame();
    finalScreen.classList.add('is-visible');
  });
}

function advance(): void {
  if (busy) return;
  if (phase === 'lake') void enterHeart();
  else if (phase === 'heart') void enterSunflower();
  else if (phase === 'sunflower') void enterLetter();
}

/* ------------------------------------------------------------------ */
/* Carta                                                               */
/* ------------------------------------------------------------------ */

function letterItems(): HTMLElement[] {
  return [
    ...(Array.from(letterBody.children) as HTMLElement[]),
    letterPs,
    letterSignature,
    letterDate,
  ];
}

function prepareLetter(): void {
  letterToken += 1;
  for (const item of letterItems()) item.classList.remove('is-visible');
  letterActions?.classList.remove('is-visible');
  letterRevealButton.hidden = false;
  letterRevealButton.textContent = content.letter.revealLabel;
}

async function revealLetter(): Promise<void> {
  const token = (letterToken += 1);
  const items = letterItems();

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item || token !== letterToken) return;
    item.classList.add('is-visible');

    // La botonera aparece pronto para que "mostrar todo" sea usable.
    if (index === 1) letterActions?.classList.add('is-visible');

    await wait(reducedMotion ? 40 : 430);
  }

  if (token !== letterToken) return;
  letterActions?.classList.add('is-visible');
  letterRevealButton.hidden = true;
}

function revealEverything(): void {
  letterToken += 1;
  for (const item of letterItems()) item.classList.add('is-visible');
  letterActions?.classList.add('is-visible');
  letterRevealButton.hidden = true;
}

/* ------------------------------------------------------------------ */
/* Final                                                               */
/* ------------------------------------------------------------------ */

const EMBLEM = `
  <div class="qr-emblem" aria-hidden="true">
    <svg viewBox="0 0 100 100" role="presentation">
      <g fill="#f5b82e">
        <ellipse cx="50" cy="24" rx="7" ry="18" />
        <ellipse cx="50" cy="76" rx="7" ry="18" />
        <ellipse cx="24" cy="50" rx="18" ry="7" />
        <ellipse cx="76" cy="50" rx="18" ry="7" />
        <ellipse cx="31" cy="31" rx="7" ry="17" transform="rotate(-45 31 31)" />
        <ellipse cx="69" cy="31" rx="7" ry="17" transform="rotate(45 69 31)" />
        <ellipse cx="31" cy="69" rx="7" ry="17" transform="rotate(45 31 69)" />
        <ellipse cx="69" cy="69" rx="7" ry="17" transform="rotate(-45 69 69)" />
      </g>
      <circle cx="50" cy="50" r="20" fill="#0d1526" />
      <circle cx="50" cy="50" r="7" fill="#f5b82e" />
    </svg>
  </div>
`;

async function prepareFinal(): Promise<void> {
  qrTargetUrl = resolveQrTarget(content.final.qrTarget, window.location.href);

  try {
    const svg = await renderQrSvg(qrTargetUrl);
    qrBox.innerHTML = `${svg}${EMBLEM}`;
  } catch (error) {
    console.warn('[solaz] No se pudo generar el QR:', error);
    qrBox.innerHTML = `<p class="qr-error">${content.final.caption}</p>`;
  }

  finalUrl.hidden = !content.final.showUrl;
  setText(finalUrl, prettyUrl(qrTargetUrl));
}

/* ------------------------------------------------------------------ */
/* Audio UI                                                            */
/* ------------------------------------------------------------------ */

function revealAudioUi(): void {
  audioUi.hidden = false;
  updateAudioUi();
  void nextFrame().then(() => audioUi.classList.add('is-visible'));
}

function updateAudioUi(): void {
  const muted = audio.muted;
  audioToggle.classList.toggle('is-muted', muted);
  audioToggle.setAttribute('aria-pressed', String(muted));
  audioToggle.setAttribute(
    'aria-label',
    muted ? 'Activar música' : 'Silenciar música',
  );
}

function updateEqBars(): void {
  const bands = audio.bands;
  eqBars.forEach((bar, index) => {
    const value = bands[index] ?? 0;
    bar.style.height = `${3 + value * 11}px`;
  });
}

/* ------------------------------------------------------------------ */
/* Créditos                                                            */
/* ------------------------------------------------------------------ */

function openCredits(): void {
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  creditsModal.hidden = false;
  creditsClose.focus({ preventScroll: true });
}

function closeCredits(): void {
  creditsModal.hidden = true;
  lastFocus?.focus({ preventScroll: true });
}

function trapCreditsFocus(event: KeyboardEvent): void {
  if (creditsModal.hidden || event.key !== 'Tab') return;
  const focusable = creditsModal.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
  );
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/* ------------------------------------------------------------------ */
/* Easter egg: escribir "aló"                                          */
/* ------------------------------------------------------------------ */

let typedBuffer = '';
let lastEgg = 0;

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function trackEasterEgg(key: string): void {
  if (key.length !== 1) return;
  const normalized = normalizeKey(key);
  if (!/^[a-zñ]$/.test(normalized)) return;

  typedBuffer = `${typedBuffer}${normalized}`.slice(-8);
  if (!typedBuffer.endsWith('alo')) return;

  const now = Date.now();
  if (now - lastEgg < 8000) return;
  lastEgg = now;

  typedBuffer = '';
  toast(content.easterEgg.toast);
  burstPetals();
}

function burstPetals(): void {
  if (reducedMotion) return;

  const colors = ['#f5b82e', '#ffd870', '#e8a7b0', '#7ea6d9'];
  for (let i = 0; i < 22; i += 1) {
    const petal = document.createElement('span');
    petal.className = 'petal-burst';
    petal.textContent = '✳';
    petal.style.color = colors[i % colors.length] ?? '#f5b82e';
    petal.style.left = `${48 + (Math.random() * 10 - 5)}%`;
    petal.style.top = `${42 + (Math.random() * 10 - 5)}%`;
    petal.style.fontSize = `${10 + Math.random() * 14}px`;
    document.body.append(petal);

    const dx = (Math.random() * 2 - 1) * 260;
    const dy = -80 - Math.random() * 260;
    const rot = (Math.random() * 2 - 1) * 320;

    const animation = petal.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4) rotate(0deg)', opacity: 0 },
        {
          transform: `translate(calc(-50% + ${dx * 0.35}px), calc(-50% + ${dy * 0.35}px)) scale(1) rotate(${rot * 0.4}deg)`,
          opacity: 1,
          offset: 0.25,
        },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.7) rotate(${rot}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 1800 + Math.random() * 900,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      },
    );

    animation.finished.finally(() => petal.remove()).catch(() => petal.remove());
  }
}

/* ------------------------------------------------------------------ */
/* Puntero                                                             */
/* ------------------------------------------------------------------ */

let glowRaf = 0;
let glowX = window.innerWidth / 2;
let glowY = window.innerHeight / 2;

function handlePointer(event: PointerEvent): void {
  glowX = event.clientX;
  glowY = event.clientY;

  document.documentElement.style.setProperty('--px', String((event.clientX / window.innerWidth) * 2 - 1));
  document.documentElement.style.setProperty('--py', String((event.clientY / window.innerHeight) * 2 - 1));

  if (glowRaf) return;
  glowRaf = requestAnimationFrame(() => {
    glowRaf = 0;
    cursorGlow.classList.add('is-visible');
    cursorGlow.style.transform = `translate3d(${glowX - 210}px, ${glowY - 210}px, 0)`;
  });
}

/* ------------------------------------------------------------------ */
/* Eventos                                                             */
/* ------------------------------------------------------------------ */

function bindEvents(): void {
  answerButton.addEventListener('click', () => void answer());

  intro.addEventListener('click', (event) => {
    if (event.target instanceof HTMLButtonElement) return;
    void answer();
  });

  titleScreen.addEventListener('click', () => {
    if (phase === 'title' && booted) void enterLake();
  });

  lakeContinue.addEventListener('click', () => advance());
  heartContinue.addEventListener('click', () => advance());
  sunflowerContinue.addEventListener('click', () => advance());

  skipButton.addEventListener('click', (event) => {
    event.stopPropagation();
    advance();
  });

  letterRevealButton.addEventListener('click', () => revealEverything());
  letterContinue.addEventListener('click', () => void enterFinal());

  audioToggle.addEventListener('click', () => {
    if (phase === 'intro') return;
    audio.toggleMute();
    updateAudioUi();
  });

  finalCopy.addEventListener('click', async () => {
    const ok = await copyText(qrTargetUrl);
    toast(ok ? content.final.copiedLabel : 'no se pudo copiar');
    if (!ok) return;
    finalCopy.textContent = content.final.copiedLabel;
    window.setTimeout(() => {
      finalCopy.textContent = content.final.copyLabel;
    }, 2400);
  });

  finalReplay.addEventListener('click', () => {
    veil.classList.add('is-on');
    veilLabel.textContent = content.meta.title;
    window.setTimeout(() => window.location.reload(), reducedMotion ? 200 : 900);
  });

  finalCredits.addEventListener('click', openCredits);
  creditsClose.addEventListener('click', closeCredits);
  creditsModal.addEventListener('click', (event) => {
    if (event.target === creditsModal) closeCredits();
  });

  window.addEventListener('pointermove', handlePointer, { passive: true });

  window.addEventListener('pointerdown', (event) => {
    if (phase === 'heart') {
      scenes.get('heart')?.scene.start();
      const heart = scenes.get('heart')?.scene;
      if (heart instanceof HeartScene) heart.pulse();
    }

    if (phase === 'lake' || phase === 'sunflower') {
      scenes.get(phase)?.scene.setPointer(event.clientX, event.clientY);
    }
  });

  window.addEventListener('keydown', (event) => {
    trapCreditsFocus(event);
    trackEasterEgg(event.key);

    if (!creditsModal.hidden) {
      if (event.key === 'Escape') closeCredits();
      return;
    }

    if (event.key === 'Escape') {
      return;
    }

    if (event.target instanceof HTMLElement) {
      if (event.target.closest('button') && (event.key === 'Enter' || event.key === ' ')) return;
    }

    if (phase === 'intro') {
      event.preventDefault();
      void answer();
      return;
    }

    if (phase === 'title') {
      if (booted) {
        event.preventDefault();
        void enterLake();
      }
      return;
    }

    if (
      (phase === 'lake' || phase === 'heart' || phase === 'sunflower') &&
      (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault();
      advance();
      return;
    }
  });

  window.addEventListener('resize', () => {
    for (const { scene } of scenes.values()) scene.resize();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const { scene } of scenes.values()) scene.stop();
    } else if (phase === 'lake' || phase === 'heart' || phase === 'sunflower') {
      scenes.get(phase)?.scene.start();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Arranque                                                            */
/* ------------------------------------------------------------------ */

function startLoop(): void {
  let eqTick = 0;
  const loop = (): void => {
    audio.tick();
    eqTick += 1;
    if (eqTick % 4 === 0) updateEqBars();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function init(): void {
  populate();
  adaptToTouch();
  buildBoot();
  buildLetter();
  buildCredits();

  currentDays = daysSince(content.meta.startDate);
  heartDays.textContent = String(currentDays);

  bindEvents();
  startLoop();
  startWaitingLines();

  if (window.matchMedia('(pointer: coarse)').matches) {
    cursorGlow.hidden = true;
  }
}

init();
