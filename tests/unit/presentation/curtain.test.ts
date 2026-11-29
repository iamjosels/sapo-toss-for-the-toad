import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { luminance } from '../../../src/config/scene';
import { BARRIO_CARD_SECONDS, CURTAIN_BANDS } from '../../../src/presentation/ui/Curtain';

const css = (file: string): string => readFileSync(new URL(`../../../src/styles/${file}`, import.meta.url), 'utf8');
const paletteColor = (name: string): string => {
  const match = css('base.css').match(new RegExp(`--c-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`No existe --c-${name} en base.css`);
  return match[1];
};

describe('Cortina entre pantallas', () => {
  it('usa las mismas franjas que la marca del juego, en el mismo orden', () => {
    const stripes = css('ui.css').match(/\.stripes \{[\s\S]*?\}/)?.[0] ?? '';
    const brand = [...stripes.matchAll(/var\(--c-([a-z]+)\)/g)].map((m) => m[1]);
    expect([...CURTAIN_BANDS]).toEqual(brand);
  });

  it('ninguna franja es oscura: sobre la escena de noche parecería que la cortina no bajó entera', () => {
    const night = luminance(paletteColor('night'));
    for (const band of CURTAIN_BANDS) {
      expect(luminance(paletteColor(band))).toBeGreaterThan(0.15);
      expect(luminance(paletteColor(band))).toBeGreaterThan(night * 20);
    }
  });

  it('cada franja tiene su color en la hoja de estilos', () => {
    const styles = css('screens.css');
    for (const band of CURTAIN_BANDS) {
      expect(styles).toContain(`.curtain__band--${band} {\n  background: var(--c-${band});`);
    }
    expect(styles).not.toContain('.curtain__band--night');
  });

  it('la tarjeta del barrio entra con la cortina cerrada y deja tiempo para leerla', () => {
    const styles = css('screens.css');
    const seconds = (pattern: RegExp): number => {
      const value = styles.match(pattern)?.[1];
      if (!value) throw new Error(`No se encontró ${pattern}`);
      return Number(value);
    };
    const bandDuration = seconds(/\.curtain\.is-in \.curtain__band \{\s*animation: curtain-in ([\d.]+)s/);
    const bandStagger = seconds(
      /\.curtain\.is-in \.curtain__band \{[^}]*animation-delay: calc\(var\(--i\) \* ([\d.]+)s\)/,
    );
    const closedAt = bandDuration + (CURTAIN_BANDS.length - 1) * bandStagger;
    const cardAppears = seconds(
      /\.curtain\.has-card\.is-in \.curtain__card \{\s*animation: fade-in [\d.]+s ease-out ([\d.]+)s/,
    );
    const lineDuration = seconds(/\.curtain__card > \* \{\s*animation: card-in ([\d.]+)s/);
    const lastLineDelay = seconds(/\.curtain__card > :nth-child\(4\) \{\s*animation-delay: ([\d.]+)s/);
    expect(cardAppears).toBeGreaterThanOrEqual(closedAt);
    expect(BARRIO_CARD_SECONDS - (lastLineDelay + lineDuration)).toBeGreaterThanOrEqual(0.7);
  });
});
