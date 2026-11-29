import { describe, expect, it } from 'vitest';
import { BARRIOS } from '../../../src/config';
import { BRAVA_MOODS, BRAVA_MUSIC, BRAVA_TAGLINES, PARTY } from '../../../src/config/brava';
import { KEEPER } from '../../../src/config/cantina';
import { MOODS, luminance } from '../../../src/config/scene';
import {
  BRAVA_PROGRESSION,
  HARMONIC_A,
  barFor,
  bravaBar,
  chichaBar,
} from '../../../src/infrastructure/audio/musicPattern';
import { mulberry32 } from '../../../src/shared/rng';

const rng = (seed: number) => ({ next: mulberry32(seed) });
const style = BRAVA_MUSIC[0] ?? { bpm: 108, transpose: 0, timbales: true, genre: 'brava' as const };
const of = (bar: number, instrument: string, intensity: 0 | 1 = 0) =>
  bravaBar(bar, intensity, rng(bar + 7), style).filter((event) => event.instrument === instrument);

/** Contraste WCAG entre dos colores. */
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('Cumbia brava (música de la Noche brava)', () => {
  it('es determinista y distinta de la chicha de cantina', () => {
    expect(bravaBar(5, 0, rng(3), style)).toEqual(bravaBar(5, 0, rng(3), style));
    expect(barFor(style)).toBe(bravaBar);
    expect(barFor(BARRIOS[0]?.music ?? style)).toBe(chichaBar);
  });

  it('es para bailar: bombo en los cuatro tiempos y cencerro a contratiempo (la chicha tiene dos bombos)', () => {
    expect(of(0, 'kick').map((event) => event.beat)).toEqual([0, 1, 2, 3]);
    expect(of(0, 'cowbell').map((event) => event.beat)).toEqual([0.5, 1.5, 2.5, 3.5]);
    expect(chichaBar(0, 0, rng(1)).filter((event) => event.instrument === 'kick')).toHaveLength(2);
  });

  it('el órgano marca el acorde de la cadencia andaluza (La menor, Sol, Fa, Mi mayor)', () => {
    const expected: Record<number, number[]> = { 45: [0, 3, 7], 43: [0, 4, 7], 41: [0, 4, 7], 40: [0, 4, 7] };
    for (let bar = 0; bar < BRAVA_PROGRESSION.length; bar++) {
      const root = BRAVA_PROGRESSION[bar] as number;
      const stab = of(bar, 'organ').filter((event) => event.beat === 0.5);
      expect(stab.map((event) => event.note - root - 12)).toEqual(expected[root]);
    }
  });

  it('el bajo salta a la octava y la guitarra usa La menor armónica', () => {
    const bass = of(0, 'bass').map((event) => event.note);
    expect(bass).toContain((BRAVA_PROGRESSION[0] as number) + 12);
    const scale = new Set<number>(HARMONIC_A);
    for (let bar = 0; bar < 16; bar++) {
      for (const event of of(bar, 'guitar', 1)) expect(scale.has(event.note)).toBe(true);
    }
    // Pregunta y respuesta: el compás impar remata antes de la mitad.
    expect(Math.max(...of(1, 'guitar').map((event) => event.beat))).toBeLessThan(2);
  });

  it('el silbato entra cada cuatro compases (cada dos con el jefe) y los timbales redoblan al cerrar la vuelta', () => {
    const whistles = (intensity: 0 | 1) =>
      Array.from({ length: 8 }, (_, bar) => of(bar, 'whistle', intensity).length > 0);
    expect(whistles(0)).toEqual([true, false, false, false, true, false, false, false]);
    expect(whistles(1)).toEqual([true, false, true, false, true, false, true, false]);
    expect(of(3, 'timbal').map((event) => event.beat)).toEqual([3, 3.25, 3.5, 3.75]);
  });

  it('cada barrio suena más rápido que su noche normal, en la misma tonalidad', () => {
    BARRIOS.forEach((barrio, i) => {
      const brava = BRAVA_MUSIC[i];
      expect(brava?.genre).toBe('brava');
      expect(brava?.transpose).toBe(barrio.music.transpose);
      expect((brava?.bpm ?? 0) - barrio.music.bpm).toBeGreaterThanOrEqual(12);
    });
  });
});

describe('Ambiente de fiesta', () => {
  it('cada barrio brava conserva su hora y su horizonte, y cambia el neón y los afiches', () => {
    expect(BRAVA_MOODS).toHaveLength(MOODS.length);
    BRAVA_MOODS.forEach((brava, i) => {
      const base = MOODS[i];
      expect(brava.time).toBe(base?.time);
      expect(brava.skyline).toBe(base?.skyline);
      expect(brava.neonText).not.toBe(base?.neonText);
      expect(brava.posters).toHaveLength(4);
      expect(BRAVA_TAGLINES[i]?.length).toBeGreaterThan(10);
    });
    expect(new Set(BRAVA_MOODS.map((mood) => mood.neonText)).size).toBe(BRAVA_MOODS.length);
  });

  it('los afiches se leen: las letras contrastan al menos 3 a 1 con el fondo', () => {
    for (const mood of BRAVA_MOODS) {
      for (const poster of mood.posters) expect(contrast(poster.ink ?? '#120C08', poster.bg)).toBeGreaterThanOrEqual(3);
    }
  });

  it('los reflectores no le ganan a la lámpara y el confeti entra en su reserva', () => {
    const lamp = Math.min(...BRAVA_MOODS.map((mood) => mood.lamp.intensity));
    for (const spot of PARTY.spots) expect(spot.intensity).toBeLessThanOrEqual(lamp * 1.3);
    expect(Math.max(PARTY.confetti.sapo, PARTY.confetti.tableWon)).toBeLessThanOrEqual(180);
    expect(PARTY.fireworkEvery[0]).toBeLessThan(PARTY.fireworkEvery[1]);
  });

  it('Doña Chela tiene saludos de fiesta y guarda el último para antes del jefe', () => {
    expect(KEEPER.bravaEnter.length).toBeGreaterThanOrEqual(3);
    expect(KEEPER.bravaEnter.at(-1)).toContain('jefe');
  });
});
