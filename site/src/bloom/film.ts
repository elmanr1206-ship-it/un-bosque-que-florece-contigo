import * as THREE from 'three';

/**
 * Acabado fílmico: aberración cromática mínima, viñeta, grano y un fundido.
 * Todo en un solo pase, después del ASCII y antes de la pantalla.
 */

export const FilmShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uFade: { value: 1 },
    uGrain: { value: 0.045 },
    uVignette: { value: 0.55 },
    uAberration: { value: 0.0016 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFade;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uAberration;

    varying vec2 vUv;

    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 uv = vUv;

      // Un temblor de puerta de proyector, casi imperceptible.
      uv.x += sin(uTime * 0.63) * 0.00012;
      uv.y += cos(uTime * 0.47 + 1.7) * 0.00010;

      vec2 center = uv - 0.5;
      float r2 = dot(center, center);
      vec2 shift = center * uAberration * (0.3 + r2 * 2.6);

      vec3 color = vec3(
        texture2D(tDiffuse, uv + shift).r,
        texture2D(tDiffuse, uv).g,
        texture2D(tDiffuse, uv - shift).b
      );

      // Grado: sombras tibias, altas luces apenas doradas.
      color *= vec3(1.018, 1.0, 0.968);
      color += vec3(0.0016, 0.0011, 0.0007) * (1.0 - color);

      // Viñeta suave, de fotografía analógica.
      float vignette = smoothstep(0.92, 0.16, r2 * 1.85);
      color *= mix(1.0, vignette, uVignette);

      // Grano: menos visible en las altas luces, como el negativo real.
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      float grain = hash(gl_FragCoord.xy * 0.92 + vec2(uTime * 71.3, uTime * 47.9));
      color += (grain - 0.5) * uGrain * (1.0 - smoothstep(0.62, 1.0, luma) * 0.7);

      color *= uFade;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
