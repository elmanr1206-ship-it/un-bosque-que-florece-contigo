import * as THREE from 'three';
import {
  clamp,
  heartEdge,
  heartInside,
  mix,
  seededRandom,
} from './math';

/**
 * Cientos de «te amo» en una sola malla instanciada.
 *
 * Cada palabra es un quad que mira a la cámara. Las posiciones (semilla,
 * nube, corazón) viven en atributos y se mezclan en el vertex shader; así
 * viajan 240 palabras con un solo draw call y sin ordenar transparencias.
 */

export interface AtlasWord {
  readonly id: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly aspect: number;
}

export interface WordAtlas {
  readonly texture: THREE.Texture;
  readonly width: number;
  readonly height: number;
  readonly words: readonly AtlasWord[];
}

interface AtlasManifest {
  atlas: { width: number; height: number };
  words: AtlasWord[];
}

export async function loadWordAtlas(url: string): Promise<WordAtlas> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No se pudo cargar ${url}`);
  const manifest = (await response.json()) as AtlasManifest;

  const loader = new THREE.TextureLoader();
  const texture = await loader.loadAsync(url.replace(/words\.json$/, 'words-atlas.png'));
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;

  return {
    texture,
    width: manifest.atlas.width,
    height: manifest.atlas.height,
    words: manifest.words,
  };
}

const VERTEX = /* glsl */ `
  attribute vec4 aTile;      // u0, v0, du, dv
  attribute vec4 aSeed;      // tres azahares y el tono
  attribute vec4 aMotion;    // retraso A, retraso B, altura, giro
  attribute vec3 aSeedPos;
  attribute vec3 aCloudPos;
  attribute vec3 aHeartPos;

  uniform float uTime;
  uniform float uPhaseA;
  uniform float uPhaseB;
  uniform float uBeat;
  uniform float uOpacity;
  uniform float uCollapse;
  uniform float uWordScale;
  uniform vec2 uAtlasSize;
  uniform vec2 uCloudScale;
  uniform vec3 uCollapseCenter;

  varying vec2 vUv;
  varying vec4 vTile;
  varying float vAlpha;
  varying float vTint;
  varying float vSeed;

  const float PI = 3.141592653589793;

  float easeOutCubic(float x) {
    return 1.0 - pow(1.0 - clamp(x, 0.0, 1.0), 3.0);
  }

  float easeInOutCubic(float x) {
    x = clamp(x, 0.0, 1.0);
    return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0;
  }

  void main() {
    float delayA = aMotion.x;
    float delayB = aMotion.y;
    float tA = smoothstep(delayA, delayA + 0.52, uPhaseA);
    float tB = smoothstep(delayB, delayB + 0.46, uPhaseB);

    // Nube: cada palabra flota en una órbita lenta alrededor de la flor.
    // uCloudScale adapta la constelación al ancho real del encuadre para que
    // ninguna palabra quede cortada por el borde de la pantalla.
    vec3 cloud = aCloudPos * vec3(uCloudScale, 1.0);
    float spin = aSeed.x * 6.2831853;
    cloud += vec3(
      sin(uTime * 0.34 + spin * 2.0),
      cos(uTime * 0.29 + spin * 3.1),
      sin(uTime * 0.24 + spin * 1.4)
    ) * vec3(0.15, 0.13, 0.11);

    // Salida del disco: arco hacia afuera antes de tomar altura.
    vec3 outward = normalize(vec3(aSeedPos.xy, 0.4) + vec3(0.0001));
    vec3 launched = mix(aSeedPos, cloud, easeOutCubic(tA));
    launched += outward * sin(tA * PI) * (0.22 + aSeed.y * 0.42);

    // Corazón: late desde su centro y se asienta con un giro mínimo.
    vec3 heart = aHeartPos;
    vec3 heartCenter = vec3(0.0, 0.22, 0.84);
    vec3 radial = normalize(heart - heartCenter + vec3(0.0001));
    heart += radial * uBeat * 0.014;
    vec3 p = mix(launched, heart, easeInOutCubic(tB));

    // El giro residual se disipa al llegar al corazón.
    float residual = 1.0 - tB;
    vec2 pc = p.xy - heartCenter.xy;
    float angle = residual * sin(uTime * 0.22 + spin) * 0.16;
    float ca = cos(angle);
    float sa = sin(angle);
    p.xy = heartCenter.xy + mat2(ca, -sa, sa, ca) * pc;

    // Colapso final: el corazón se convierte en el código.
    float collapseT = easeInOutCubic(uCollapse);
    p = mix(p, uCollapseCenter, collapseT);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);

    float aspect = (aTile.z * uAtlasSize.x) / max(aTile.w * uAtlasSize.y, 0.0001);
    float grow = mix(0.08, 1.0, smoothstep(0.0, 0.44, tA));
    float heartScale = mix(1.0, 0.88, tB);
    float size = aMotion.z * uWordScale * grow * heartScale * (1.0 - collapseT * 0.94);
    size *= 1.0 + uBeat * 0.035;

    // El giro se asienta en un ángulo propio: el contorno del corazón sigue
    // su tangente y el relleno queda casi horizontal.
    float rollTarget = aMotion.w;
    float roll = mix(rollTarget + (aSeed.z - 0.5) * 0.55, rollTarget, tB);
    roll += sin(uTime * 0.5 + spin) * 0.035 * residual;
    float cr = cos(roll);
    float sr = sin(roll);
    vec2 local = vec2(position.x * size * aspect, position.y * size);
    local = mat2(cr, -sr, sr, cr) * local;
    mv.xy += local;

    gl_Position = projectionMatrix * mv;

    vUv = uv;
    vTile = aTile;
    vTint = aSeed.w;
    vSeed = aSeed.z;

    float life = smoothstep(0.0, 0.24, tA);

    // Mientras las palabras salen de la flor, solo se encienden al cruzar el
    // borde del disco. Así el centro y los pétalos quedan limpios y las
    // palabras parecen nacer del corazón de la flor.
    float discRadius = length(p.xy - vec2(0.0, 0.06));
    float discMask = smoothstep(0.46, 0.70, discRadius);
    float hide = 1.0 - smoothstep(0.82, 1.0, tA);

    vAlpha = life * uOpacity * (1.0 - collapseT) * mix(1.0, discMask, hide);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;

  varying vec2 vUv;
  varying vec4 vTile;
  varying float vAlpha;
  varying float vTint;
  varying float vSeed;

  void main() {
    if (vAlpha < 0.004) discard;

    vec2 uv = vTile.xy + vUv * vTile.zw;
    float alpha = texture2D(uMap, uv).a;
    if (alpha < 0.012) discard;

    vec3 cream = vec3(1.0, 0.92, 0.74);
    vec3 gold = vec3(1.0, 0.75, 0.38);
    vec3 blush = vec3(1.0, 0.70, 0.70);
    vec3 color = mix(cream, mix(gold, blush, vTint), 0.34);
    color *= 1.42 + 0.24 * vSeed;

    gl_FragColor = vec4(color, alpha * vAlpha);
  }
