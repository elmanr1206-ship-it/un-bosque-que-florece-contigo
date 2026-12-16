import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CanvasScene, type SceneContext } from './base';

function makePetalTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 384);
    ctx.save();
    ctx.translate(64, 196);
    ctx.scale(1, 1.55);

    const gradient = ctx.createRadialGradient(0, 0, 6, 0, 0, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.98)');
    gradient.addColorStop(0.82, 'rgba(255,255,255,0.82)');
    gradient.addColorStop(0.96, 'rgba(255,255,255,0.18)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 116, 0, 0, Math.PI * 2);
    ctx.fill();

    // Un pliegue central suave.
    const crease = ctx.createLinearGradient(-8, 0, 8, 0);
    crease.addColorStop(0, 'rgba(0,0,0,0)');
    crease.addColorStop(0.5, 'rgba(0,0,0,0.10)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(-12, -110, 24, 220);
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeCenterTexture(): THREE.Texture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
    bg.addColorStop(0, '#3a2712');
    bg.addColorStop(0.7, '#241608');
    bg.addColorStop(1, '#140c05');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();

    const total = 320;
    const golden = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < total; i += 1) {
      const radius = Math.sqrt(i / total) * (size * 0.44);
      const angle = i * golden;
      const x = size / 2 + Math.cos(angle) * radius;
      const y = size / 2 + Math.sin(angle) * radius;
      const dot = 1.4 + (1 - i / total) * 3.8;

      ctx.beginPath();
      ctx.arc(x, y, dot, 0, Math.PI * 2);
      ctx.fillStyle =
        i % 7 === 0
          ? 'rgba(255, 216, 112, 0.92)'
          : i % 3 === 0
            ? 'rgba(245, 184, 46, 0.55)'
            : 'rgba(120, 84, 28, 0.55)';
      ctx.fill();
    }

    const shadow = ctx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size / 2);
    shadow.addColorStop(0, 'rgba(7, 11, 20, 0)');
    shadow.addColorStop(1, 'rgba(7, 11, 20, 0.55)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeGlowTexture(color: string): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.4, 'rgba(245, 184, 46, 0.26)');
    gradient.addColorStop(1, 'rgba(7, 11, 20, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeBeamTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const horizontal = ctx.createLinearGradient(0, 0, 64, 0);
    horizontal.addColorStop(0, 'rgba(255,255,255,0)');
    horizontal.addColorStop(0.5, 'rgba(255, 216, 140, 0.7)');
    horizontal.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = horizontal;
    ctx.fillRect(0, 0, 64, 512);

    const vertical = ctx.createLinearGradient(0, 0, 0, 512);
    vertical.addColorStop(0, 'rgba(0,0,0,0)');
    vertical.addColorStop(0.2, 'rgba(0,0,0,0.1)');
    vertical.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    vertical.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = vertical;
    ctx.fillRect(0, 0, 64, 512);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLeafGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.10, 0.14, 0.30, 0.12, 0.46, 0.015);
  shape.bezierCurveTo(0.32, -0.10, 0.10, -0.09, 0, 0);
  return new THREE.ShapeGeometry(shape, 16);
}

interface FlowerOptions {
  petalTexture: THREE.Texture;
  centerTexture: THREE.Texture;
  petalColor: string;
  innerColor: string;
  stemColor: string;
  petalCount?: number;
  scale?: number;
  opacity?: number;
}

interface Sunflower {
  flower: THREE.Group;
  head: THREE.Group;
}

