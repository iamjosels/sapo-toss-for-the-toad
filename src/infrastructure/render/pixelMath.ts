import type { PixelScale } from '../../config/scene';

export interface PixelTarget {
  /** Tamaño del render del mundo en píxeles. */
  readonly width: number;
  readonly height: number;
  /** Píxeles de pantalla (del canvas) por píxel del mundo. Siempre entero. */
  readonly factor: number;
}

/**
 * Tamaño del render del mundo para un canvas de `canvasWidth × canvasHeight` píxeles reales.
 * El factor se expresa en píxeles CSS, así ×3 a 1920 × 1080 con DPR 1 da 640 × 360. El tamaño se redondea
 * hacia arriba y el shader recorta, para que cada píxel del mundo ocupe exactamente `factor × factor`.
 */
export const pixelTarget = (
  canvasWidth: number,
  canvasHeight: number,
  pixelRatio: number,
  scale: PixelScale,
): PixelTarget => {
  const width = Math.max(1, Math.floor(canvasWidth));
  const height = Math.max(1, Math.floor(canvasHeight));
  if (scale === 'off') return { width, height, factor: 1 };
  const factor = Math.max(1, Math.round(scale * Math.max(1, pixelRatio)));
  return { width: Math.ceil(width / factor), height: Math.ceil(height / factor), factor };
};

/**
 * Campo de visión vertical (en grados) para que entre `minWidth` metros de ancho a `distance` de la cámara.
 * En pantallas angostas se abre el campo de visión; en anchas se usa el base.
 */
export const fitVerticalFov = (baseFov: number, aspect: number, minWidth: number, distance: number): number => {
  const neededHalfHorizontal = Math.atan(minWidth / 2 / distance);
  const neededVertical = 2 * Math.atan(Math.tan(neededHalfHorizontal) / Math.max(aspect, 0.1));
  return Math.max(baseFov, (neededVertical * 180) / Math.PI);
};

/** Opacidad de la sombra circular de una moneda según su altura sobre la mesa. */
export const shadowOpacity = (height: number, maxOpacity: number, fadeHeight: number): number => {
  if (height <= 0) return maxOpacity;
  return maxOpacity * Math.max(0, 1 - height / fadeHeight);
};

/** Escala de la sombra: más grande y difusa cuanto más alta está la moneda. */
export const shadowScale = (height: number, fadeHeight: number): number =>
  1 + Math.min(1, Math.max(0, height) / fadeHeight) * 0.8;
