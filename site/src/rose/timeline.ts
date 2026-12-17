import * as THREE from 'three';
import { BEAT_SECONDS } from '../lib/math';

/**
 * Línea de tiempo de la rosa de texto.
 *
 * Porte de `language-of-love` (MIT): los mismos actos (capullo, tallo, floración
 * y gran plano tipográfico) sin contadores ni cita final, porque SOLAZ no
 * muestra ningún texto de interfaz. La cita se sustituye por la postal QR.
 */

export type PhaseId = 'bud' | 'stem' | 'bloom';

export interface PhaseInfo {
  id: PhaseId;
  startSec: number;
}

/** Duración de la coreografía de la rosa. */
export const ROSE_DURATION = 25.0;

/** La postal empieza a revelarse y la rosa se atenúa detrás de ella. */
export const CARD_REVEAL_START = 22.1;
export const CARD_REVEAL_END = 24.5;
export const ROSE_DIM_START = 21.9;
export const ROSE_DIM_END = 24.3;

/** La fase de la rosa termina cuando la postal ya está asentada. */
export const SHOW_DURATION = 25.35;

/** La canción entra en su sección climática a los 27 pulsos. */
export const SONG_OFFSET = 27 * BEAT_SECONDS;

export const PHASES: PhaseInfo[] = [
  { id: 'bud', startSec: 0.0 },
  { id: 'stem', startSec: 3.0 },
  { id: 'bloom', startSec: 5.5 },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function quintic(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

interface CameraKeyframe {
  time: number;
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

// Coreografía original de `language-of-love` (MIT), que es justo la que se ve
// en los reels de referencia: capullo, barrido del tallo, floración y macro
// tipográfico dentro de la flor.
const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  { time: 0.0, pos: new THREE.Vector3(0.0, 0.75, 8.6), target: new THREE.Vector3(0.0, 0.58, 0.0) },
  { time: 2.2, pos: new THREE.Vector3(0.18, 0.85, 6.4), target: new THREE.Vector3(0.0, 0.55, 0.0) },
  { time: 3.8, pos: new THREE.Vector3(0.75, 1.35, 5.8), target: new THREE.Vector3(0.0, -0.25, 0.0) },
  { time: 5.5, pos: new THREE.Vector3(2.85, 4.15, 6.15), target: new THREE.Vector3(0.0, -0.35, 0.0) },
  { time: 8.8, pos: new THREE.Vector3(1.85, 5.25, 4.55), target: new THREE.Vector3(0.0, 0.18, 0.0) },
  { time: 10.3, pos: new THREE.Vector3(-0.28, 3.35, 1.15), target: new THREE.Vector3(0.0, 0.38, 0.0) },
  { time: 12.2, pos: new THREE.Vector3(-1.45, 1.78, 1.85), target: new THREE.Vector3(0.05, 0.55, 0.15) },
  { time: 14.3, pos: new THREE.Vector3(0.95, 1.32, 2.15), target: new THREE.Vector3(0.22, 0.58, 0.22) },
  { time: 15.8, pos: new THREE.Vector3(2.45, -0.85, 3.55), target: new THREE.Vector3(0.0, -0.15, 0.0) },
  { time: 17.5, pos: new THREE.Vector3(3.65, 0.95, 4.15), target: new THREE.Vector3(0.0, -0.45, 0.0) },
  { time: 20.4, pos: new THREE.Vector3(2.45, 3.15, 7.25), target: new THREE.Vector3(0.0, -0.65, 0.0) },
  { time: 23.2, pos: new THREE.Vector3(-0.32, 2.55, 9.15), target: new THREE.Vector3(0.0, -0.85, 0.0) },
  { time: 25.0, pos: new THREE.Vector3(0.0, 2.45, 9.95), target: new THREE.Vector3(0.0, -0.95, 0.0) },
];

const posCurve = new THREE.CatmullRomCurve3(
  CAMERA_KEYFRAMES.map((k) => k.pos),
  false,
  'catmullrom',
  0.42,
);

const targetCurve = new THREE.CatmullRomCurve3(
  CAMERA_KEYFRAMES.map((k) => k.target),
  false,
  'catmullrom',
  0.42,
);

function timeToCurveU(elapsed: number): number {
  const t = clamp(elapsed, 0, ROSE_DURATION);
  const n = CAMERA_KEYFRAMES.length;
  for (let i = 0; i < n - 1; i++) {
    const k0 = CAMERA_KEYFRAMES[i];
    const k1 = CAMERA_KEYFRAMES[i + 1];
    if (!k0 || !k1) continue;
    if (t <= k1.time) {
      const local = (t - k0.time) / Math.max(0.0001, k1.time - k0.time);
      const u0 = i / (n - 1);
      const u1 = (i + 1) / (n - 1);
      return u0 + (u1 - u0) * local;
    }
  }
  return 1.0;
}

export interface TimelineSnapshot {
  elapsed: number;
  progress: number;
  activePhase: PhaseId;
  gatherProgress: number;
  stemProgress: number;
  bloomProgress: number;
  macroDim: number;
  isComplete: boolean;
}

export function evaluateTimeline(elapsedRaw: number): TimelineSnapshot {
  const elapsed = clamp(elapsedRaw, 0, ROSE_DURATION);
  const progress = elapsed / ROSE_DURATION;

  let activePhase: PhaseId = 'bud';
  if (elapsed >= 5.5) activePhase = 'bloom';
  else if (elapsed >= 3.0) activePhase = 'stem';

  // Acto 1: los pétalos se reúnen desde la deriva cósmica en un capullo.
  const gatherProgress = 0.12 + 0.88 * quintic(elapsed / 4.25);

  // Acto 2: el tallo esmeralda se cristaliza hacia abajo con hojas y sépalos.
  const stemProgress = quintic((elapsed - 2.4) / 3.15);

  // Acto 3: despliegue de pétalos de fuera hacia dentro.
  const bloomProgress = quintic((elapsed - 5.35) / 6.4);

  // Separación macro durante el plano tipográfico (10.0s -> 15.6s).
  const macroIn = smoothstep(10.0, 11.2, elapsed);
  const macroOut = 1.0 - smoothstep(14.7, 15.65, elapsed);
  const macroDim = macroIn * macroOut;

  return {
    elapsed,
    progress,
    activePhase,
    gatherProgress,
    stemProgress,
    bloomProgress,
    macroDim,
    isComplete: elapsed >= ROSE_DURATION,
  };
}

export function sampleCameraCurve(
  elapsed: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): void {
  const u = timeToCurveU(elapsed);
  posCurve.getPointAt(u, outPos);
  targetCurve.getPointAt(u, outTarget);
}
