import * as THREE from 'three';
import { clamp01, mix } from './math';

/**
 * El girasol del prototipo.
 *
 * No usa luces ni materiales estándar para los pétalos: un shader propio
 * resuelve el degradado ámbar, la translucidez del borde y el rim light.
 * Así el resultado es el mismo en cualquier GPU y el bloom tiene algo que
 * morder. El tallo y las hojas sí usan materiales con luz, para que la
 * silueta no se sienta plana.
 */

const PETAL_VERTEX = /* glsl */ `
  attribute vec4 aPetal; // ángulo, radio, largo, ancho
  attribute vec4 aShape; // inclinación, curvatura, semilla, anillo

  uniform float uTime;
  uniform float uOpen;
  uniform float uBeat;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vSeed;
  varying float vRing;

  void main() {
    vUv = uv;
    vSeed = aShape.z;
    vRing = aShape.w;

    float t = clamp(uv.y, 0.0, 1.0);
    float side = uv.x * 2.0 - 1.0;

    // Apertura escalonada: cada pétalo se desprende a su ritmo.
    float open = smoothstep(aShape.z * 0.34, aShape.z * 0.34 + 0.66, uOpen);
    float lengthScale = mix(0.54, 1.0, open);
    float widthScale = mix(0.72, 1.0, open);

    float petalLength = aPetal.z * lengthScale;
    float petalWidth = aPetal.w * widthScale;

    float x = side * petalWidth * 0.5;
    float y = t * petalLength;

    float breath = sin(uTime * 0.55 + aShape.z * 6.2831) * 0.012 + uBeat * 0.018;
    y *= 1.0 + breath;

    // Copa y pliegue: los bordes se levantan hacia la cámara.
    float cup = 1.0 - side * side;
    float fold = mix(0.15, 0.04, open);
    float tipCurl = mix(0.17, 0.08, open) * aShape.x;

    float z = cup * (0.030 + 0.035 * aShape.y) * (0.35 + 0.65 * t);
    z += pow(t, 2.2) * tipCurl;
    z += sin(t * 3.14159265) * 0.012 * aShape.y;
    z -= side * side * fold * (0.2 + 0.8 * t);

    vec2 radial = vec2(cos(aPetal.x), sin(aPetal.x));
    vec2 tangent = vec2(-radial.y, radial.x);
    vec3 pos = vec3(radial * (aPetal.y + y) + tangent * x, z);

    // Normal aproximada del casco (lo justo para que la luz respire).
    float dzdx = -2.0 * side * (0.030 + 0.035 * aShape.y) * (0.35 + 0.65 * t) / max(petalWidth, 0.001);
    dzdx -= 2.0 * side * fold * (0.2 + 0.8 * t) / max(petalWidth, 0.001);
    float dzdy = (0.030 + 0.035 * aShape.y) * cup * 0.65 / max(petalLength, 0.001);
    dzdy += 2.2 * pow(max(t, 0.001), 1.2) * tipCurl / max(petalLength, 0.001);

    vec2 slope = tangent * -dzdx + radial * -dzdy;
    vec3 normal = normalize(vec3(slope, 1.0));

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
  }
`;

