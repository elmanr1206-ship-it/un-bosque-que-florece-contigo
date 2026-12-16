import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CanvasScene, type SceneContext } from './base';

const pointVertex = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uDpr;
  uniform float uBeat;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;

    float angle = sin(uTime * 0.16) * 0.28;
    float c = cos(angle);
    float s = sin(angle);
    p.xz = mat2(c, -s, s, c) * p.xz;

    p *= 1.0 + uBeat * 0.055;
    p += vec3(
      sin(uTime * 0.6 + aSeed * 11.0),
      cos(uTime * 0.5 + aSeed * 7.0),
      sin(uTime * 0.45 + aSeed * 5.0)
    ) * 0.008;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    gl_PointSize = aSize * uDpr * (1.0 + uBeat * 0.55);

    vColor = aColor;
    vAlpha = 0.5 + 0.5 * sin(uTime * 1.6 + aSeed * 24.0);
  }
`;

const pointFragment = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = smoothstep(0.5, 0.04, d);
    float core = smoothstep(0.16, 0.0, d);
    gl_FragColor = vec4(vColor + core * 0.55, alpha * (0.35 + vAlpha * 0.65) * 0.9);
  }
`;

function heartInside(x: number, y: number): boolean {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function buildHeartGeometry(count: number): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  const center = new THREE.Color('#ffd870');
  const mid = new THREE.Color('#f5b82e');
  const edge = new THREE.Color('#c96b86');
  const blush = new THREE.Color('#e8a7b0');
  const tmp = new THREE.Color();

  let i = 0;
  let guard = 0;

  while (i < count && guard < count * 40) {
    guard += 1;
    const x = (Math.random() * 2 - 1) * 1.22;
    const y = (Math.random() * 2 - 1) * 1.22;

    if (!heartInside(x, y)) continue;

    // Grosor: más grueso en el centro, fino en la punta y los bordes.
    const radial = Math.min(1, Math.sqrt(x * x + y * y) / 1.1);
    const thickness = 0.5 * Math.pow(1 - radial, 0.65) + 0.05;
    const shell = 0.45 + 0.55 * Math.sqrt(Math.random());
    const z = thickness * shell * (Math.random() < 0.5 ? -1 : 1);

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const noise = Math.random();
    if (noise < 0.45) tmp.copy(center).lerp(mid, Math.random());
    else if (noise < 0.78) tmp.copy(mid).lerp(blush, Math.random());
    else tmp.copy(blush).lerp(edge, Math.random());

    // La punta inferior se enciende más.
    const tip = Math.max(0, -y) * 0.28;
    colors[i * 3] = Math.min(1, tmp.r + tip);
    colors[i * 3 + 1] = Math.min(1, tmp.g + tip * 0.55);
    colors[i * 3 + 2] = Math.min(1, tmp.b + tip * 0.25);

    sizes[i] = 1.1 + Math.random() * 2.0;
    seeds[i] = Math.random();
    i += 1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

function makeGlowTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(255, 216, 112, 0.85)');
    gradient.addColorStop(0.25, 'rgba(232, 167, 176, 0.35)');
    gradient.addColorStop(0.6, 'rgba(46, 77, 123, 0.14)');
    gradient.addColorStop(1, 'rgba(7, 11, 20, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeStarTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

export class HeartScene extends CanvasScene {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 40);
  private readonly heartGroup = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private readonly glow: THREE.Sprite;
  private readonly stars: THREE.Points;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private extraBeat = 0;
  private fit = 1;

  constructor(canvas: HTMLCanvasElement, context: SceneContext) {
    super(canvas, context, 1.75);

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.camera.position.set(0, 0.05, 5.2);
    this.camera.lookAt(0, 0.05, 0);

    this.material = new THREE.ShaderMaterial({
      vertexShader: pointVertex,
      fragmentShader: pointFragment,
      uniforms: {
        uTime: { value: 0 },
        uDpr: { value: this.dpr },
        uBeat: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    const geometry = buildHeartGeometry(15000);
    const heart = new THREE.Points(geometry, this.material);
    heart.scale.setScalar(1.14);
    heart.position.y = 0.06;
    this.heartGroup.add(heart);
    this.scene.add(this.heartGroup);

    const glowTexture = makeGlowTexture();
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.55,
      }),
    );
    this.glow.scale.set(4.8, 4.8, 1);
    this.glow.position.set(0, 0, -2);
    this.scene.add(this.glow);

    this.stars = this.createStars(makeStarTexture());
    this.scene.add(this.stars);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.9, 0.75, 0.28);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.width, this.height);
    this.resize();
  }

  /** Un latido extra al hacer clic. */
  pulse(): void {
    this.extraBeat = Math.min(1, this.extraBeat + 0.8);
  }

  protected onResize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(width, height);
    this.bloom.resolution.set(width, height);
    this.material.uniforms.uDpr!.value = this.dpr;

    // En vertical el corazón se sale de los lados; en horizontal bajo
    // (teléfono girado) se sale por arriba y por abajo. Lo encogemos en ambos
    // casos para que el texto y el contador respiren.
    const aspect = width / height;
    const byWidth = aspect < 1 ? Math.max(0.5, Math.min(1, aspect / 1.05)) : 1;
    const byHeight = height < 560 ? Math.max(0.38, height / 860) : 1;
    this.fit = Math.min(byWidth, byHeight);
    this.heartGroup.scale.setScalar(this.fit);
  }

  protected draw(delta: number, time: number): void {
    const audio = this.context.getAudioLevel();

    const beatPhase = (time * 1.15) % 1;
    const lub = Math.exp(-beatPhase * 11);
    const dub = Math.exp(-Math.abs(beatPhase - 0.22) * 20) * 0.45;
    const beat = Math.min(1.4, (lub + dub) * (0.65 + audio * 0.9) + this.extraBeat);

    this.extraBeat = Math.max(0, this.extraBeat - delta * 1.8);

    this.material.uniforms.uTime!.value = time;
    this.material.uniforms.uBeat!.value = beat;

    this.heartGroup.rotation.y = Math.sin(time * 0.22) * 0.34;
    this.heartGroup.rotation.x = Math.sin(time * 0.17 + 1.2) * 0.08;
    this.heartGroup.position.y = Math.sin(time * 0.35) * 0.04;

    this.glow.material.opacity = 0.32 + beat * 0.18 + audio * 0.12;
    this.glow.scale.setScalar((4.6 + beat * 0.5) * this.fit);

    this.stars.rotation.y = time * 0.006;
    this.stars.rotation.z = Math.sin(time * 0.05) * 0.02;

    this.camera.position.x += (this.smoothPointer.x * 0.22 - this.camera.position.x) * 0.03;
    this.camera.position.y += (0.05 + this.smoothPointer.y * 0.14 - this.camera.position.y) * 0.03;
    this.camera.lookAt(0, 0.05, 0);

    this.composer.render();
  }

  private createStars(texture: THREE.Texture): THREE.Points {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() * 2 - 1) * 7;
      positions[i * 3 + 1] = (Math.random() * 2 - 1) * 4.5;
      positions[i * 3 + 2] = -2 - Math.random() * 6;

      color.set(Math.random() < 0.7 ? '#f6efe2' : '#7ea6d9');
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.035,
      map: texture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    return points;
  }
}
