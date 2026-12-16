import * as THREE from 'three';
import { content } from '../content';
import { CanvasScene, type SceneContext } from './base';

const PHOTO_ASPECT = 3044 / 1712;
const HORIZON = 0.404;

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uPhoto;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uTime;
  uniform float uAudio;
  uniform float uPhase;
  uniform float uReveal;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  vec3 grade(vec3 c, float phase) {
    float l = dot(c, vec3(0.299, 0.587, 0.114));

    // Tinte nocturno: azul en las sombras, neutro en las luces.
    vec3 tint = mix(vec3(0.74, 0.86, 1.10), vec3(1.04, 1.00, 1.00), phase);
    vec3 col = c * tint;

    // Azul profundo en las zonas sin luz, sin borrar el color de la foto.
    col = mix(col, vec3(0.014, 0.030, 0.064), (1.0 - smoothstep(0.0, 0.24, l)) * 0.45);

    // Las luces del lugar conservan su color: azul del puente, ámbar de la casa.
    col += c * smoothstep(0.22, 0.9, l) * 0.22;
    return col;
  }

  void main() {
    vec2 uv = vUv;
    vec2 px = uv * uResolution;

    // Rejilla de puntos (dot-matrix). El tamaño se mide en píxeles CSS.
    float pitch = 6.2 + uAudio * 1.4;
    vec2 cell = floor(px / pitch);
    vec2 local = fract(px / pitch) - 0.5;
    vec2 cellCenter = (cell + 0.5) * pitch / uResolution;

    float aspect = uResolution.x / uResolution.y;
    float depth = smoothstep(0.1, 1.0, 1.0 - uv.y);
    vec2 parallax = uPointer * vec2(0.014, 0.009) * (0.35 + depth * 0.9);

    // object-fit: cover, con un pequeño zoom para que el parallax no muestre bordes.
    vec2 imgUv = cellCenter;
    if (aspect > ${PHOTO_ASPECT.toFixed(5)}) {
      imgUv.y = (imgUv.y - 0.5) * (${PHOTO_ASPECT.toFixed(5)} / aspect) + 0.5;
    } else {
      imgUv.x = (imgUv.x - 0.5) * (aspect / ${PHOTO_ASPECT.toFixed(5)}) + 0.5;
    }
    imgUv = (imgUv - 0.5) * 1.05 + 0.5;
    imgUv += parallax;

    // Ondulación del agua: solo por debajo de la orilla.
    float water = smoothstep(${HORIZON.toFixed(4)}, ${HORIZON.toFixed(4)} - 0.30, imgUv.y);
    if (imgUv.y < ${HORIZON.toFixed(4)}) {
      float ripple =
        sin(imgUv.y * 240.0 + uTime * 1.25) * 0.0016 +
        sin(imgUv.x * 120.0 - uTime * 0.9) * 0.0011 +
        noise(vec2(imgUv.x * 24.0, imgUv.y * 90.0 - uTime * 0.5)) * 0.0018;
      imgUv.x += ripple * (0.35 + water);
    }

    imgUv = clamp(imgUv, vec2(0.002), vec2(0.998));

    vec3 photo = texture2D(uPhoto, imgUv).rgb;
    float lum = dot(photo, vec3(0.299, 0.587, 0.114));

    // Cada punto respira con la canción y con la luz de la foto.
    float radius = (0.24 + 0.36 * sqrt(lum)) * (0.92 + uAudio * 0.30);
    float dist = length(local);
    float dotMask = smoothstep(radius + 0.045, radius - 0.055, dist);

    float reveal = smoothstep(hash12(cell * 0.37) - 0.18, hash12(cell * 0.37) + 0.06, uReveal);
    dotMask *= reveal;

    vec3 col = grade(photo, uPhase);
    col *= 0.82 + 0.56 * smoothstep(0.0, 0.9, lum);
    col += vec3(0.16, 0.10, 0.02) * pow(lum, 3.2);

    // Fondo: noche profunda con un halo tenue alrededor de cada punto.
    vec3 background = vec3(0.010, 0.016, 0.032);
    background += vec3(0.010, 0.018, 0.038) * smoothstep(0.0, 1.0, 1.0 - uv.y);
    background += vec3(0.008, 0.018, 0.038) * water;
    float halo = smoothstep(0.9, 0.1, dist) * 0.14 * lum;
    vec3 color = background + col * dotMask + col * halo * (1.0 - dotMask);

    // Estrellas: solo en el cielo alto y en las celdas más oscuras.
    float sky = smoothstep(${HORIZON.toFixed(4)}, 0.85, imgUv.y);
    float starSeed = hash12(cell + 19.7);
    float star = step(0.9955, starSeed);
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.8 + starSeed * 60.0);
    color += vec3(0.75, 0.84, 1.0) * star * twinkle * sky * (1.0 - smoothstep(0.03, 0.16, lum));

    // Destellos en el agua.
    float sparkle = pow(
      max(0.0, sin(imgUv.y * 420.0 - uTime * 2.1 + noise(imgUv * vec2(36.0, 9.0)) * 7.0)),
      14.0
    );
    color += vec3(1.0, 0.72, 0.30) * sparkle * water * (0.08 + uAudio * 0.22);

    // Viñeta y grano.
    vec2 q = uv - 0.5;
    color *= 1.0 - dot(q, q) * 0.62;
    float grain = hash12(px + fract(uTime) * 371.0) - 0.5;
    color += grain * 0.018;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const fireflyVertex = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uDpr;
  uniform float uAudio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.22 + aPhase * 6.283) * 0.028;
    p.y += cos(uTime * 0.18 + aPhase * 4.1) * 0.02;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float flicker = 0.5 + 0.5 * sin(uTime * 2.3 + aPhase * 21.0);
    gl_PointSize = aSize * uDpr * (0.9 + flicker * 0.9 + uAudio * 0.7);

    vColor = aColor;
    vAlpha = 0.2 + flicker * 0.8;
  }