const PETAL_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uBeat;
  uniform float uDim;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vSeed;
  varying float vRing;

  void main() {
    vec4 texel = texture2D(uMap, vUv);
    float alpha = texel.a;
    if (alpha < 0.46) discard;

    float t = clamp(vUv.y, 0.0, 1.0);
    float side = vUv.x * 2.0 - 1.0;

    vec3 base = vec3(0.115, 0.040, 0.008);
    vec3 mid = vec3(0.62, 0.205, 0.022);
    vec3 tipColor = vec3(1.0, 0.62, 0.145);
    vec3 color = mix(base, mid, smoothstep(0.0, 0.58, t));
    color = mix(color, tipColor, smoothstep(0.58, 1.0, t));
    color *= 0.8 + 0.4 * vSeed;
    color = mix(color, color * vec3(0.42, 0.46, 0.26), vRing * 0.5);
    color *= 0.8 + 0.26 * texel.r;

    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    vec3 key = normalize(vec3(-0.32, 0.55, 0.78));
    vec3 back = normalize(vec3(0.48, -0.18, -0.85));

    float diff = clamp(dot(n, key), 0.0, 1.0);
    float through = clamp(dot(n, back), 0.0, 1.0);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
    float fres = pow(1.0 - abs(dot(n, v)), 3.0);
    float trans = smoothstep(0.38, 1.0, t) * (0.5 + 0.5 * through);

    color *= 0.46 + 0.58 * diff + 0.32 * trans;
    color += vec3(1.0, 0.64, 0.18) * rim * 0.20;
    color += vec3(1.0, 0.80, 0.42) * fres * 0.09;

    // Venas apenas insinuadas y un pliegue central.
    float veins = 0.5 + 0.5 * sin(side * 27.0 + vSeed * 19.0 + t * 4.0);
    color *= 1.0 - 0.06 * veins * smoothstep(0.08, 0.9, t);
    color *= 1.0 - 0.14 * exp(-pow(side * 5.0, 2.0)) * (1.0 - t * 0.45);

    // La base se hunde en sombra; la punta recibe la luz.
    color *= mix(0.16, 1.0, smoothstep(0.02, 0.46, t));
    color *= uDim * (1.0 + uBeat * 0.05);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const CENTER_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CENTER_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uBeat;
  uniform float uGlow;
  uniform float uDim;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;

    vec3 color = texture2D(uMap, vUv).rgb;

    // Una chispa de luz en la parte alta del disco.
    vec3 n = normalize(vec3(p.x * 1.35, p.y * 1.35, 1.0));
    vec3 key = normalize(vec3(-0.38, 0.52, 0.78));
    float spec = pow(max(dot(n, key), 0.0), 20.0);
    color += spec * vec3(1.0, 0.66, 0.24) * 0.16;

    // Sombra propia del disco: la luz entra por arriba a la izquierda.
    color *= 0.74 + 0.38 * clamp(dot(n, key), 0.0, 1.0);

    float edge = smoothstep(0.80, 0.985, r);
    color *= 1.0 - edge * 0.5;
    color += edge * uGlow * vec3(0.55, 0.25, 0.05) * 0.42;

    color *= 1.0 + uBeat * 0.12;
    color *= uDim;

    float alpha = 1.0 - smoothstep(0.982, 1.0, r);
    gl_FragColor = vec4(color, alpha);
  }
