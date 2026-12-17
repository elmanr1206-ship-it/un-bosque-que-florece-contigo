import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * ASCII real, no dot-matrix.
 *
 * La técnica es la de ascii-lab-public (MIT): se construye un atlas con los
 * glifos de una fuente monoespaciada, se mide la tinta real de cada carácter y
 * cada celda elige el glifo cuya densidad se acerca más a su luminancia.
 *
 * Aquí el atlas y la elección viven en un shader para que corra a 60 fps.
 * La rampa y el truco de contornos (/ \ | -) vienen de 05-bird-canopy.
 */

export const ASCII_RAMP = ' .,:;r*+tivcoxXJ$B#@%';
const EDGE_RAMP = '/\\|-';

const TILE_W = 64;
const TILE_H = 104;
const LUT_SIZE = 256;

const downsampleVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const downsampleFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D tDiffuse;
  uniform vec2 uCellUv;

  varying vec2 vUv;

  void main() {
    // Promedio de 9 muestras por celda: el equivalente a INTER_AREA del
    // proceso de ascii-lab. Sin esto, muestrear un píxel por celda convierte
    // la foto en ruido.
    vec2 o = uCellUv * 0.38;
    vec2 o2 = uCellUv * 0.76;
    vec3 color = texture2D(tDiffuse, vUv).rgb * 0.28;
    color += texture2D(tDiffuse, vUv + vec2(o.x, 0.0)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv - vec2(o.x, 0.0)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv + vec2(0.0, o.y)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv - vec2(0.0, o.y)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv + vec2(o2.x, o2.y)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv + vec2(-o2.x, o2.y)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv + vec2(o2.x, -o2.y)).rgb * 0.09;
    color += texture2D(tDiffuse, vUv + vec2(-o2.x, -o2.y)).rgb * 0.09;
    gl_FragColor = vec4(color, 1.0);
  }
`;

interface GlyphAtlas {
  texture: THREE.CanvasTexture;
  lut: THREE.DataTexture;
  glyphs: string[];
  edge: Record<string, number>;
  columns: number;
}

function drawGlyph(ctx: CanvasRenderingContext2D, char: string, x: number): void {
  ctx.save();
  ctx.translate(x, 0);
  ctx.clearRect(0, 0, TILE_W, TILE_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = `400 ${Math.round(TILE_H * 0.9)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(char, TILE_W / 2, TILE_H * 0.78);
  ctx.restore();
}