function createSunflower(options: FlowerOptions): Sunflower {
  const {
    petalTexture,
    centerTexture,
    petalColor,
    innerColor,
    stemColor,
    petalCount = 18,
    scale = 1,
    opacity = 1,
  } = options;

  const flower = new THREE.Group();
  const head = new THREE.Group();

  // Tallo.
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.95, 0.04),
    new THREE.Vector3(0.045, -1.35, 0.02),
    new THREE.Vector3(-0.035, -0.75, 0),
    new THREE.Vector3(0.005, -0.28, 0),
    new THREE.Vector3(0, -0.1, 0),
  ]);
  const stem = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 28, 0.028, 6, false),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(stemColor),
      transparent: opacity < 1,
      opacity,
    }),
  );
  flower.add(stem);

  // Hojas.
  const leafGeometry = makeLeafGeometry();
  const leafMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(stemColor).multiplyScalar(1.45),
    side: THREE.DoubleSide,
    transparent: opacity < 1,
    opacity,
  });
  const leafA = new THREE.Mesh(leafGeometry, leafMaterial);
  leafA.position.set(0.02, -1.28, 0.02);
  leafA.rotation.z = 0.55;
  leafA.scale.setScalar(0.95);
  flower.add(leafA);

  const leafB = new THREE.Mesh(leafGeometry, leafMaterial);
  leafB.position.set(-0.01, -0.92, 0.01);
  leafB.rotation.z = Math.PI + 0.5;
  leafB.scale.setScalar(0.78);
  flower.add(leafB);

  // Pétalos: dos anillos, el de atrás más oscuro y más largo.
  const rings = [
    {
      count: petalCount,
      width: 0.20,
      length: 0.62,
      radius: 0.15,
      z: -0.02,
      color: petalColor,
      tilt: 0.16,
      offset: 0,
      opacity,
    },
    {
      count: petalCount,
      width: 0.17,
      length: 0.5,
      radius: 0.17,
      z: 0.045,
      color: innerColor,
      tilt: 0.24,
      offset: Math.PI / petalCount,
      opacity,
    },
  ];

  for (const ring of rings) {
    const geometry = new THREE.PlaneGeometry(ring.width, ring.length, 1, 1);
    geometry.translate(0, ring.length / 2, 0);

    const material = new THREE.MeshBasicMaterial({
      map: petalTexture,
      color: new THREE.Color(ring.color),
      side: THREE.DoubleSide,
      alphaTest: 0.28,
      transparent: ring.opacity < 1,
      opacity: ring.opacity,
      depthWrite: true,
    });

    for (let i = 0; i < ring.count; i += 1) {
      const angle = (i / ring.count) * Math.PI * 2 + ring.offset;
      const petal = new THREE.Mesh(geometry, material);
      petal.position.set(Math.cos(angle) * ring.radius, Math.sin(angle) * ring.radius, ring.z);
      petal.rotation.z = angle - Math.PI / 2;
      petal.rotation.x = ring.tilt;
      head.add(petal);
    }
  }

  // Aro y centro.
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(0.275, 0.315, 64),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c98a1c'),
      side: THREE.DoubleSide,
      transparent: opacity < 1,
      opacity,
    }),
  );
  rim.position.z = 0.035;
  head.add(rim);

  const center = new THREE.Mesh(
    new THREE.CircleGeometry(0.285, 64),
    new THREE.MeshBasicMaterial({
      map: centerTexture,
      transparent: opacity < 1,
      opacity,
    }),
  );
  center.position.z = 0.055;
  head.add(center);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(255, 216, 112, 0.5)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.16,
    }),
  );
  glow.scale.set(2.4, 2.4, 1);
  glow.position.z = -0.25;
  head.add(glow);

  head.rotation.x = 0.1;
  flower.add(head);
  flower.scale.setScalar(scale);

  return { flower, head };
}

export class SunflowerScene extends CanvasScene {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly hero: THREE.Group;
  private readonly heroHead: THREE.Group;
  private readonly dust: THREE.Points;
  private readonly background: THREE.Mesh;
  private readonly rays: THREE.Group;

