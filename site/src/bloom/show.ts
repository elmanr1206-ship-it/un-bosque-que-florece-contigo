import * as THREE from 'three';
import { createBackdrop } from './backdrop';
import { createDust } from './dust';
import { createQrCard } from './qr';
import { createSunflower } from './sunflower';
import { createWordField, loadWordAtlas } from './words';
import {
  BEAT_SECONDS,
  beatPulse,
  clamp,
  clamp01,
  mix,
  smoothstep,
  track,
} from './math';

/**
 * El guion del prototipo.
 *
 * Todo el movimiento sale de un único reloj: la flor se abre, las palabras
 * salen a su encuentro, se ordenan en un corazón y terminan cayendo dentro de
 * la postal. La cámara solo acompaña; nunca da vueltas porque el encuadre es
 * frontal y la obra es simétrica.
 */

const FOV = 42;
const FOV_TAN = Math.tan((FOV / 2) * (Math.PI / 180));
const HEART_Z = 0.84;
const HEART_HEIGHT = 2.24;
const HEART_WIDTH = 2.28;
const CARD_Z = 1.18;

/** Duración del guion BLOOM: del brote a la postal con el QR. */
export const SHOW_DURATION = 22.2;
/** La canción entra en su sección climática a los 27 pulsos. */
export const SONG_OFFSET = 27 * BEAT_SECONDS;

export interface ShowOptions {
  readonly wordsUrl: string;
  readonly qrTarget: string;
  readonly wordmark: string;
  readonly seed?: number;
  readonly wordCount?: number;
  readonly reducedMotion?: boolean;
}

export interface Show {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  resize(width: number, height: number, dpr: number): void;
  update(time: number): void;
  setStage(stage: {
    flower?: boolean;
    dust?: boolean;
    backdrop?: boolean;
    words?: boolean;
    card?: boolean;
  }): void;
  dispose(): void;
}

