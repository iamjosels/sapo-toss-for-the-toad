import { describe, expect, it } from 'vitest';
import { BARRIOS, TABLES } from '../../../src/config';
import { MOODS, luminance } from '../../../src/config/scene';

/**
 * Respaldo del color script: cada barrio es una fase de dificultad y su ambiente tiene que contarlo. La noche avanza
 * (el cielo se oscurece), la tensión sube (más tempo, barra más rápida) y cada barrio se reconoce sin leer su nombre
 * (horizonte, letrero y afiches propios).
 */
describe('Ambiente por barrio', () => {
  const moods = BARRIOS.map((barrio) => MOODS[barrio.mood]);

  it('cada barrio de la noche tiene su propio ambiente', () => {
    expect(new Set(BARRIOS.map((barrio) => barrio.mood)).size).toBe(BARRIOS.length);
    for (const mood of moods) expect(mood).toBeDefined();
    for (const table of TABLES) expect(BARRIOS[table.barrio - 1]).toBeDefined();
  });

  it('la noche avanza: el cielo y la luz ambiente se oscurecen barrio a barrio', () => {
    const sky = moods.map((mood) => luminance(mood?.skyBottom ?? '#000') + luminance(mood?.skyTop ?? '#000'));
    const ambient = moods.map((mood) => (mood?.ambient.intensity ?? 0) * (mood?.lamp.intensity ?? 0));
    for (let i = 1; i < moods.length; i++) {
      expect(sky[i]).toBeLessThan(sky[i - 1] as number);
      expect(ambient[i]).toBeLessThan(ambient[i - 1] as number);
    }
  });

  it('cada barrio se reconoce por su horizonte, su letrero y sus afiches', () => {
    for (const key of ['skyline', 'neonText', 'time', 'accent'] as const) {
      expect(new Set(moods.map((mood) => mood?.[key])).size).toBe(moods.length);
    }
    const posterSets = moods.map((mood) => mood?.posters.map((poster) => poster.lines.join(' ')).join('|'));
    expect(new Set(posterSets).size).toBe(moods.length);
    for (const mood of moods) expect(mood?.posters.length).toBeGreaterThanOrEqual(4);
  });

  it('el sol y la luna se ven: quedan en el cielo que entra en cámara, sin tapar el letrero ni el farol', () => {
    // Medido en capturas a 1920 × 1080, 1280 × 800 y 1366 × 650 sobre la textura de la calle (384 × 168): la cámara ve
    // el ventanal desde 0.39 de alto, el letrero de neón tapa hasta x 0.34, el farol brilla en x 0.75 y el marco
    // derecho corta en x 0.93 en la pantalla más angosta.
    const top = 0.39;
    const houses = 118 / 168;
    const neonRight = 0.34;
    const lampX = 287 / 384;
    const frameRight = 0.93;
    const bodies = MOODS.filter((mood) => mood.celestial.kind !== 'none');
    expect(bodies.length).toBeGreaterThanOrEqual(2);
    for (const { celestial } of bodies) {
      const ry = celestial.radius / 168;
      const rx = celestial.radius / 384;
      expect(celestial.y - ry).toBeGreaterThanOrEqual(top);
      expect(celestial.y - ry).toBeLessThan(houses);
      expect(celestial.x - rx).toBeGreaterThan(neonRight);
      expect(celestial.x + rx).toBeLessThan(frameRight);
      expect(Math.abs(celestial.x - lampX)).toBeGreaterThan(rx + 0.06);
    }
  });

  it('la garúa solo cae en la madrugada, el último barrio', () => {
    expect(moods.slice(0, -1).every((mood) => mood?.garua === 0)).toBe(true);
    expect(moods[moods.length - 1]?.garua).toBeGreaterThan(0);
  });

  it('la barra de pulso se acelera con cada barrio', () => {
    const frequencies = BARRIOS.map((barrio) => barrio.pulseFrequency);
    for (let i = 1; i < frequencies.length; i++) expect(frequencies[i]).toBeGreaterThan(frequencies[i - 1] as number);
  });
});
