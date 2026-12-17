import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { clamp01, smoothstep } from '../lib/math';
import type { QrCard } from '../lib/qrCard';
import { buildRoseGeometryBuffers, type PackedAttributeBuffers } from './roseGeometry';
import { createRoseMaterial } from './roseShaders';
import { createLanguageTextAtlas } from './textAtlas';
import { createWordLayer } from './wordLayer';
import {
  ROSE_DIM_END,
  ROSE_DIM_START,
  evaluateTimeline,
  sampleCameraCurve,
} from './timeline';

/**
 * Escenario de la rosa de texto (porte de `language-of-love`, MIT).
 *
 * Mantiene la coreografía original de 25 s (capullo, tallo, floración y gran
 * plano tipográfico) sin OrbitControls ni tooltips: SOLAZ no muestra ningún
 * texto de interfaz. Al final la rosa se atenúa y deja paso a la postal QR.
 */

const CARD_DISTANCE = 3.0;
const CARD_MAX_HEIGHT_RATIO = 0.74;

export interface RoseStage {
  attachCard(card: QrCard): void;
  resize(width: number, height: number, dpr: number): void;
  render(time: number, liveTime: number, delta: number, cardReveal: number): void;
  dispose(): void;
}

function buildInstancedGeometry(
  plane: THREE.PlaneGeometry,
  buffers: PackedAttributeBuffers,
): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  geometry.instanceCount = buffers.count;
  geometry.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(buffers.uvRect, 4));
  geometry.setAttribute(
    'aScatterPosScale',
    new THREE.InstancedBufferAttribute(buffers.scatterPosScale, 4),
  );
  geometry.setAttribute('aBudPosAspect', new THREE.InstancedBufferAttribute(buffers.budPosAspect, 4));
  geometry.setAttribute('aBudRot', new THREE.InstancedBufferAttribute(buffers.budRot, 4));
  geometry.setAttribute('aBloomPosLayer', new THREE.InstancedBufferAttribute(buffers.bloomPosLayer, 4));
  geometry.setAttribute('aBloomRot', new THREE.InstancedBufferAttribute(buffers.bloomRot, 4));
  geometry.setAttribute('aColorPart', new THREE.InstancedBufferAttribute(buffers.colorPart, 4));
  geometry.setAttribute('aBudColorSeed', new THREE.InstancedBufferAttribute(buffers.budColorSeed, 4));
  geometry.setAttribute('aTiming', new THREE.InstancedBufferAttribute(buffers.timing, 2));
  return geometry;
}

