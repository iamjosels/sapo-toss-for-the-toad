import { describe, expect, it } from 'vitest';
import { fitVerticalFov, pixelTarget, shadowOpacity, shadowScale } from '../../../src/infrastructure/render/pixelMath';

describe('Render pixelado', () => {
  it('×3 a 1920 × 1080 con DPR 1 da 640 × 360', () => {
    expect(pixelTarget(1920, 1080, 1, 3)).toEqual({ width: 640, height: 360, factor: 3 });
  });

  it('el factor se mide en píxeles CSS: con DPR 2 se duplica', () => {
    expect(pixelTarget(2880, 1800, 2, 3)).toEqual({ width: 480, height: 300, factor: 6 });
  });

  it('redondea hacia arriba para cubrir todo el canvas con un factor entero', () => {
    const target = pixelTarget(1366, 768, 1, 4);
    expect(target).toEqual({ width: 342, height: 192, factor: 4 });
    expect(target.width * target.factor).toBeGreaterThanOrEqual(1366);
  });

  it('"sin pixelado" usa el tamaño real del canvas', () => {
    expect(pixelTarget(1920, 1080, 1.5, 'off')).toEqual({ width: 1920, height: 1080, factor: 1 });
  });

  it('nunca devuelve tamaños de cero', () => {
    expect(pixelTarget(0, 0, 1, 2)).toEqual({ width: 1, height: 1, factor: 2 });
  });
});

describe('Encuadre y sombras', () => {
  it('en pantallas anchas usa el campo de visión base', () => {
    expect(fitVerticalFov(30, 16 / 9, 0.92, 1.2)).toBe(30);
  });

  it('en pantallas angostas abre el campo de visión para que entre la mesa', () => {
    const portrait = fitVerticalFov(30, 9 / 16, 0.92, 1.2);
    expect(portrait).toBeGreaterThan(30);
    const half = Math.atan(Math.tan((portrait * Math.PI) / 360) * (9 / 16));
    expect(Math.tan(half) * 1.2 * 2).toBeCloseTo(0.92, 5);
  });

  it('la sombra de la moneda se aclara y crece con la altura', () => {
    expect(shadowOpacity(0, 0.5, 0.6)).toBe(0.5);
    expect(shadowOpacity(0.3, 0.5, 0.6)).toBeCloseTo(0.25);
    expect(shadowOpacity(1, 0.5, 0.6)).toBe(0);
    expect(shadowScale(0, 0.6)).toBe(1);
    expect(shadowScale(0.6, 0.6)).toBeCloseTo(1.8);
  });
});