export async function createShow(options: ShowOptions): Promise<Show> {
  const { wordsUrl, qrTarget, wordmark, seed = 20260913, wordCount = 240 } = options;

  const [atlas, card] = await Promise.all([
    loadWordAtlas(wordsUrl),
    createQrCard(qrTarget, wordmark),
  ]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  scene.add(camera);

  const backdrop = createBackdrop();
  scene.add(backdrop.mesh);

  const sunflower = createSunflower();
  scene.add(sunflower.group);

  const words = createWordField({ atlas, count: wordCount, seed });
  scene.add(words.mesh);

  const dust = createDust(seed + 31);
  scene.add(dust.group);

  card.group.position.set(0, 0.02, CARD_Z);
  scene.add(card.group);
  words.setCollapseCenter(0, 0.06, CARD_Z);

  let aspect = 1;
  let flowerDistance = 4.6;
  let heartDistance = 4.9;
  let distanceKeys: ReadonlyArray<readonly [number, number]> = [
    [0, 5.0],
    [22, 5.0],
  ];
  let wordBoost = 1;
  let flowerOn = true;

  const lookYKeys: ReadonlyArray<readonly [number, number]> = [
    [0, 0.01],
    [6.5, 0.03],
    [9.6, 0.11],
    [11.8, 0.24],
    [15.8, 0.235],
    [18.2, 0.05],
    [22, 0.03],
  ];

  const lookZKeys: ReadonlyArray<readonly [number, number]> = [
    [0, 0.0],
    [7.2, 0.12],
    [11.4, 0.52],
    [16.2, 0.48],
    [18.4, 0.72],
    [22, 0.72],
  ];

  const resize = (width: number, height: number, dpr: number): void => {
    aspect = Math.max(0.35, width / Math.max(1, height));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    // La flor pide un encuadre por ancho mínimo; el corazón manda por alto
    // pero nunca puede recortarse en pantallas estrechas.
    flowerDistance = Math.max(
      4.6,
      2.16 / (2 * FOV_TAN * aspect),
      2.44 / (0.8 * 2 * FOV_TAN * aspect),
    );
    const heartFraction = mix(0.44, 0.72, smoothstep(0.6, 1.55, aspect));
    const heartByHeight = HEART_Z + HEART_HEIGHT / (heartFraction * 2 * FOV_TAN);
    const heartByWidth = HEART_Z + HEART_WIDTH / (0.94 * 2 * FOV_TAN * aspect);
    heartDistance = Math.max(heartByHeight, heartByWidth);
    wordBoost = mix(1.7, 1.0, smoothstep(0.55, 1.35, aspect));

    const zStart = flowerDistance * 1.1;
    const zOpen = flowerDistance * 0.97;
    const zFinal = heartDistance * 1.02;
    distanceKeys = [
      [0, zStart * 1.01],
      [1.9, zStart],
      [3.9, zOpen],
      [7.2, zOpen * 1.02],
      [9.2, mix(zOpen, heartDistance, 0.6)],
      [11.8, heartDistance],
      [15.8, heartDistance * 1.01],
      [17.8, zFinal],
      [22, zFinal],
    ];

    // La constelación de palabras se mide sobre el encuadre real: ninguna
    // palabra debe salir cortada durante el estallido.
    const cloudDistance = Math.max(3.4, zOpen * 0.97 - 0.45);
    const cloudHalfWidth = FOV_TAN * cloudDistance * aspect;
    const cloudHalfHeight = FOV_TAN * cloudDistance;
    words.setCloudScale(
      Math.max(0.45, cloudHalfWidth * 0.72),
      clamp(cloudHalfHeight * 0.86, 0.6, 1.24),
    );

    dust.setPixelScale((height * dpr) / (2 * FOV_TAN));
    backdrop.setResolution(width * dpr, height * dpr);
  };

  const update = (time: number): void => {
    const t = Math.max(0, time);

    /* Flor ------------------------------------------------------------- */
    const open = smoothstep(1.45, 4.35, t);
    const beatBase = beatPulse(t);
    const beatAmount = track(t, [
      [0, 0.18],
      [4, 0.32],
      [8, 0.42],
      [11.5, 0.95],
      [15.8, 0.7],
      [18.6, 0.14],
      [22, 0.08],
    ]);
    const beat = beatBase * beatAmount;

    const dim =
      1 - 0.945 * smoothstep(9.2, 13.0, t) - 0.055 * smoothstep(15.4, 17.8, t);
    const recede = smoothstep(9.2, 14.6, t);
    sunflower.setOpen(open);
    sunflower.setTime(t);
    sunflower.setBeat(beat);
    sunflower.setDim(dim);
    sunflower.setGlow((0.5 + 0.5 * open) * mix(1, 0.3, recede));
    sunflower.group.scale.setScalar(mix(1, 0.5, recede));
    sunflower.group.position.z = -0.22 * recede;
    sunflower.group.visible = flowerOn && t < 18.4;

    backdrop.setGlow(
      track(t, [
        [0, 0.3],
        [4.2, 0.72],
        [8.5, 0.95],
        [13, 1.15],
        [16.4, 0.92],
        [18.8, 0.55],
        [22, 0.48],
      ]),
    );
    backdrop.setTime(t);

    dust.setTime(t);
    dust.setIntensity(
      track(t, [
        [0, 0.55],
        [4, 0.8],
        [9, 1.0],
        [14, 1.1],
        [17, 0.65],
        [19, 0.38],
        [22, 0.32],
      ]),
    );

    /* Cámara ----------------------------------------------------------- */
    const z = track(t, distanceKeys);
    const wander = options.reducedMotion ? 0 : 1;
    camera.position.set(
      (Math.sin(t * 0.19 + 0.7) * 0.04 + Math.sin(t * 0.073) * 0.024) * wander,
      0.045 + Math.sin(t * 0.15 + 0.4) * 0.024 * wander,
      z,
    );
    camera.lookAt(0, track(t, lookYKeys), track(t, lookZKeys));

    /* Palabras --------------------------------------------------------- */
    const phaseA = clamp01((t - 3.25) / 3.9);
    const phaseB = clamp01((t - 9.3) / 4.4);
    const collapse = smoothstep(16.2, 18.5, t);

    words.setTime(t);
    words.setPhases(phaseA, phaseB);
    words.setBeat(beat * 1.35);
    words.setCollapse(collapse);
    words.setOpacity(1);
    words.setWordScale(
      clamp(
        ((z - HEART_Z) / Math.max(0.001, heartDistance - HEART_Z)) * wordBoost,
        0.68,
        1.45,
      ),
    );

    /* Postal ----------------------------------------------------------- */
    const reveal = smoothstep(17.15, 19.15, t);
    const cardFraction = mix(0.46, 0.66, smoothstep(0.6, 1.4, aspect));
    card.setSize((z - CARD_Z) * 2 * FOV_TAN * cardFraction);
    card.setReveal(reveal);
    card.setTime(t);
  };

  return {
    scene,
    camera,
    resize,
    update,
    setStage(stage): void {
      if (stage.flower !== undefined) {
        flowerOn = stage.flower;
        sunflower.group.visible = stage.flower;
      }
      if (stage.dust !== undefined) dust.group.visible = stage.dust;
      if (stage.backdrop !== undefined) backdrop.mesh.visible = stage.backdrop;
      if (stage.words !== undefined) words.mesh.visible = stage.words;
      if (stage.card !== undefined) card.group.visible = stage.card;
    },
    dispose(): void {
      backdrop.dispose();
      sunflower.dispose();
      words.dispose();
      dust.dispose();
      card.dispose();
    },
  };
}
