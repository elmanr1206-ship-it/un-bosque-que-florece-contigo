import * as THREE from 'three';

/**
 * Fondo: un degradado cálido casi negro, con un sol muy difuso detrás de la
 * flor. Es el único "decorado" de la escena; todo lo demás sale de la flor.
 */

const VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  uniform float uGlow;
  uniform vec2 uResolution;
  uniform float uTime;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    // El halo se mide en píxeles, no en el plano: así el fondo respira igual
    // en un móvil estrecho y en un monitor ancho.
    vec2 p = gl_FragCoord.xy / max(uResolution, vec2(1.0)) - 0.5;
    p.x *= uResolution.x / max(uResolution.y, 1.0);
    float d = length(p);

    vec3 outer = vec3(0.0006, 0.0008, 0.0014);
    vec3 inner = vec3(0.028, 0.0145, 0.0048);
    float glow = exp(-d * d * 13.0) * 0.9 + exp(-d * d * 3.4) * 0.22;
    vec3 color = outer + inner * glow * uGlow;

    // Un sol apenas insinuado arriba a la izquierda.
    vec2 sunP = p - vec2(-0.20, 0.20);
    float sun = smoothstep(0.20, 0.0, length(sunP));
    color += vec3(0.026, 0.0135, 0.0042) * sun * uGlow * 0.5;

    // Un poco de materia en el fondo para que el negro no sea plano.
    float fleck = hash(floor(gl_FragCoord.xy * 0.55));
    color += (fleck - 0.5) * 0.0012;
    color *= 1.0 + sin(uTime * 0.12) * 0.015;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export interface Backdrop {
  readonly mesh: THREE.Mesh;
  setGlow(value: number): void;
  setTime(seconds: number): void;
  setResolution(width: number, height: number): void;
  dispose(): void;
}

export function createBackdrop(): Backdrop {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uGlow: { value: 0.6 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uTime: { value: 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    depthWrite: false,
    depthTest: true,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(64, 42), material);
  mesh.position.z = -9;
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  return {
    mesh,
    setGlow(value: number): void {
      material.uniforms.uGlow!.value = value;
    },
    setTime(seconds: number): void {
      material.uniforms.uTime!.value = seconds;
    },
    setResolution(width: number, height: number): void {
      material.uniforms.uResolution!.value.set(width, height);
    },
    dispose(): void {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