function buildGlyphAtlas(ramp: string): GlyphAtlas {
  const densityChars = [...ramp].filter((char) => char !== ' ');
  const probe = document.createElement('canvas');
  probe.width = TILE_W;
  probe.height = TILE_H;
  const probeCtx = probe.getContext('2d', { willReadFrequently: true });
  if (!probeCtx) throw new Error('No se pudo crear el canvas del atlas ASCII.');

  // Medimos la tinta real de cada carácter para ordenarlos de claro a oscuro.
  const measured = densityChars.map((char) => {
    drawGlyph(probeCtx, char, 0);
    const data = probeCtx.getImageData(0, 0, TILE_W, TILE_H).data;
    let ink = 0;
    for (let index = 3; index < data.length; index += 4) ink += data[index] ?? 0;
    return { char, ink };
  });

  measured.sort((a, b) => a.ink - b.ink);

  const glyphs = [' ', ...measured.map((item) => item.char), ...EDGE_RAMP];
  const columns = glyphs.length - 1;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W * columns;
  canvas.height = TILE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el atlas ASCII.');

  for (let index = 0; index < columns; index += 1) {
    drawGlyph(ctx, glyphs[index + 1] ?? '', index * TILE_W);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const cells = TILE_W * TILE_H * 255;
  const densities = [0, ...measured.map((item) => item.ink / cells)];

  // LUT de 256 niveles: luminancia -> índice de glifo. Evita el bucle por píxel.
  // Las densidades son absolutas (fracción de tinta del carácter en la celda),
  // como en ascii-lab: el objetivo máximo es ~0.285, así que solo se usa la
  // parte baja de la LUT.
  const lutData = new Uint8Array(LUT_SIZE);
  for (let level = 0; level < LUT_SIZE; level += 1) {
    const target = (level / (LUT_SIZE - 1)) * 0.30;
    let best = Number.POSITIVE_INFINITY;
    let bestIndex = 0;
    for (let index = 0; index < densities.length; index += 1) {
      const distance = Math.abs((densities[index] ?? 0) - target);
      if (distance < best) {
        best = distance;
        bestIndex = index;
      }
    }
    lutData[level] = bestIndex;
  }

  const lut = new THREE.DataTexture(lutData, LUT_SIZE, 1, THREE.RedFormat);
  lut.minFilter = THREE.NearestFilter;
  lut.magFilter = THREE.NearestFilter;
  lut.generateMipmaps = false;
  lut.needsUpdate = true;

  const edge: Record<string, number> = {};
  for (const char of EDGE_RAMP) {
    edge[char] = glyphs.indexOf(char);
  }

  return { texture, lut, glyphs, edge, columns };
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D tDiffuse;
  uniform sampler2D uScene;
  uniform sampler2D uAtlas;
  uniform sampler2D uLut;
  uniform vec2 uResolution;
  uniform vec2 uCell;
  uniform vec2 uSceneSize;
  uniform vec2 uTile;
  uniform vec2 uAtlasSize;
  uniform float uSlash;
  uniform float uBackslash;
  uniform float uDash;
  uniform float uPipe;
  uniform float uDensity;
  uniform float uGamma;
  uniform float uSharp;
  uniform float uFloor;
  uniform float uEdge;
  uniform float uEdgeLum;
  uniform float uAmount;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float luma(vec3 color) {
    return dot(color, vec3(0.2126, 0.7152, 0.0722));
  }

  void main() {
    vec2 pixel = gl_FragCoord.xy;
    vec2 cell = floor(pixel / uCell);
    vec2 local = fract(pixel / uCell);

    // La escena ya viene promediada a un texel por celda.
    vec2 sceneUv = (cell + 0.5) / uSceneSize;
    vec3 scene = texture2D(uScene, sceneUv).rgb;
    float lum = luma(scene);

    // Contornos: si la luz cambia mucho entre celdas vecinas, usamos / \ | -.
    // Así el dibujo conserva bordes que la densidad sola perdería.
    vec2 texel = 1.0 / uSceneSize;
    float left = luma(texture2D(uScene, sceneUv - vec2(texel.x, 0.0)).rgb);
    float right = luma(texture2D(uScene, sceneUv + vec2(texel.x, 0.0)).rgb);
    float down = luma(texture2D(uScene, sceneUv - vec2(0.0, texel.y)).rgb);
    float up = luma(texture2D(uScene, sceneUv + vec2(0.0, texel.y)).rgb);
    float average = (left + right + down + up) * 0.25;

    // Densidad objetivo: la misma curva que ascii-lab-public (05-bird-canopy),
    // calibrada con la tinta real de esta fuente. El realce local mantiene
    // legibles los bordes cuando la foto es suave.
    float shaped = clamp(lum + max(lum - average, 0.0) * uSharp, 0.0, 1.0);
    float density = uDensity * pow(shaped, uGamma);
    // Puerta de ruido: la noche queda en negro limpio, sin comas sueltas.
    density *= smoothstep(uFloor, uFloor * 2.5, lum);
    density = clamp(density + (hash12(cell) - 0.5) * 0.012, 0.0, uDensity);

    float index = floor(texture2D(uLut, vec2(density / 0.30, 0.5)).r * 255.0 + 0.5);

    float dx = right - left;
    float dy = up - down;
    float edge = max(abs(dx), abs(dy));

    if (edge > uEdge && lum > uEdgeLum) {
      if (abs(dx) > abs(dy) * 1.8) {
        index = uDash;
      } else if (abs(dy) > abs(dx) * 1.8) {
        index = uPipe;
      } else {
        index = dx * dy > 0.0 ? uSlash : uBackslash;
      }
    }

    // Índice 0 = espacio: papel limpio.
    float alpha = 0.0;
    if (index > 0.5) {
      float tileX = index - 1.0;
      vec2 atlasUv = vec2(
        (tileX + local.x) * uTile.x,
        local.y * uTile.y
      ) / uAtlasSize;
      alpha = texture2D(uAtlas, atlasUv).a;
    }

    // Tinta: el color de la escena, encendido para que se lea sobre negro.
    vec3 ink = min(vec3(1.0), scene * 1.22 + vec3(0.018, 0.022, 0.030));
    ink = mix(ink, vec3(1.0, 0.92, 0.76), smoothstep(0.72, 0.99, lum) * 0.18);

    vec3 paper = vec3(0.0025, 0.004, 0.008) + scene * 0.055;
    vec3 color = mix(paper, ink, alpha);

    // Un halo mínimo en los glifos más brillantes.
    color += scene * smoothstep(0.74, 1.0, lum) * 0.045;

    // Disolución: 1 = ASCII puro, 0 = la escena original. Permite que la
    // imagen "respire" entre el dibujo de caracteres y la fotografía.
    vec3 clean = texture2D(tDiffuse, vUv).rgb;
    color = mix(clean, color, uAmount);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const shader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uScene: { value: null as THREE.Texture | null },
    uAtlas: { value: null as THREE.Texture | null },
    uLut: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCell: { value: new THREE.Vector2(8, 13) },
    uSceneSize: { value: new THREE.Vector2(1, 1) },
    uTile: { value: new THREE.Vector2(TILE_W, TILE_H) },
    uAtlasSize: { value: new THREE.Vector2(1, 1) },
    uSlash: { value: 1 },
    uBackslash: { value: 1 },
    uDash: { value: 1 },
    uPipe: { value: 1 },
    uDensity: { value: 0.285 },
    uGamma: { value: 0.83 },
    uSharp: { value: 0.55 },
    uFloor: { value: 0.085 },
    uEdge: { value: 0.30 },
    uEdgeLum: { value: 0.22 },
    uAmount: { value: 1 },
  },
  vertexShader,
  fragmentShader,
};

export class AsciiPass extends ShaderPass {
  private readonly atlas: GlyphAtlas;
  private readonly lowTarget: THREE.WebGLRenderTarget;
  private readonly lowScene = new THREE.Scene();
  private readonly lowCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly lowMaterial: THREE.ShaderMaterial;
  private cellsX = 1;
  private cellsY = 1;

  constructor(ramp = ASCII_RAMP) {
    super(shader);
    this.atlas = buildGlyphAtlas(ramp);

    // ShaderPass ya clonó los uniforms en this.material.uniforms: usamos esa
    // misma referencia para que los valores lleguen al shader.
    this.uniforms.uAtlas!.value = this.atlas.texture;
    this.uniforms.uLut!.value = this.atlas.lut;
    this.uniforms.uAtlasSize!.value.set(TILE_W * this.atlas.columns, TILE_H);
    this.uniforms.uSlash!.value = this.atlas.edge['/'] ?? 1;
    this.uniforms.uBackslash!.value = this.atlas.edge['\\'] ?? 1;
    this.uniforms.uDash!.value = this.atlas.edge['-'] ?? 1;
    this.uniforms.uPipe!.value = this.atlas.edge['|'] ?? 1;

    this.lowTarget = new THREE.WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      stencilBuffer: false,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.lowTarget.texture.colorSpace = THREE.NoColorSpace;

    this.lowMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uCellUv: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: downsampleVertex,
      fragmentShader: downsampleFragment,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lowMaterial);
    quad.frustumCulled = false;
    this.lowScene.add(quad);
  }

  /** Ajusta la curva densidad/luminancia (la de ascii-lab por defecto). */
  setTone(density = 0.285, gamma = 0.83): void {
    this.uniforms.uDensity!.value = density;
    this.uniforms.uGamma!.value = gamma;
  }

  /** Umbral de contornos: más alto = menos ruido en zonas suaves. */
  setEdges(threshold = 0.30, minLum = 0.22): void {
    this.uniforms.uEdge!.value = threshold;
    this.uniforms.uEdgeLum!.value = minLum;
  }

  /** Realce local de bordes (0 = sin realce, más suave para fotos). */
  setSharp(value = 0.55): void {
    this.uniforms.uSharp!.value = value;
  }

  /** Puerta de ruido: por debajo de este brillo la celda queda en negro. */
  setFloor(value = 0.085): void {
    this.uniforms.uFloor!.value = value;
  }

  /**
   * Disuelve el ASCII hacia la imagen limpia.
   * 1 = caracteres, 0 = escena original.
   */
  setAmount(value = 1): void {
    this.uniforms.uAmount!.value = THREE.MathUtils.clamp(value, 0, 1);
  }

  /**
   * Tamaño CSS y DPR actuales; ajusta la rejilla de caracteres.
   * `columns` permite pedir una rejilla más fina (por ejemplo, para una foto).
   */
  setViewport(width: number, height: number, dpr: number, columns?: number): void {
    const compact = width < 720;
    const target = columns ?? (compact ? 48 : 104);
    const minCell = compact ? 7.2 : 8.4;
    const maxCell = compact ? 9.6 : 15.2;
    const cellWidth = Math.max(minCell, Math.min(maxCell, width / target));
    const cellHeight = cellWidth * 1.62;

    this.uniforms.uResolution!.value.set(width * dpr, height * dpr);
    this.uniforms.uCell!.value.set(cellWidth * dpr, cellHeight * dpr);

    this.cellsX = Math.max(1, Math.ceil(width / cellWidth));
    this.cellsY = Math.max(1, Math.ceil(height / cellHeight));
    this.lowTarget.setSize(this.cellsX, this.cellsY);
    this.uniforms.uSceneSize!.value.set(this.cellsX, this.cellsY);

    this.lowMaterial.uniforms.uCellUv!.value.set(
      cellWidth / width,
      cellHeight / height,
    );
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    // Promediamos la escena a un texel por celda antes de elegir glifos.
    const previousTarget = renderer.getRenderTarget();
    this.lowMaterial.uniforms.tDiffuse!.value = readBuffer.texture;
    renderer.setRenderTarget(this.lowTarget);
    renderer.render(this.lowScene, this.lowCamera);
    renderer.setRenderTarget(previousTarget);

    this.uniforms.uScene!.value = this.lowTarget.texture;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  }

  /** Solo para depuración/tests: la rampa ordenada por densidad. */
  get ramp(): string {
    return this.atlas.glyphs.join('');
  }
}
