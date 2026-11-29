import type { Mood } from './scene';
import { MOODS } from './scene';
import type { MusicStyle } from './tables';

/**
 * La Noche brava como fiesta. Las reglas son las de siempre con los objetivos al doble (`withStakes`); lo que
 * cambia es la noche: la cantina se llena, la cumbia se pone brava, se prenden los reflectores de colores, cuelga el
 * papel picado, los foquitos de feria corren por el borde de la mesa y por el ventanal revientan cohetes. Mismas
 * piezas, mismas cábalas y mismos jefes, con otra ropa.
 *
 * Todo lo de este archivo es contenido: se puede cambiar sin tocar el render ni el audio.
 */

/** Violeta de la fiesta: el cuarto acento, solo para la Noche brava. */
export const BRAVA_VIOLET = '#B36BFF';

const base = (index: number): Mood => {
  const mood = MOODS[index];
  if (!mood) throw new Error(`Falta el ambiente ${index}`);
  return mood;
};

/**
 * Cada barrio en versión fiesta. Se conserva la hora y el horizonte (el jugador reconoce dónde está) y se cambia el
 * resto: cielo más saturado, neón propio, afiches de neón sobre fondo oscuro, pared teñida y una lámpara rosada.
 */
export const BRAVA_MOODS: readonly Mood[] = [
  {
    ...base(0),
    name: 'Rímac',
    skyTop: '#3A1250',
    skyBottom: '#FF4F7A',
    celestial: { kind: 'sun', color: '#FFC2DA', x: 0.88, y: 0.6, radius: 16 },
    stars: 6,
    windows: ['#FF2E88', '#FFE14D', '#19D3C5'],
    litWindows: 0.42,
    neon: '#FF2E88',
    neonText: 'NOCHE BRAVA',
    rim: '#FF6FD0',
    wall: '#E7B8FF',
    lamp: { color: '#FFC6E6', intensity: 5.8 },
    ambient: { sky: '#6A2A8A', ground: '#2A0E22', intensity: 1.05 },
    fog: '#1A0A1E',
    posters: [
      { lines: ['NOCHE', 'BRAVA'], bg: '#1A0A24', stripe: '#FF2E88', ink: '#FF2E88' },
      { lines: ['¡TODO', 'AL', 'DOBLE!'], bg: '#FFE14D', stripe: '#FF2E88' },
      { lines: ['CHICHA', 'EN VIVO'], bg: '#1A0A24', stripe: '#19D3C5', ink: '#19D3C5' },
      { lines: ['SAPO', 'DE ORO'], bg: '#FF2E88', stripe: '#FFE14D' },
    ],
    accent: '#FF2E88',
  },
  {
    ...base(1),
    name: 'Barrios Altos',
    skyTop: '#120A3A',
    skyBottom: '#6A2A9A',
    celestial: { kind: 'moon', color: '#FFE6F6', x: 0.604, y: 0.5, radius: 11 },
    stars: 30,
    windows: ['#B36BFF', '#FFE14D', '#FF2E88'],
    litWindows: 0.7,
    neon: '#19D3C5',
    neonText: 'JARANA BRAVA',
    rim: '#9A7BFF',
    wall: '#C6B4FF',
    lamp: { color: '#E8C8FF', intensity: 5.7 },
    ambient: { sky: '#4A2A9A', ground: '#120A20', intensity: 0.95 },
    fog: '#100A22',
    posters: [
      { lines: ['JARANA', 'BRAVA'], bg: '#120A22', stripe: '#19D3C5', ink: '#19D3C5' },
      { lines: ['VALS', 'Y CUMBIA'], bg: BRAVA_VIOLET, stripe: '#FFE14D' },
      { lines: ['¡QUE', 'NO', 'PARE!'], bg: '#120A22', stripe: '#FF2E88', ink: '#FFE14D' },
      { lines: ['SAPO', 'DE ORO'], bg: '#FF2E88', stripe: '#19D3C5' },
    ],
    accent: BRAVA_VIOLET,
  },
  {
    ...base(2),
    name: 'La Victoria',
    skyTop: '#0A0414',
    skyBottom: '#7A0F4A',
    windows: ['#FF2E88', '#19D3C5', '#FFE14D'],
    litWindows: 0.6,
    neon: '#FFE14D',
    neonText: 'FIESTA BRAVA',
    rim: '#19D3C5',
    wall: '#FFB3DA',
    lamp: { color: '#FFB6D6', intensity: 5.4 },
    ambient: { sky: '#7A1A6A', ground: '#1A0612', intensity: 0.92 },
    fog: '#150410',
    garua: 0.45,
    posters: [
      { lines: ['FIESTA', 'BRAVA'], bg: '#150410', stripe: '#FFE14D', ink: '#FFE14D' },
      { lines: ['HASTA', 'EL SOL'], bg: '#19D3C5', stripe: '#FF2E88' },
      { lines: ['¡HOY', 'SE', 'BAILA!'], bg: '#150410', stripe: '#FF2E88', ink: '#FF2E88' },
      { lines: ['DON', 'CERROJO'], bg: BRAVA_VIOLET, stripe: '#FFE14D' },
    ],
    accent: '#19D3C5',
  },
];