`;

const fireflyFragment = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = smoothstep(0.5, 0.05, d);
    float core = smoothstep(0.16, 0.0, d);
    gl_FragColor = vec4(vColor + core * 0.35, alpha * vAlpha * 0.75);
  }
`;

export class LakeScene extends CanvasScene {
  private readonly uniforms: {
    uPhoto: { value: THREE.Texture };
    uResolution: { value: THREE.Vector2 };
    uPointer: { value: THREE.Vector2 };
    uTime: { value: number };
    uAudio: { value: number };
    uPhase: { value: number };
    uReveal: { value: number };
  };

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  private readonly photoTexture: THREE.Texture;
  private readonly fireflies: THREE.Points;
  private readonly fireflyMaterial: THREE.ShaderMaterial;
  private fullPhotoLoaded = false;

  constructor(canvas: HTMLCanvasElement, context: SceneContext) {
    super(canvas, context, 1.5);

    this.photoTexture = this.createPlaceholderTexture();
    this.uniforms = {
      uPhoto: { value: this.photoTexture },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uPointer: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uAudio: { value: 0 },
      uPhase: { value: 0.18 },
      uReveal: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    this.scene.add(quad);

    this.camera.position.set(0, 0, 1);
    this.camera.lookAt(0, 0, 0);

    this.fireflyMaterial = new THREE.ShaderMaterial({
      vertexShader: fireflyVertex,
      fragmentShader: fireflyFragment,
      uniforms: {
        uTime: { value: 0 },
        uDpr: { value: this.dpr },
        uAudio: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    this.fireflies = this.createFireflies();
    this.fireflies.renderOrder = 2;
    this.scene.add(this.fireflies);

    this.loadPhoto();
    this.resize();
  }

  protected onResize(width: number, height: number): void {
    this.uniforms.uResolution.value.set(width, height);
    this.fireflyMaterial.uniforms.uDpr!.value = this.dpr;
  }

  protected draw(_delta: number, time: number): void {
    const audio = this.context.getAudioLevel();
    const reveal = Math.min(1, Math.max(0, (time - 0.15) / 2.4));
    const phase = 0.18 + 0.82 * Math.min(1, Math.max(0, (time - 1.2) / 55));

    this.uniforms.uTime.value = time;
    this.uniforms.uAudio.value = audio;
    this.uniforms.uReveal.value = reveal * reveal * (3 - 2 * reveal);
    this.uniforms.uPhase.value = phase;
    this.uniforms.uPointer.value.copy(this.smoothPointer);

    this.fireflyMaterial.uniforms.uTime!.value = time;
    this.fireflyMaterial.uniforms.uAudio!.value = audio;
    this.fireflies.position.x = this.smoothPointer.x * 0.02;
    this.fireflies.position.y = this.smoothPointer.y * 0.012;

    this.renderer.render(this.scene, this.camera);
  }

  private createPlaceholderTexture(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 9;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createLinearGradient(0, 0, 0, 9);
      gradient.addColorStop(0, '#070b14');
      gradient.addColorStop(0.55, '#16294a');
      gradient.addColorStop(0.62, '#2e4d7b');
      gradient.addColorStop(1, '#070b14');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 16, 9);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
  }

  private loadPhoto(): void {
    const base = import.meta.env.BASE_URL;
    const loader = new THREE.TextureLoader();

    loader.load(
      `${base}images/lake-night-tiny.jpg`,
      (tiny) => {
        if (this.fullPhotoLoaded) {
          tiny.dispose();
          return;
        }
        tiny.colorSpace = THREE.SRGBColorSpace;
        tiny.minFilter = THREE.LinearFilter;
        tiny.magFilter = THREE.LinearFilter;
        this.uniforms.uPhoto.value = tiny;
        this.photoTexture.dispose();
      },
      undefined,
      () => undefined,
    );

    // En pantallas pequeñas basta la versión de 1600 px: menos peso y menos
    // memoria de GPU, sin diferencia visible en la rejilla de puntos.
    const photoSrc = window.innerWidth < 900 ? 'images/lake-night-1600.jpg' : content.lake.photo;

    loader.load(
      `${base}${photoSrc}`,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        this.fullPhotoLoaded = true;
        this.uniforms.uPhoto.value = texture;
      },
      undefined,
      () => undefined,
    );
  }

  private createFireflies(): THREE.Points {
    const count = window.innerWidth < 700 ? 38 : 64;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const palette = [
      new THREE.Color('#ffd870'),
      new THREE.Color('#f5b82e'),
      new THREE.Color('#e8a7b0'),
      new THREE.Color('#7ea6d9'),
    ];

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() * 2 - 1) * 1.05;
      positions[i * 3 + 1] = -0.75 + Math.random() * 0.95;
      positions[i * 3 + 2] = Math.random() * 0.6 - 0.2;

      const color = palette[Math.floor(Math.random() * palette.length)] ?? palette[0]!;
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;

      sizes[i] = 1.4 + Math.random() * 2.8;
      phases[i] = Math.random() * 10;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const points = new THREE.Points(geometry, this.fireflyMaterial);
    points.frustumCulled = false;
    return points;
  }
}
