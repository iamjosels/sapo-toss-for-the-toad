import { describe, expect, it } from 'vitest';
import {
  PENTATONIC_A,
  PROGRESSION,
  beatSeconds,
  chichaBar,
  midiToHz,
} from '../../../src/infrastructure/audio/musicPattern';
import { BARRIOS } from '../../../src/config';
import { mulberry32 } from '../../../src/shared/rng';

const rng = (seed: number) => ({ next: mulberry32(seed) });

describe('Música chicha procedural', () => {
  it('es determinista con la misma semilla', () => {
    expect(chichaBar(3, 0, rng(9))).toEqual(chichaBar(3, 0, rng(9)));
  });

  it('el güiro toca "largo-corto-corto" en cada tiempo', () => {
    const guiro = chichaBar(0, 0, rng(1)).filter((event) => event.instrument === 'guiro');
    expect(guiro).toHaveLength(12);
    expect(guiro.filter((event) => Number.isInteger(event.beat)).every((event) => event.length > 0.25)).toBe(true);
  });

  it('el bajo alterna la raíz del acorde y su quinta', () => {
    for (let bar = 0; bar < PROGRESSION.length; bar++) {
      const root = PROGRESSION[bar] as number;
      const bass = chichaBar(bar, 0, rng(bar)).filter((event) => event.instrument === 'bass');
      expect(bass.map((event) => event.note).sort()).toEqual([root, root, root + 7, root + 7].sort());
    }
  });

  it('la guitarra solo usa la pentatónica menor de La', () => {
    const notes = new Set<number>(PENTATONIC_A);
    for (let bar = 0; bar < 16; bar++) {
      for (const event of chichaBar(bar, 1, rng(bar + 40))) {
        if (event.instrument === 'guitar') expect(notes.has(event.note)).toBe(true);
      }
    }
  });

  it('en la mesa del jefe entran los timbales y la guitarra toca más', () => {
    const calm = chichaBar(2, 0, rng(5));
    const boss = chichaBar(2, 1, rng(5));
    expect(calm.some((event) => event.instrument === 'timbal')).toBe(false);
    expect(boss.some((event) => event.instrument === 'timbal')).toBe(true);
    const guitar = (events: typeof calm) => events.filter((event) => event.instrument === 'guitar').length;
    expect(guitar(boss)).toBeGreaterThan(guitar(calm));
  });

  it('todo cae dentro del compás y en orden', () => {
    const events = chichaBar(5, 1, rng(3));
    expect(events.every((event) => event.beat >= 0 && event.beat < 4)).toBe(true);
    for (let i = 1; i < events.length; i++) expect(events[i]?.beat).toBeGreaterThanOrEqual(events[i - 1]?.beat ?? 0);
  });

  it('conversiones de tempo y altura', () => {
    expect(beatSeconds(96)).toBeCloseTo(0.625);
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(81)).toBe(880);
  });
});

describe('Música por barrio', () => {
  it('cada barrio transporta bajo y guitarra a su tonalidad sin salirse de la escala', () => {
    for (const barrio of BARRIOS) {
      const { transpose } = barrio.music;
      const notes = new Set<number>(PENTATONIC_A.map((note) => note + transpose));
      for (let bar = 0; bar < PROGRESSION.length; bar++) {
        const events = chichaBar(bar, 0, rng(bar + 7), barrio.music);
        const root = (PROGRESSION[bar] as number) + transpose;
        const bass = events.filter((event) => event.instrument === 'bass').map((event) => event.note);
        expect(bass.sort()).toEqual([root, root, root + 7, root + 7].sort());
        for (const event of events) if (event.instrument === 'guitar') expect(notes.has(event.note)).toBe(true);
      }
    }
  });

  it('el tempo sube barrio a barrio y en La Victoria los timbales tocan aunque no haya jefe', () => {
    const tempos = BARRIOS.map((barrio) => barrio.music.bpm);
    expect([...tempos].sort((a, b) => a - b)).toEqual(tempos);
    expect(new Set(tempos).size).toBe(BARRIOS.length);
    const last = BARRIOS[BARRIOS.length - 1]?.music;
    const first = BARRIOS[0]?.music;
    if (!last || !first) throw new Error('faltan barrios');
    expect(chichaBar(0, 0, rng(3), last).some((event) => event.instrument === 'timbal')).toBe(true);
    expect(chichaBar(0, 0, rng(3), first).some((event) => event.instrument === 'timbal')).toBe(false);
  });
});