/**
 * La cumbia brava de cada barrio: unos 16 golpes por minuto más rápida que la noche normal, con bombo en cada tiempo,
 * cencerro, congas, órgano y silbato (ver `bravaBar`). Misma tonalidad que el barrio para que se reconozca.
 */
export const BRAVA_MUSIC: readonly MusicStyle[] = [
  { bpm: 108, transpose: 0, timbales: true, genre: 'brava' },
  { bpm: 114, transpose: 5, timbales: true, genre: 'brava' },
  { bpm: 120, transpose: 7, timbales: true, genre: 'brava' },
];

/** Lo que dice la tarjeta de cada barrio en la Noche brava. */
export const BRAVA_TAGLINES: readonly string[] = [
  'La fiesta recién empieza. Todo vale el doble.',
  'La jarana no para y las apuestas suben.',
  'Hasta que salga el sol. Don Cerrojo cierra la puerta.',
];

export interface PartyTuning {
  /** Reflectores de colores que barren la mesa. Intensidad comparable a la lámpara (5 a 6.5). */
  readonly spots: readonly { readonly color: string; readonly intensity: number }[];
  /** Segundos que tarda un reflector en dar la vuelta a la mesa. */
  readonly sweepSeconds: number;
  /** Foquitos de feria sobre el borde de la mesa, en orden de color. */
  readonly bulbColors: readonly string[];
  /** Separación entre foquitos, en metros. */
  readonly bulbSpacing: number;
  /** Vueltas por segundo de la luz que corre por los foquitos. */
  readonly chaseSpeed: number;
  /** Cada cuánto revienta un cohete en el ventanal (mínimo y máximo, en segundos). */
  readonly fireworkEvery: readonly [number, number];
  /** Papel picado: colores de las banderitas. */
  readonly flagColors: readonly string[];
  /** Confeti de los festejos. */
  readonly confettiColors: readonly string[];
  /** Papelitos del confeti de un "¡SAPO!" y de una mesa ganada. */
  readonly confetti: { readonly sapo: number; readonly tableWon: number };
}

export const PARTY: PartyTuning = {
  spots: [
    { color: '#FF2E88', intensity: 7 },
    { color: '#19D3C5', intensity: 6 },
  ],
  sweepSeconds: 8,
  bulbColors: ['#FF2E88', '#FFE14D', '#19D3C5', '#FF8A1F'],
  bulbSpacing: 0.042,
  chaseSpeed: 0.55,
  fireworkEvery: [1.4, 3.2],
  flagColors: ['#FF2E88', '#FFE14D', '#19D3C5', '#FF8A1F', BRAVA_VIOLET, '#2E7A4C'],
  confettiColors: ['#FF2E88', '#FFE14D', '#19D3C5', '#FF8A1F', BRAVA_VIOLET, '#F4EEE3'],
  confetti: { sapo: 90, tableWon: 120 },
};
