import * as THREE from 'three';
import { seededRandom } from './math';

/**
 * Polvo y bokeh. Son las partículas que dan profundidad y hacen que el
 * encuadre se sienta fotografiado, no dibujado.
 */

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec4 aSeed;

  uniform float uTime;
  uniform float uPixelScale;
  uniform float uIntensity;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.20 + aSeed.x * 6.2831) * 0.07;
    p.y += cos(uTime * 0.16 + aSeed.y * 6.2831) * 0.13;
    p.z += sin(uTime * 0.13 + aSeed.z * 6.2831) * 0.09;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelScale / max(-mv.z, 0.25);

    float twinkle = 0.55 + 0.45 * sin(uTime * 0.7 + aSeed.w * 6.2831);
    vAlpha = uIntensity * twinkle;
    vColor = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.90, 0.70), aSeed.z);
  }
`;

const FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = smoothstep(0.5, 0.04, d);
    alpha *= alpha;
    gl_FragColor = vec4(vColor, alpha * vAlpha);
  }
`;

export interface Dust {
  readonly group: THREE.Group;
  setTime(seconds: number): void;
  setPixelScale(value: number): void;
  setIntensity(value: number): void;
  dispose(): void;
}

interface DustLayer {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  geometry: THREE.BufferGeometry;
  baseIntensity: number;
}

function createLayer(
  count: number,
  random: () => number,
  sizeRange: readonly [number, number],
  spread: number,
  intensity: number,
): DustLayer {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count * 4);

  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (random() * 2 - 1) * spread;
    positions[i * 3 + 1] = (random() * 2 - 1) * spread * 0.72;
    positions[i * 3 + 2] = -1.8 + random() * 4.4;

    sizes[i] = sizeRange[0] + Math.pow(random(), 1.7) * (sizeRange[1] - sizeRange[0]);
    seeds[i * 4] = random();
    seeds[i * 4 + 1] = random();
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelScale: { value: 900 },
      uIntensity: { value: intensity },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return { points, material, geometry, baseIntensity: intensity };
}

export function createDust(seed = 7719): Dust {
  const random = seededRandom(seed);
  const group = new THREE.Group();

  const fine = createLayer(190, random, [0.006, 0.018], 2.4, 0.5);
  fine.points.renderOrder = 2;
  group.add(fine.points);

  const bokeh = createLayer(26, random, [0.05, 0.13], 2.8, 0.11);
  bokeh.points.renderOrder = 3;
  group.add(bokeh.points);

  const layers = [fine, bokeh];

  return {
    group,
    setTime(seconds: number): void {
      for (const layer of layers) layer.material.uniforms.uTime!.value = seconds;
    },
    setPixelScale(value: number): void {
      for (const layer of layers) layer.material.uniforms.uPixelScale!.value = value;
    },
    setIntensity(value: number): void {
      for (const layer of layers) {
        layer.material.uniforms.uIntensity!.value = layer.baseIntensity * value;
      }
    },
    dispose(): void {
      for (const layer of layers) {
        layer.geometry.dispose();
        layer.material.dispose();
      }
    },
  };
}