`;

function makePetalTexture(): THREE.Texture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height - 10);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-36, -42, -72, -140, -60, -262);
    ctx.bezierCurveTo(-50, -352, -22, -444, 0, -488);
    ctx.bezierCurveTo(22, -444, 50, -352, 60, -262);
    ctx.bezierCurveTo(72, -140, 36, -42, 0, 0);
    ctx.closePath();

    const fill = ctx.createLinearGradient(0, 0, 0, -488);
    fill.addColorStop(0, 'rgba(255,255,255,0.35)');
    fill.addColorStop(0.14, 'rgba(255,255,255,0.94)');
    fill.addColorStop(0.9, 'rgba(255,255,255,1)');
    fill.addColorStop(1, 'rgba(255,255,255,0.86)');
    ctx.fillStyle = fill;
    ctx.fill();

    // Fibra de papel: estrías largas y moteado tenue. El shader usa este
    // gris como textura de los pétalos; así el dorado no se siente plástico.
    let state = 137;
    const rnd = (): number => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };

    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 150; i += 1) {
      const startX = (rnd() - 0.5) * 108;
      const startY = -16 - rnd() * 440;
      const length = 36 + rnd() * 120;
      ctx.strokeStyle = `rgba(70, 42, 8, ${0.018 + rnd() * 0.05})`;
      ctx.lineWidth = 0.5 + rnd() * 1.4;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(
        startX * 0.9 + (rnd() - 0.5) * 6,
        startY - length * 0.5,
        startX * 0.78,
        startY - length,
      );
      ctx.stroke();
    }
    for (let i = 0; i < 900; i += 1) {
      const x = (rnd() - 0.5) * 116;
      const y = -8 - rnd() * 476;
      const light = rnd() < 0.5;
      ctx.fillStyle = light
        ? `rgba(255, 246, 214, ${0.02 + rnd() * 0.05})`
        : `rgba(46, 26, 4, ${0.02 + rnd() * 0.045})`;
      ctx.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 3);
    }
    ctx.globalCompositeOperation = 'source-over';

    // Un borde apenas más suave, sin perder la silueta.
    ctx.globalCompositeOperation = 'destination-out';
    const edge = ctx.createLinearGradient(-64, 0, 64, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0.5)');
    edge.addColorStop(0.08, 'rgba(0,0,0,0)');
    edge.addColorStop(0.92, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = edge;
    ctx.fillRect(-80, -512, 160, 512);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeCenterTexture(): THREE.Texture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createRadialGradient(
      size * 0.42,
      size * 0.38,
      size * 0.02,
      size / 2,
      size / 2,
      size * 0.54,
    );
    bg.addColorStop(0, '#cf9a3f');
    bg.addColorStop(0.3, '#96611c');
    bg.addColorStop(0.62, '#60400f');
    bg.addColorStop(0.88, '#2e1d06');
    bg.addColorStop(1, '#150c02');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();

    const total = 1700;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const rr = (index: number): number => {
      const x = Math.sin(index * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };

    for (let i = 0; i < total; i += 1) {
      const radius = Math.sqrt((i + 0.5) / total) * (size * 0.455);
      const angle = i * golden;
      const x = size / 2 + Math.cos(angle) * radius;
      const y = size / 2 + Math.sin(angle) * radius;
      const dot = 1.3 + (1 - i / total) * 4.6 + rr(i) * 1.4;
      const kind = i % 9;

      ctx.beginPath();
      ctx.arc(x, y, dot, 0, Math.PI * 2);

      if (kind === 0) {
        ctx.fillStyle = 'rgba(255, 236, 164, 0.95)';
      } else if (kind === 1 || kind === 2) {
        ctx.fillStyle = 'rgba(236, 184, 84, 0.82)';
      } else if (kind === 3 || kind === 4) {
        ctx.fillStyle = 'rgba(139, 92, 26, 0.72)';
      } else if (kind === 5) {
        ctx.fillStyle = 'rgba(78, 49, 10, 0.75)';
      } else {
        ctx.fillStyle = 'rgba(198, 142, 48, 0.55)';
      }
      ctx.fill();

      // Brillo mínimo en la semilla para que el bloom tenga grano.
      if (kind === 0 && rr(i + 77) > 0.4) {
        ctx.beginPath();
        ctx.arc(x - dot * 0.22, y - dot * 0.22, dot * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 251, 224, 0.9)';
        ctx.fill();
      }
    }

    // Sombra del borde y un velo cálido arriba.
    const shade = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.35,
      size / 2,
      size / 2,
      size / 2,
    );
    shade.addColorStop(0, 'rgba(4, 6, 10, 0)');
    shade.addColorStop(0.82, 'rgba(4, 6, 10, 0.12)');
    shade.addColorStop(1, 'rgba(4, 6, 10, 0.55)');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();

    const warmth = ctx.createRadialGradient(
      size * 0.38,
      size * 0.32,
      0,
      size * 0.38,
      size * 0.32,
      size * 0.5,
    );
    warmth.addColorStop(0, 'rgba(255, 227, 154, 0.22)');
    warmth.addColorStop(1, 'rgba(255, 227, 154, 0)');
    ctx.fillStyle = warmth;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeLeafTexture(): THREE.Texture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.moveTo(width / 2, height - 6);
    ctx.bezierCurveTo(20, height * 0.75, 6, height * 0.3, width / 2, 8);
    ctx.bezierCurveTo(width - 6, height * 0.3, width - 20, height * 0.75, width / 2, height - 6);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(width / 2, height - 18);
    ctx.lineTo(width / 2, 24);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export interface BloomSunflower {
  readonly group: THREE.Group;
  readonly head: THREE.Group;
  readonly center: THREE.Mesh;
  setOpen(value: number): void;
  setBeat(value: number): void;
  setTime(seconds: number): void;
  setGlow(value: number): void;
  setDim(value: number): void;
  dispose(): void;
}

export function createSunflower(): BloomSunflower {
  const group = new THREE.Group();
  const head = new THREE.Group();
  group.add(head);

  const petalTexture = makePetalTexture();
  const centerTexture = makeCenterTexture();
  const leafTexture = makeLeafTexture();

  const rings = [
    { count: 20, radius: 0.245, length: 0.50, width: 0.22, tilt: 0.02, z: 0.06, ring: 0.0 },
    { count: 24, radius: 0.31, length: 0.86, width: 0.30, tilt: 0.10, z: -0.055, ring: 0.7 },
    { count: 26, radius: 0.295, length: 0.76, width: 0.28, tilt: 0.07, z: -0.01, ring: 0.35 },
    { count: 20, radius: 0.275, length: 0.64, width: 0.26, tilt: 0.04, z: 0.035, ring: 0.0 },
  ];

  const total = rings.reduce((sum, ring) => sum + ring.count, 0);
  const data = new Float32Array(total * 4);
  const shape = new Float32Array(total * 4);
  let index = 0;

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i += 1) {
      const angle = (i / ring.count) * Math.PI * 2 + ring.ring * 0.8;
      const seed = (i * 0.6180339887 + ring.ring * 0.37) % 1;
      data[index * 4] = angle;
      data[index * 4 + 1] = ring.radius;
      data[index * 4 + 2] = ring.length * (0.86 + seed * 0.3);
      data[index * 4 + 3] = ring.width * (0.9 + seed * 0.2);
      shape[index * 4] = ring.tilt + seed * 0.06;
      shape[index * 4 + 1] = 0.55 + seed * 0.9;
      shape[index * 4 + 2] = seed;
      shape[index * 4 + 3] = ring.ring;
      index += 1;
    }
  }

  const base = new THREE.PlaneGeometry(1, 1, 1, 20);
  base.translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.attributes.position = base.attributes.position!;
  geometry.attributes.uv = base.attributes.uv!;
  geometry.setAttribute('aPetal', new THREE.InstancedBufferAttribute(data, 4));
  geometry.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 4));
  geometry.instanceCount = total;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.4);

  const petalMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: petalTexture },
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uBeat: { value: 0 },
      uDim: { value: 1 },
    },
    vertexShader: PETAL_VERTEX,
    fragmentShader: PETAL_FRAGMENT,
    side: THREE.DoubleSide,
  });

  const petals = new THREE.Mesh(geometry, petalMaterial);
  petals.frustumCulled = false;
  head.add(petals);

  // Disco central: textura horneada + brillo y borde vivo.
  const centerGeometry = new THREE.CircleGeometry(0.315, 96);
  const centerMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: centerTexture },
      uBeat: { value: 0 },
      uGlow: { value: 0.6 },
      uDim: { value: 1 },
    },
    vertexShader: CENTER_VERTEX,
    fragmentShader: CENTER_FRAGMENT,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  const center = new THREE.Mesh(centerGeometry, centerMaterial);
  center.position.z = 0.085;
  head.add(center);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(0.315, 0.336, 96),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#8f5c12'),
      side: THREE.DoubleSide,
    }),
  );
  rim.position.z = 0.07;
  head.add(rim);

  const rimMaterial = rim.material as THREE.MeshBasicMaterial;
  const rimBase = rimMaterial.color.clone();

  // Tallo y hojas: casi silueta, para que la flor no flote.
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.24, -0.02),
    new THREE.Vector3(0.035, -0.78, -0.01),
    new THREE.Vector3(-0.02, -1.35, 0.02),
    new THREE.Vector3(0.07, -1.95, 0.05),
    new THREE.Vector3(0.04, -2.7, 0.07),
  ]);
  const stem = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 36, 0.045, 10, false),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2c391d'),
      roughness: 0.94,
      metalness: 0.0,
      transparent: true,
      opacity: 1,
    }),
  );
  group.add(stem);

  const leafMaterial = new THREE.MeshStandardMaterial({
    map: leafTexture,
    color: new THREE.Color('#31451f'),
    roughness: 0.96,
    metalness: 0,
    side: THREE.DoubleSide,
    alphaTest: 0.4,
    transparent: true,
    opacity: 1,
  });

  const stemMaterial = stem.material as THREE.MeshStandardMaterial;
  const stemBase = stemMaterial.color.clone();
  const leafBase = leafMaterial.color.clone();

  const leafGeometry = new THREE.PlaneGeometry(0.38, 0.72, 1, 1);
  leafGeometry.translate(0, -0.36, 0);

  const leafA = new THREE.Mesh(leafGeometry, leafMaterial);
  leafA.position.set(0.02, -0.78, 0.01);
  leafA.rotation.set(-0.25, 0.4, -0.95);
  group.add(leafA);

  const leafB = new THREE.Mesh(leafGeometry, leafMaterial);
  leafB.position.set(-0.02, -1.3, 0.02);
  leafB.rotation.set(0.2, -0.5, 0.9);
  leafB.scale.setScalar(0.82);
  group.add(leafB);

  const ambient = new THREE.AmbientLight(0xffe2b8, 0.35);
  const key = new THREE.DirectionalLight(0xffd28a, 1.15);
  key.position.set(-2.2, 3.0, 4.0);
  group.add(ambient, key);

  head.rotation.set(0.05, -0.03, -0.02);

  const setOpen = (value: number): void => {
    petalMaterial.uniforms.uOpen!.value = clamp01(value);
    const open = clamp01(value);
    head.scale.setScalar(mix(0.93, 1.0, open));
  };

  return {
    group,
    head,
    center,
    setOpen,
    setBeat(value: number): void {
      petalMaterial.uniforms.uBeat!.value = value;
      centerMaterial.uniforms.uBeat!.value = value;
    },
    setTime(seconds: number): void {
      petalMaterial.uniforms.uTime!.value = seconds;
    },
    setGlow(value: number): void {
      centerMaterial.uniforms.uGlow!.value = value;
    },
    setDim(value: number): void {
      petalMaterial.uniforms.uDim!.value = value;
      centerMaterial.uniforms.uDim!.value = value;
      rimMaterial.color.copy(rimBase).multiplyScalar(value);
      // El tallo y las hojas se apagan antes que la flor: en el corazón deben
      // desaparecer por completo, no quedar como una silueta negra cruzando
      // la parte baja de las palabras.
      const plant = Math.max(0.025, value * value);
      stemMaterial.color.copy(stemBase).multiplyScalar(plant);
      leafMaterial.color.copy(leafBase).multiplyScalar(plant);
      const plantFade = THREE.MathUtils.smoothstep(value, 0.05, 0.24);
      stemMaterial.opacity = plantFade;
      leafMaterial.opacity = plantFade;
    },
    dispose(): void {
      petalTexture.dispose();
      centerTexture.dispose();
      leafTexture.dispose();
      base.dispose();
      geometry.dispose();
      centerGeometry.dispose();
      petalMaterial.dispose();
      centerMaterial.dispose();
      rim.geometry.dispose();
      (rim.material as THREE.Material).dispose();
    },
  };
}