export async function createRoseStage(renderer: THREE.WebGLRenderer): Promise<RoseStage> {
  const atlas = await createLanguageTextAtlas(renderer);
  const data = buildRoseGeometryBuffers(atlas.entries);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030305');

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);
  camera.position.set(0, 0.85, 8.8);
  scene.add(camera);

  // Palabras gigantes en primer plano durante el plano tipográfico.
  const wordLayer = createWordLayer(atlas.texture, atlas.entries);
  camera.add(wordLayer.group);

  // La postal QR se dibuja en su propia escena, después del post-proceso,
  // para que el tone mapping del bloom no apague el papel crema ni el QR.
  const cardScene = new THREE.Scene();
  const cardCamera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);
  cardScene.add(cardCamera);

  const roseGroup = new THREE.Group();
  scene.add(roseGroup);

  const plane = new THREE.PlaneGeometry(1, 1);
  const baseGeometry = buildInstancedGeometry(plane, data.base);
  const petalGeometry = buildInstancedGeometry(plane, data.petals);
  plane.dispose();

  const material = createRoseMaterial(atlas.texture);

  const baseMesh = new THREE.Mesh(baseGeometry, material);
  baseMesh.frustumCulled = false;
  baseMesh.renderOrder = 0;

  const petalMesh = new THREE.Mesh(petalGeometry, material);
  petalMesh.frustumCulled = false;
  petalMesh.renderOrder = 1;

  roseGroup.add(baseMesh);
  roseGroup.add(petalMesh);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // Mismos parámetros que `language-of-love`: un halo contenido que mantiene
  // el magenta profundo y no quema las frases en los primeros planos.
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.45, 0.62);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const desiredPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const currentLookAt = new THREE.Vector3(0, 0.72, 0);
  const cameraOffset = new THREE.Vector3();
  let card: QrCard | null = null;
  let snapped = false;
  let disposed = false;

  return {
    attachCard(nextCard: QrCard): void {
      card?.group.removeFromParent();
      card = nextCard;
      nextCard.group.position.set(0, 0, -CARD_DISTANCE);
      cardCamera.add(nextCard.group);
    },

    resize(width: number, height: number, dpr: number): void {
      if (disposed) return;
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
      bloomPass.setSize(width, height);

      cardCamera.aspect = camera.aspect;
      cardCamera.fov = camera.fov;
      cardCamera.updateProjectionMatrix();

      if (card) {
        const visibleHeight =
          2 * CARD_DISTANCE * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const visibleWidth = visibleHeight * camera.aspect;
        const heightByViewport = Math.min(
          visibleHeight * CARD_MAX_HEIGHT_RATIO * 1.06,
          visibleWidth * 1.06,
        );
        card.setSize(heightByViewport);
      }
    },

    render(time: number, liveTime: number, delta: number, cardReveal: number): void {
      if (disposed) return;

      const snapshot = evaluateTimeline(time);
      const reveal = clamp01(cardReveal);
      const dim = smoothstep(ROSE_DIM_START, ROSE_DIM_END, time);

      material.uniforms.uTime!.value = liveTime;
      material.uniforms.uGatherProgress!.value = snapshot.gatherProgress;
      material.uniforms.uStemProgress!.value = snapshot.stemProgress;
      material.uniforms.uBloomProgress!.value = snapshot.bloomProgress;
      material.uniforms.uMacroDim!.value = snapshot.macroDim;
      material.uniforms.uSceneOpacity!.value =
        (1 - 0.78 * dim) * (1 - 0.72 * snapshot.macroDim);

      if (time >= 16.5) {
        roseGroup.rotation.y += delta * 0.068;
      } else {
        roseGroup.rotation.y = Math.sin(liveTime * 0.25) * 0.03;
      }

      sampleCameraCurve(snapshot.elapsed, desiredPos, desiredTarget);

      // Acercamiento suave en el retrato final para que la rosa llene el cuadro.
      const heroZoom = 1 - 0.2 * smoothstep(16.6, 18.4, snapshot.elapsed);
      cameraOffset.copy(desiredPos).sub(desiredTarget).multiplyScalar(heroZoom);
      desiredPos.copy(desiredTarget).add(cameraOffset);

      // En vertical la cámara se aleja apenas para que la rosa quepa entera.
      if (camera.aspect < 1) {
        const fit = Math.min(1.12, 0.92 / Math.max(camera.aspect, 0.45));
        cameraOffset.copy(desiredPos).sub(desiredTarget).multiplyScalar(fit);
        desiredPos.copy(desiredTarget).add(cameraOffset);
      }

      if (!snapped) {
        camera.position.copy(desiredPos);
        currentLookAt.copy(desiredTarget);
        snapped = true;
      } else {
        const damp = 1 - Math.exp(-delta * 5.8);
        camera.position.lerp(desiredPos, damp);
        currentLookAt.lerp(desiredTarget, damp);
      }
      camera.lookAt(currentLookAt);

      if (card) {
        card.setReveal(reveal);
        card.setTime(liveTime);
      }

      wordLayer.update(
        snapshot.elapsed,
        snapshot.macroDim * (1 - smoothstep(0, 0.2, reveal)),
        liveTime,
      );

      // El bloom se apaga en cuanto empieza a revelarse la postal.
      bloomPass.strength =
        0.24 * (1 - smoothstep(0, 0.45, reveal)) * (1 - 0.78 * snapshot.macroDim);

      composer.render();

      // La postal se pinta encima, en sRGB directo y sin bloom ni tone mapping.
      if (card && reveal > 0.001) {
        cardCamera.position.copy(camera.position);
        cardCamera.quaternion.copy(camera.quaternion);
        const previousAutoClear = renderer.autoClear;
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(cardScene, cardCamera);
        renderer.autoClear = previousAutoClear;
      }
    },

    dispose(): void {
      disposed = true;
      if (card) cardCamera.remove(card.group);
      card = null;
      roseGroup.remove(baseMesh);
      roseGroup.remove(petalMesh);
      baseGeometry.dispose();
      petalGeometry.dispose();
      material.dispose();
      camera.remove(wordLayer.group);
      wordLayer.dispose();
      scene.remove(camera);
      atlas.dispose();
      bloomPass.dispose();
      composer.dispose();
    },
  };
}
