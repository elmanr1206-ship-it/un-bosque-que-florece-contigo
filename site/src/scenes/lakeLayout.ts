/**
 * Composición compartida del lago en coordenadas de baja resolución.
 *
 * Todo el arte (fondo, reflejos, columpio, partículas) se coloca a partir de
 * estas medidas para que el encuadre funcione en horizontal y en vertical.
 */

export interface LakeLayout {
  readonly W: number;
  readonly H: number;
  readonly narrow: boolean;
  /** Línea del horizonte en píxeles. */
  readonly horizonY: number;
  /** Orilla base (parte superior de la hierba) en píxeles. */
  readonly bankY: number;
  readonly trunkX: number;
  readonly trunkWidth: number;
  readonly swingX: number;
  readonly swingAnchorY: number;
  readonly swingSeatY: number;
  readonly swingSeatW: number;
  readonly sunX: number;
  readonly sunY: number;
  readonly sunRx: number;
  readonly sunRy: number;
  /** Borde superior de la hierba para cada columna. */
  bankTopAt(x: number): number;
  /** Borde inferior del dosel (0..1) para una x normalizada. */
  canopyEdge(nx: number): number;
}

export function createLakeLayout(W: number, H: number): LakeLayout {
  const narrow = W / H < 0.85;
  const horizonY = Math.round(H * 0.437);
  const bankY = Math.round(H * 0.715);
  const trunkX = Math.round(W * (narrow ? 0.832 : 0.8));
  const trunkWidth = Math.max(9, Math.round(W * (narrow ? 0.14 : 0.095)));
  const swingX = Math.round(W * (narrow ? 0.545 : 0.605));
  const swingSeatY = Math.round(horizonY + (bankY - horizonY) * 0.6);
  const swingSeatW = Math.max(20, Math.min(58, Math.round(W * 0.145)));
  const sunX = Math.round(W * (narrow ? 0.31 : 0.335));
  const sunY = Math.round(horizonY + (bankY - horizonY) * 0.45);
  const sunRx = Math.round(W * (narrow ? 0.155 : 0.12));
  const sunRy = Math.round(H * 0.055);

  const canopyEdge = (nx: number): number => {
    const left = Math.exp(-Math.pow(nx / 0.17, 2)) * 0.165;
    const right = Math.exp(-Math.pow((1 - nx) / 0.2, 2)) * 0.085;
    const lift = Math.exp(-Math.pow((nx - 0.42) / 0.18, 2)) * 0.035;
    return 0.235 + left + right - lift + 0.012 * Math.sin(nx * 29 + 0.7);
  };

  const bankTopAt = (x: number): number => {
    const nx = x / Math.max(1, W);
    return Math.round(
      bankY + Math.sin(nx * 9.5) * H * 0.006 + Math.sin(nx * 27 + 1.3) * H * 0.004,
    );
  };

  const anchorEdge = canopyEdge(swingX / Math.max(1, W));
  const swingAnchorY = Math.round((anchorEdge + 0.012) * H);

  return {
    W,
    H,
    narrow,
    horizonY,
    bankY,
    trunkX,
    trunkWidth,
    swingX,
    swingAnchorY,
    swingSeatY,
    swingSeatW,
    sunX,
    sunY,
    sunRx,
    sunRy,
    bankTopAt,
    canopyEdge,
  };
}
