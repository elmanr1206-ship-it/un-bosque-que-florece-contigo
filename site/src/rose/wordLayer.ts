import * as THREE from 'three';
import type { PhraseAtlasEntry } from './textAtlas';

/**
 * Palabras gigantes que flotan ante la rosa durante el gran plano tipográfico
 * (≈9.1–15.7 s). Son las mismas frases «te amo» del atlas, en gran formato,
 * tono menta y varias superpuestas a la vez, como en los planos macro de los
 * reels de referencia. No son texto de interfaz: viven dentro de la escena y
 * se pintan por delante de los pétalos.
 */

interface WordCue {
  /** Índice de idioma en el atlas (0-based, orden de LANGUAGES). */
  readonly language: number;
  /** Segundo en que aparece. */
  readonly start: number;
  /** Duración total de la aparición. */
  readonly duration: number;
  readonly height: number;
  /** Coordenadas en espacio de cámara: x derecha, y arriba, z negativo al fondo. */
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  readonly rotFrom: number;
  readonly rotTo: number;
  /** Tinta en espacio lineal; el tone mapping la lleva a menta sRGB. */
  readonly tint: readonly [number, number, number];
}

const MINT = [0.26, 0.55, 0.42] as const;
const MINT_LIGHT = [0.34, 0.64, 0.5] as const;
const MINT_DEEP = [0.2, 0.46, 0.38] as const;

const WORD_CUES: readonly WordCue[] = [
  { language: 0, start: 9.15, duration: 1.9, height: 0.23, from: [0.56, 0.16, -1.6], to: [0.44, 0.06, -1.52], rotFrom: -0.1, rotTo: -0.15, tint: MINT },
  { language: 6, start: 9.4, duration: 1.8, height: 0.2, from: [-0.62, -0.34, -1.55], to: [-0.48, -0.4, -1.48], rotFrom: 0.1, rotTo: 0.05, tint: MINT_LIGHT },
  { language: 8, start: 9.65, duration: 1.9, height: 0.19, from: [-0.46, 0.4, -1.7], to: [-0.24, 0.36, -1.62], rotFrom: -0.06, rotTo: 0.03, tint: MINT },
  { language: 7, start: 9.9, duration: 1.8, height: 0.21, from: [0.66, 0.02, -1.55], to: [0.54, 0.16, -1.62], rotFrom: 0.12, rotTo: 0.02, tint: MINT_DEEP },
  { language: 4, start: 10.15, duration: 1.9, height: 0.28, from: [-0.66, 0.06, -1.5], to: [-0.44, -0.14, -1.42], rotFrom: -0.08, rotTo: 0.06, tint: MINT_LIGHT },
  { language: 5, start: 10.4, duration: 1.7, height: 0.25, from: [0.58, 0.36, -1.62], to: [0.34, 0.4, -1.7], rotFrom: 0.07, rotTo: -0.04, tint: MINT },
  { language: 9, start: 10.65, duration: 1.8, height: 0.24, from: [0.5, -0.4, -1.55], to: [-0.5, -0.24, -1.48], rotFrom: -0.09, rotTo: 0.05, tint: MINT_LIGHT },
  { language: 1, start: 10.9, duration: 1.8, height: 0.14, from: [-0.5, -0.4, -1.52], to: [0.36, -0.06, -1.62], rotFrom: 0.04, rotTo: -0.05, tint: MINT },
  { language: 2, start: 11.15, duration: 1.7, height: 0.13, from: [0.2, 0.42, -1.6], to: [-0.4, -0.34, -1.48], rotFrom: -0.05, rotTo: 0.07, tint: MINT_DEEP },
  { language: 11, start: 11.4, duration: 1.8, height: 0.16, from: [-0.58, 0.3, -1.55], to: [0.4, 0.36, -1.65], rotFrom: 0.08, rotTo: -0.03, tint: MINT_LIGHT },
  { language: 16, start: 11.65, duration: 1.7, height: 0.16, from: [0.56, 0.02, -1.65], to: [-0.54, -0.32, -1.5], rotFrom: -0.1, rotTo: 0.04, tint: MINT },
  { language: 3, start: 11.9, duration: 1.8, height: 0.27, from: [-0.48, -0.32, -1.45], to: [0.54, 0.14, -1.58], rotFrom: 0.09, rotTo: -0.05, tint: MINT_LIGHT },
  { language: 10, start: 12.15, duration: 1.7, height: 0.22, from: [0.48, 0.4, -1.6], to: [-0.54, -0.14, -1.48], rotFrom: -0.07, rotTo: 0.06, tint: MINT },
  { language: 12, start: 12.4, duration: 1.8, height: 0.25, from: [-0.44, 0.14, -1.52], to: [0.46, -0.34, -1.62], rotFrom: 0.06, rotTo: -0.08, tint: MINT_LIGHT },
  { language: 18, start: 12.65, duration: 1.6, height: 0.13, from: [0.58, 0.08, -1.62], to: [-0.44, 0.36, -1.52], rotFrom: -0.06, rotTo: 0.05, tint: MINT_DEEP },
  { language: 13, start: 12.9, duration: 1.7, height: 0.15, from: [-0.54, -0.42, -1.55], to: [0.42, 0.4, -1.65], rotFrom: 0.05, rotTo: -0.06, tint: MINT },
  { language: 14, start: 13.15, duration: 1.7, height: 0.2, from: [0.64, -0.34, -1.6], to: [-0.3, -0.44, -1.5], rotFrom: -0.08, rotTo: 0.04, tint: MINT_LIGHT },
  { language: 20, start: 13.4, duration: 1.7, height: 0.17, from: [-0.2, 0.44, -1.62], to: [0.5, 0.3, -1.55], rotFrom: 0.04, rotTo: -0.06, tint: MINT },
  { language: 24, start: 13.65, duration: 1.6, height: 0.21, from: [0.44, 0.42, -1.55], to: [-0.54, 0.16, -1.62], rotFrom: -0.05, rotTo: 0.07, tint: MINT_DEEP },
  { language: 30, start: 13.9, duration: 1.7, height: 0.23, from: [-0.6, -0.08, -1.58], to: [0.24, -0.42, -1.5], rotFrom: 0.07, rotTo: -0.04, tint: MINT_LIGHT },
  { language: 35, start: 14.15, duration: 1.6, height: 0.24, from: [0.58, 0.18, -1.52], to: [-0.48, 0.02, -1.62], rotFrom: -0.1, rotTo: 0.03, tint: MINT },
  { language: 44, start: 14.4, duration: 1.6, height: 0.17, from: [-0.4, 0.4, -1.6], to: [0.54, -0.2, -1.48], rotFrom: 0.05, rotTo: -0.07, tint: MINT_LIGHT },
  { language: 52, start: 14.65, duration: 1.5, height: 0.22, from: [-0.58, -0.34, -1.5], to: [0.42, 0.12, -1.62], rotFrom: -0.06, rotTo: 0.06, tint: MINT },
  { language: 63, start: 14.9, duration: 1.5, height: 0.19, from: [0.52, -0.42, -1.58], to: [-0.46, -0.08, -1.5], rotFrom: 0.08, rotTo: -0.04, tint: MINT_DEEP },
  { language: 78, start: 15.15, duration: 1.4, height: 0.2, from: [-0.34, 0.26, -1.55], to: [0.54, 0.36, -1.62], rotFrom: -0.04, rotTo: 0.05, tint: MINT_LIGHT },
];