  constructor(canvas: HTMLCanvasElement, context: SceneContext) {
    super(canvas, context, 1.75);

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.camera.position.set(0, 0.05, 6.4);
    this.camera.lookAt(0.35, -0.05, 0);

    const petalTexture = makePetalTexture();
    const centerTexture = makeCenterTexture();

    this.background = this.createBackground();
    this.scene.add(this.background);

    const backdropGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture('rgba(255, 220, 130, 0.55)'),
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.28,
      }),
    );
    backdropGlow.scale.set(4.6, 4.6, 1);
    backdropGlow.position.set(0.75, 0.1, -2.4);
    this.scene.add(backdropGlow);

    this.rays = this.createRays();
    this.rays.position.set(0.7, 0.35, -1.8);
    this.scene.add(this.rays);

    const heroFlower = createSunflower({
      petalTexture,
      centerTexture,
      petalColor: '#e8a51f',
      innerColor: '#ffcf4a',
      stemColor: '#26351f',
      petalCount: 19,
      scale: 1.32,
    });
    const hero = heroFlower.flower;
    hero.position.set(0.62, -0.18, 0);
    hero.rotation.set(0.12, -0.22, -0.055);
    this.hero = hero;
    this.heroHead = heroFlower.head;
    this.scene.add(hero);

    const backFlowers = [
      { pos: [-1.5, 0.62, -3.2], scale: 0.72, petal: '#b87c16', inner: '#d9a52a' },
      { pos: [1.95, 0.95, -4.2], scale: 0.55, petal: '#9c6a12', inner: '#c08a1d' },
      { pos: [2.3, -0.7, -5.0], scale: 0.82, petal: '#a87312', inner: '#cc9722' },
      { pos: [-2.1, -0.55, -4.4], scale: 0.6, petal: '#8f6212', inner: '#b07d1b' },
      { pos: [0.1, 1.25, -6.0], scale: 0.5, petal: '#8a5c10', inner: '#a97818' },
    ];

    for (const data of backFlowers) {
      const back = createSunflower({
        petalTexture,
        centerTexture,
        petalColor: data.petal,
        innerColor: data.inner,
        stemColor: '#1d2a19',
        petalCount: 14,
        scale: data.scale,
        opacity: 0.92,
      });
      back.flower.position.set(data.pos[0] ?? 0, data.pos[1] ?? 0, data.pos[2] ?? -4);
      back.flower.rotation.set(0.08, (data.pos[0] ?? 0) > 0 ? -0.25 : 0.2, (data.pos[0] ?? 0) * 0.02);
      this.scene.add(back.flower);
    }

    this.dust = this.createDust();
    this.scene.add(this.dust);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.55, 0.72);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.width, this.height);
    this.resize();
  }

  protected onResize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(width, height);
    this.bloom.resolution.set(width, height);
  }

  protected draw(_delta: number, time: number): void {
    const audio = this.context.getAudioLevel();

    this.hero.rotation.z = -0.055 + Math.sin(time * 0.52) * 0.018 + audio * 0.035;
    this.hero.rotation.y = -0.22 + this.smoothPointer.x * 0.12;
    this.hero.rotation.x = 0.12 + this.smoothPointer.y * 0.05;

    this.heroHead.rotation.z = Math.sin(time * 0.4 + 1.4) * 0.03;
    this.heroHead.rotation.x = 0.1 + Math.sin(time * 0.33) * 0.02;

    this.rays.rotation.z = Math.sin(time * 0.08) * 0.06;
    this.dust.rotation.y = time * 0.02;
    this.dust.position.y = Math.sin(time * 0.2) * 0.06;

    this.background.position.x = this.smoothPointer.x * -0.18;

    this.camera.position.x += (this.smoothPointer.x * 0.38 - this.camera.position.x) * 0.035;
    this.camera.position.y += (0.05 + this.smoothPointer.y * 0.22 - this.camera.position.y) * 0.035;
    this.camera.lookAt(0.35, -0.05, 0);

    this.composer.render();
  }

  private createBackground(): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(26, 16);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color('#16294a') },
        uBottom: { value: new THREE.Color('#070b14') },
        uGlow: { value: new THREE.Color('#f5b82e') },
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
        varying vec2 vUv;
        uniform vec3 uTop;
        uniform vec3 uBottom;
        uniform vec3 uGlow;

        void main() {
          vec3 color = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
          vec2 q = vUv - vec2(0.53, 0.5);
          q.x *= 1.7;
          float glow = exp(-dot(q, q) * 12.0);
          color += uGlow * glow * 0.16;
          vec2 cool = vUv - vec2(0.15, 0.1);
          color += vec3(0.02, 0.05, 0.10) * exp(-dot(cool, cool) * 8.0);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(0, 0, -10);
    return mesh;
  }

  private createRays(): THREE.Group {
    const group = new THREE.Group();
    const texture = makeBeamTexture();

    const beams = [
      { width: 1.1, height: 9, x: 0.1, z: -0.2, rotation: -0.18, opacity: 0.1 },
      { width: 0.7, height: 8, x: 0.8, z: -0.4, rotation: 0.28, opacity: 0.08 },
      { width: 1.4, height: 10, x: -0.9, z: -0.6, rotation: -0.5, opacity: 0.06 },
      { width: 0.55, height: 7, x: 1.6, z: -0.8, rotation: 0.6, opacity: 0.06 },
    ];

    for (const beam of beams) {
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: beam.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(beam.width, beam.height), material);
      mesh.position.set(beam.x, 0.2, beam.z);
      mesh.rotation.z = beam.rotation;
      group.add(mesh);
    }

    return group;
  }

  private createDust(): THREE.Points {
    const count = window.innerWidth < 700 ? 90 : 160;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() * 2 - 1) * 4.2;
      positions[i * 3 + 1] = (Math.random() * 2 - 1) * 2.6;
      positions[i * 3 + 2] = Math.random() * 3.5 - 2.5;

      color.set(Math.random() < 0.75 ? '#ffd870' : '#f6efe2');
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.045,
      map: makeGlowTexture('rgba(255, 236, 190, 0.9)'),
      transparent: true,
      opacity: 0.7,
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
