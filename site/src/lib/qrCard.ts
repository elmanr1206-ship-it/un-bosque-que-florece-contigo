import * as THREE from 'three';
import QRCode from 'qrcode';
import { clamp01, easeOutCubic, smoothstep } from './math';

/**
 * La postal final: un QR impreso en papel crema. No hay instrucciones ni
 * leyendas; solo el código y la firma.
 */

const CARD_W = 1024;
const CARD_H = 1280;

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

async function buildCardTexture(target: string, wordmark: string): Promise<THREE.Texture> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear la postal.');

  try {
    await document.fonts.load('italic 130px "Instrument Serif"');
  } catch {
    // Si la fuente no está, cae a Georgia; la postal sigue siendo legible.
  }

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, target, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 800,
    color: {
      dark: '#111a28',
      light: '#00000000',
    },
  });

  ctx.save();
  roundedRect(ctx, 0, 0, CARD_W, CARD_H, 64);
  ctx.clip();

  const paper = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  paper.addColorStop(0, '#fbf5e8');
  paper.addColorStop(0.55, '#f4ecdd');
  paper.addColorStop(1, '#e9ddc8');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Grano de papel: diminuto, irregular, sin ensuciar el QR.
  for (let i = 0; i < 5200; i += 1) {
    const x = Math.random() * CARD_W;
    const y = Math.random() * CARD_H;
    const shade = Math.random() < 0.5 ? 20 : 255;
    ctx.fillStyle = `rgba(${shade}, ${shade * 0.9}, ${shade * 0.76}, ${0.012 + Math.random() * 0.028})`;
    ctx.fillRect(x, y, 1 + Math.random() * 1.4, 1 + Math.random() * 1.4);
  }

  // Luz de papel: un brillo muy tenue arriba a la izquierda.
  const light = ctx.createRadialGradient(
    CARD_W * 0.3,
    CARD_H * 0.18,
    20,
    CARD_W * 0.3,
    CARD_H * 0.18,
    CARD_W * 0.9,
  );
  light.addColorStop(0, 'rgba(255, 252, 235, 0.45)');
  light.addColorStop(1, 'rgba(255, 252, 235, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.drawImage(qrCanvas, (CARD_W - 640) / 2, 168, 640, 640);

  // Firma al pie.
  ctx.fillStyle = '#17202e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 132px "Instrument Serif", Georgia, serif';
  ctx.fillText(wordmark, CARD_W / 2, 1020);

  // Un filete fino para que la postal tenga borde propio.
  // (Se omite el trazo: a este tamaño se leía como una segunda tarjeta.)

  // Viñeta de papel.
  const shade = ctx.createRadialGradient(
    CARD_W / 2,
    CARD_H * 0.45,
    CARD_W * 0.2,
    CARD_W / 2,
    CARD_H * 0.45,
    CARD_W * 0.82,
  );
  shade.addColorStop(0, 'rgba(20, 24, 30, 0)');
  shade.addColorStop(1, 'rgba(20, 24, 30, 0.13)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeGlowTexture(): THREE.Texture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, 'rgba(255, 128, 170, 0.62)');
    gradient.addColorStop(0.3, 'rgba(255, 84, 142, 0.3)');
    gradient.addColorStop(0.62, 'rgba(255, 110, 116, 0.1)');
    gradient.addColorStop(1, 'rgba(255, 110, 116, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface QrCard {
  readonly group: THREE.Group;
  setReveal(value: number): void;
  setSize(height: number): void;
  setTime(seconds: number): void;
  dispose(): void;
}

export async function createQrCard(target: string, wordmark: string): Promise<QrCard> {
  const texture = await buildCardTexture(target, wordmark);
  const glowTexture = makeGlowTexture();

  const group = new THREE.Group();

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  glow.position.z = -0.03;
  glow.renderOrder = 0;
  group.add(glow);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });

  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1), material);
  card.renderOrder = 8;
  group.add(card);

  // Añadimos la reproducción del QR como una capa de brillo para que el
  // código respire sobre el fondo, sin tocar el contraste del papel.
  const glowMaterial = glow.material as THREE.MeshBasicMaterial;
  const cardMaterial = material;
  let height = 1.4;
  let reveal = 0;

  const applySize = (): void => {
    card.scale.set(height * 0.8, height, 1);
    glow.scale.set(height * 1.42, height * 1.42, 1);
  };

  const applyReveal = (): void => {
    const eased = easeOutCubic(clamp01(reveal));
    group.scale.setScalar(0.9 + 0.1 * eased);
    cardMaterial.opacity = eased;
    glowMaterial.opacity = eased * 0.38;
    group.visible = reveal > 0.001;
  };

  applySize();
  applyReveal();
  group.visible = false;

  return {
    group,
    setReveal(value: number): void {
      reveal = value;
      applyReveal();
    },
    setSize(nextHeight: number): void {
      height = Math.max(0.2, nextHeight);
      applySize();
    },
    setTime(seconds: number): void {
      const float = Math.sin(seconds * 0.52) * 0.012;
      group.position.y = float;
      group.rotation.z = Math.sin(seconds * 0.31 + 1.2) * 0.004;
      group.rotation.x = Math.sin(seconds * 0.27) * 0.006;
      // Un halo lento alrededor del papel, como si la luz viniera de la flor.
      glowMaterial.opacity =
        smoothstep(0, 1, reveal) * (0.32 + 0.06 * Math.sin(seconds * 0.7));
    },
    dispose(): void {
      texture.dispose();
      glowTexture.dispose();
      cardMaterial.dispose();
      glowMaterial.dispose();
      card.geometry.dispose();
      glow.geometry.dispose();
    },
  };
}