const WORD_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uColor;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    float mask = texture2D(uAtlas, vUv).a;
    if (mask < 0.16) discard;
    float alpha = smoothstep(0.16, 0.68, mask) * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const WORD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export interface WordLayer {
  readonly group: THREE.Group;
  update(elapsed: number, globalOpacity: number, liveTime: number): void;
  dispose(): void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function createWordLayer(
  atlasTexture: THREE.Texture,
  entries: PhraseAtlasEntry[],
): WordLayer {
  const group = new THREE.Group();
  group.name = 'floating-words';

  interface Word {
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
    geometry: THREE.PlaneGeometry;
    cue: WordCue;
    height: number;
    aspect: number;
  }

  const words: Word[] = [];

  for (const cue of WORD_CUES) {
    const entry = entries[cue.language];
    if (!entry) continue;

    const [u0, v0, u1, v1] = entry.uvRect;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const posAttr = geometry.getAttribute('position');
    const uvAttr = geometry.getAttribute('uv');
    for (let i = 0; i < posAttr.count; i += 1) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      uvAttr.setXY(i, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v);
    }
    uvAttr.needsUpdate = true;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: atlasTexture },
        uColor: { value: new THREE.Color(cue.tint[0], cue.tint[1], cue.tint[2]) },
        uOpacity: { value: 0 },
      },
      vertexShader: WORD_VERTEX,
      fragmentShader: WORD_FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.visible = false;
    group.add(mesh);

    // Frases muy largas se reducen para no desbordar el encuadre.
    const height = Math.min(cue.height, 1.05 / Math.max(1, entry.aspect));
    words.push({ mesh, material, geometry, cue, height, aspect: entry.aspect });
  }

  return {
    group,
    update(elapsed: number, globalOpacity: number, liveTime: number): void {
      if (globalOpacity <= 0.001) {
        for (const word of words) word.mesh.visible = false;
        return;
      }

      for (const word of words) {
        const { cue, mesh, material, height, aspect } = word;
        const local = (elapsed - cue.start) / cue.duration;
        if (local <= 0 || local >= 1) {
          mesh.visible = false;
          continue;
        }

        mesh.visible = true;
        const fadeIn = smoothstep(0, 0.16, local);
        const fadeOut = 1 - smoothstep(0.72, 1, local);
        const breathe = 0.94 + 0.06 * Math.sin(liveTime * 1.5 + cue.start * 3.1);
        material.uniforms.uOpacity!.value = fadeIn * fadeOut * breathe * 0.9 * globalOpacity;

        const drift = smoothstep(0, 1, local);
        const bob = Math.sin(liveTime * 0.9 + cue.start * 2.3) * 0.008;
        const scale = height * (0.95 + 0.1 * drift);
        mesh.position.set(
          cue.from[0] + (cue.to[0] - cue.from[0]) * drift,
          cue.from[1] + (cue.to[1] - cue.from[1]) * drift + bob,
          cue.from[2] + (cue.to[2] - cue.from[2]) * drift,
        );
        mesh.rotation.z = cue.rotFrom + (cue.rotTo - cue.rotFrom) * drift;
        mesh.scale.set(scale * aspect, scale, 1);
      }
    },
    dispose(): void {
      for (const word of words) {
        group.remove(word.mesh);
        word.geometry.dispose();
        word.material.dispose();
      }
    },
  };
}