`;

export interface WordFieldOptions {
  count?: number;
  seed?: number;
  /** Separación vertical del corazón en unidades de mundo. */
  heartOffsetY?: number;
  heartScale?: number;
  atlas: WordAtlas;
}

export interface WordField {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  readonly heartCenter: THREE.Vector3;
  setTime(seconds: number): void;
  setPhases(phaseA: number, phaseB: number): void;
  setBeat(value: number): void;
  setOpacity(value: number): void;
  setCollapse(value: number): void;
  setCollapseCenter(x: number, y: number, z: number): void;
  setCloudScale(x: number, y: number): void;
  setWordScale(value: number): void;
  dispose(): void;
}

interface Outline {
  xs: Float32Array;
  ys: Float32Array;
  angles: Float32Array;
  cum: Float32Array;
  total: number;
}

/**
 * Tabla de la silueta del corazón recorrida por longitud de arco. Colocar las
 * palabras del contorno a intervalos iguales evita los racimos que aparecían
 * al sortear ángulos: la curva se lee limpia aunque haya dos bandas.
 */
function buildOutline(): Outline {
  const count = 1440;
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  const angles = new Float32Array(count);
  const cum = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const edge = heartEdge(Math.cos(angle), Math.sin(angle));
    xs[i] = edge.x;
    ys[i] = edge.y;
  }

  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    const dx = (xs[j] ?? 0) - (xs[i] ?? 0);
    const dy = (ys[j] ?? 0) - (ys[i] ?? 0);
    angles[i] = Math.atan2(dy, dx);
    cum[i] = total;
    total += Math.hypot(dx, dy);
  }

  return { xs, ys, angles, cum, total };
}

function sampleOutline(
  outline: Outline,
  u: number,
): { x: number; y: number; angle: number } {
  const wrapped = ((u % 1) + 1) % 1;
  const target = wrapped * outline.total;
  const count = outline.xs.length;

  let low = 0;
  let high = count - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if ((outline.cum[mid] ?? 0) <= target) low = mid;
    else high = mid - 1;
  }

  const i = low;
  const j = (i + 1) % count;
  const start = outline.cum[i] ?? 0;
  const end = i === count - 1 ? outline.total : (outline.cum[j] ?? outline.total);
  const span = Math.max(1e-5, end - start);
  const f = Math.min(1, Math.max(0, (target - start) / span));

  return {
    x: mix(outline.xs[i] ?? 0, outline.xs[j] ?? 0, f),
    y: mix(outline.ys[i] ?? 0, outline.ys[j] ?? 0, f),
    angle: outline.angles[i] ?? 0,
  };
}

interface HeartLayout {
  points: THREE.Vector3[];
  rim: boolean[];
  rolls: number[];
}

function buildHeartLayout(
  count: number,
  random: () => number,
  scale: number,
  offsetY: number,
): HeartLayout {
  const outline = buildOutline();
  const points: THREE.Vector3[] = [];
  const rim: boolean[] = [];
  const rolls: number[] = [];

  // Dos bandas de contorno: una besa la silueta y otra se hunde un poco,
  // de modo que el borde del corazón tenga cuerpo sin volverse una mancha.
  const rimCount = Math.round(count * 0.38);
  const bands = 2;
  const perBand = Math.ceil(rimCount / bands);
  const step = 1 / perBand;

  for (let band = 0; band < bands && points.length < rimCount; band += 1) {
    for (let slot = 0; slot < perBand && points.length < rimCount; slot += 1) {
      const u = slot * step + band * step * 0.5 + (random() - 0.5) * step * 0.4;
      const edge = sampleOutline(outline, u);
      const radius = Math.hypot(edge.x, edge.y) || 1;
      const pull = 0.032 + band * 0.085 + random() * 0.02;

      points.push(
        new THREE.Vector3(
          (edge.x - (edge.x / radius) * pull) * scale,
          (edge.y - (edge.y / radius) * pull) * scale + offsetY,
          0.86 + band * 0.045 + random() * 0.075,
        ),
      );
      rim.push(true);
      rolls.push(clamp(edge.angle * 0.52, -0.95, 0.95));
    }
  }

  // Relleno en retícula con jitter: cubre el corazón de forma pareja y evita
  // los grumos del muestreo puramente aleatorio, que se leían como manchas.
  // El centro queda libre para que el girasol respire: las palabras dibujan
  // una corona y no se posan sobre los pétalos.
  const fillCount = count - points.length;
  const edgeMargin = 0.14;
  const holeX = 0;
  const holeY = -0.08;
  const holeRX = 0.62;
  const holeRY = 0.55;
  let spacing = 0.12;
  let cells: Array<{ x: number; y: number }> = [];

  for (let attempt = 0; attempt < 60 && cells.length < fillCount; attempt += 1) {
    cells = [];
    const rows = Math.ceil(2.3 / spacing) + 1;
    const cols = Math.ceil(2.4 / spacing) + 1;
    const x0 = -1.18 + spacing * 0.5;
    const y0 = -1.04 + spacing * 0.5;

    for (let row = 0; row < rows; row += 1) {
      const y = y0 + row * spacing;
      const shift = (row % 2) * spacing * 0.5;
      for (let col = 0; col < cols; col += 1) {
        const x = x0 + col * spacing + shift;
        if (x > 1.18 || !heartInside(x, y)) continue;
        const hx = (x - holeX) / holeRX;
        const hy = (y - holeY) / holeRY;
        if (hx * hx + hy * hy < 1) continue;

        const edge = heartEdge(x, y);
        const edgeRadius = Math.hypot(edge.x, edge.y);
        if (Math.hypot(x, y) > edgeRadius - edgeMargin) continue;

        cells.push({ x, y });
      }
    }

    if (cells.length >= fillCount) break;
    spacing *= 0.93;
  }

  // Mezcla de celdas: el orden de la retícula no debe notarse en el resultado.
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = cells[i];
    const b = cells[j];
    if (a !== undefined && b !== undefined) {
      cells[i] = b;
      cells[j] = a;
    }
  }

  const filled = Math.min(fillCount, cells.length);
  for (let i = 0; i < filled; i += 1) {
    const cell = cells[i];
    if (!cell) continue;

    let x = cell.x + (random() - 0.5) * spacing * 0.72;
    let y = cell.y + (random() - 0.5) * spacing * 0.72;
    const edge = heartEdge(x, y);
    if (
      !heartInside(x, y) ||
      Math.hypot(x, y) > Math.hypot(edge.x, edge.y) - edgeMargin * 0.8
    ) {
      x = cell.x;
      y = cell.y;
    }

    points.push(
      new THREE.Vector3(x * scale, y * scale + offsetY, 0.77 + random() * 0.13),
    );
    rim.push(false);
    rolls.push((random() - 0.5) * 0.12);
  }

  // Red de seguridad: completa con las celdas ya calculadas sin volver al
  // azar, que era lo que apelmazaba las palabras en el centro.
  for (let i = filled; i < fillCount && cells.length > 0; i += 1) {
    const cell = cells[i % cells.length];
    if (!cell) break;
    points.push(
      new THREE.Vector3(cell.x * scale, cell.y * scale + offsetY, 0.8 + random() * 0.1),
    );
    rim.push(false);
    rolls.push(0);
  }

  // La inclinación mínima del corazón da parallax cuando la cámara respira.
  const yaw = -0.11;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  for (const point of points) {
    const x = point.x;
    const z = point.z - 0.84;
    point.x = x * cosYaw + z * sinYaw;
    point.z = -x * sinYaw + z * cosYaw + 0.84;
  }

  return { points, rim, rolls };
}

function shuffle<T>(pool: readonly T[], random: () => number): T[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = copy[i];
    const b = copy[j];
    if (a !== undefined && b !== undefined) {
      copy[i] = b;
      copy[j] = a;
    }
  }
  return copy;
}

export function createWordField(options: WordFieldOptions): WordField {
  const {
    atlas,
    count = 240,
    seed = 20260913,
    heartOffsetY = 0.10,
    heartScale = 1.0,
  } = options;

  const random = seededRandom(seed);
  const words = atlas.words;
  if (words.length === 0) throw new Error('El atlas de palabras está vacío.');

  const tile = new Float32Array(count * 4);
  const seeds = new Float32Array(count * 4);
  const motion = new Float32Array(count * 4);
  const seedPos = new Float32Array(count * 3);
  const cloudPos = new Float32Array(count * 3);
  const heartPos = new Float32Array(count * 3);

  const heartTargets = buildHeartLayout(count, random, heartScale, heartOffsetY);

  // El contorno pide palabras cortas; el relleno admite las largas. Se reparten
  // en barajas mezcladas para que una misma frase no caiga tres veces seguidas
  // y el corazón se lea como una constelación, no como un estribillo.
  const shortWords = words.filter((word) => word.aspect <= 3.05);
  const longWords = words.filter((word) => word.aspect > 3.05);
  const shortPool = shortWords.length > 0 ? shortWords : words;
  const rimCount = heartTargets.rim.reduce((total, isRim) => total + (isRim ? 1 : 0), 0);

  const makeDeck = (pool: readonly AtlasWord[], total: number): AtlasWord[] => {
    const deck: AtlasWord[] = [];
    let bag: AtlasWord[] = [];
    while (deck.length < total) {
      if (bag.length === 0) bag = shuffle(pool, random);
      const next = bag.pop();
      if (next === undefined) break;
      deck.push(next);
    }
    return deck;
  };

  const rimDeck = makeDeck(shortPool, rimCount);
  const fillDeck = makeDeck(longWords.length > 0 ? words : shortPool, count - rimCount);
  let rimSeen = 0;
  let fillSeen = 0;

  for (let i = 0; i < count; i += 1) {
    const heart = heartTargets.points[i];
    if (!heart) continue;
    const isRim = heartTargets.rim[i] === true;
    const word = isRim ? rimDeck[rimSeen++] : fillDeck[fillSeen++];
    if (!word) continue;

    const u0 = word.x / atlas.width;
    const v0 = 1 - (word.y + word.h) / atlas.height;
    const du = word.w / atlas.width;
    const dv = word.h / atlas.height;
    tile[i * 4] = u0;
    tile[i * 4 + 1] = v0;
    tile[i * 4 + 2] = du;
    tile[i * 4 + 3] = dv;

    const sizeScale = isRim
      ? 0.062 + random() * 0.017
      : 0.048 + random() * 0.017;

    seeds[i * 4] = random();
    seeds[i * 4 + 1] = random();
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();

    motion[i * 4] = random() * 0.62;
    motion[i * 4 + 1] = random() * 0.46;
    motion[i * 4 + 2] = sizeScale;
    motion[i * 4 + 3] = heartTargets.rolls[i] ?? 0;

    const seedAngle = random() * Math.PI * 2;
    const seedRadius = Math.sqrt(random()) * 0.42;
    seedPos[i * 3] = Math.cos(seedAngle) * seedRadius;
    seedPos[i * 3 + 1] = Math.sin(seedAngle) * seedRadius * 0.82;
    seedPos[i * 3 + 2] = 0.10 + random() * 0.22;

    // Constelación alrededor de la flor: un anillo ancho que roza las puntas
    // de los pétalos sin tapar el disco. El reparto usa dos secuencias áureas
    // (ángulo y radio) para que las palabras no se apilen en un mismo radio.
    const ringLift = (i * 0.6180339887498949 + 0.37) % 1;
    const ringRadius = 0.70 + ringLift * 0.38;
    const cloudAngle = i * 2.399963229728653 + (random() - 0.5) * 0.12;
    cloudPos[i * 3] = Math.cos(cloudAngle) * ringRadius;
    cloudPos[i * 3 + 1] =
      Math.sin(cloudAngle) * ringRadius * 0.92 + (random() - 0.5) * 0.06;
    cloudPos[i * 3 + 2] =
      0.40 + Math.sin(cloudAngle * 2.0) * 0.18 + (random() - 0.5) * 0.32;

    heartPos[i * 3] = heart.x;
    heartPos[i * 3 + 1] = heart.y;
    heartPos[i * 3 + 2] = heart.z;
  }

  const base = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.attributes.position = base.attributes.position!;
  geometry.attributes.uv = base.attributes.uv!;
  geometry.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 4));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute('aMotion', new THREE.InstancedBufferAttribute(motion, 4));
  geometry.setAttribute('aSeedPos', new THREE.InstancedBufferAttribute(seedPos, 3));
  geometry.setAttribute('aCloudPos', new THREE.InstancedBufferAttribute(cloudPos, 3));
  geometry.setAttribute('aHeartPos', new THREE.InstancedBufferAttribute(heartPos, 3));
  geometry.instanceCount = Math.min(count, heartTargets.points.length);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.6), 4.5);

  const heartCenter = new THREE.Vector3(0, 0.22, 0.84);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: atlas.texture },
      uTime: { value: 0 },
      uPhaseA: { value: 0 },
      uPhaseB: { value: 0 },
      uBeat: { value: 0 },
      uOpacity: { value: 1 },
      uCollapse: { value: 0 },
      uWordScale: { value: 1 },
      uAtlasSize: { value: new THREE.Vector2(atlas.width, atlas.height) },
      uCloudScale: { value: new THREE.Vector2(1.9, 1.05) },
      uCollapseCenter: { value: new THREE.Vector3(0, 0.08, 0.9) },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    mesh,
    material,
    heartCenter,
    setTime(seconds: number): void {
      material.uniforms.uTime!.value = seconds;
    },
    setPhases(phaseA: number, phaseB: number): void {
      material.uniforms.uPhaseA!.value = clamp(phaseA, 0, 1);
      material.uniforms.uPhaseB!.value = clamp(phaseB, 0, 1);
    },
    setBeat(value: number): void {
      material.uniforms.uBeat!.value = value;
    },
    setOpacity(value: number): void {
      material.uniforms.uOpacity!.value = clamp(value, 0, 1);
    },
    setCollapse(value: number): void {
      material.uniforms.uCollapse!.value = clamp(value, 0, 1);
    },
    setCollapseCenter(x: number, y: number, z: number): void {
      material.uniforms.uCollapseCenter!.value.set(x, y, z);
    },
    setCloudScale(x: number, y: number): void {
      material.uniforms.uCloudScale!.value.set(Math.max(0.2, x), Math.max(0.2, y));
    },
    setWordScale(value: number): void {
      material.uniforms.uWordScale!.value = Math.max(0.1, value);
    },
    dispose(): void {
      base.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
