import type { BoardLayout, TableDefinition } from '../domain/config';

/**
 * Mesa base de 5 × 5. La fila 0 es la del fondo (más lejos del jugador) y la 4 la más cercana.
 * Los agujeros valen más cuanto más lejos están. El sapo está al fondo y el puente justo delante, como en las
 * mesas de cantina: así el puente se ve desde el lanzador. Las celdas sin objetivo quedan libres para las piezas.
 */
export const BOARD_LAYOUT: BoardLayout = {
  rows: 5,
  cols: 5,
  targets: [
    { cell: { row: 0, col: 1 }, kind: 'hole', value: 300 },
    { cell: { row: 0, col: 3 }, kind: 'hole', value: 250 },
    { cell: { row: 1, col: 0 }, kind: 'hole', value: 200 },
    { cell: { row: 1, col: 2 }, kind: 'toad', value: 500 },
    { cell: { row: 1, col: 4 }, kind: 'hole', value: 150 },
    { cell: { row: 2, col: 0 }, kind: 'hole', value: 120 },
    { cell: { row: 2, col: 2 }, kind: 'bridge', value: 400 },
    { cell: { row: 2, col: 4 }, kind: 'hole', value: 100 },
    { cell: { row: 3, col: 2 }, kind: 'butterfly', value: 300 },
    { cell: { row: 4, col: 1 }, kind: 'hole', value: 80 },
    { cell: { row: 4, col: 3 }, kind: 'hole', value: 50 },
  ],
};

/**
 * Cómo suena la cumbia de un barrio. Cada barrio sube el tempo y la tonalidad para que la noche se sienta más
 * intensa; en La Victoria los timbales tocan siempre, no solo con el jefe.
 */
export interface MusicStyle {
  readonly bpm: number;
  /** Semitonos sobre La menor. */
  readonly transpose: number;
  readonly timbales: boolean;
  /** Chicha de cantina (la noche normal) o cumbia de fiesta (la Noche brava). Por defecto, chicha. */
  readonly genre?: 'chicha' | 'brava';
}

/** Un barrio de la noche: nombre, ambiente del ventanal, ritmo de la barra de pulso y música. */
export interface BarrioContent {
  readonly number: number;
  readonly name: string;
  readonly tagline: string;
  /** Índice del ambiente en `MOODS` (color script del volumen 2). */
  readonly mood: number;
  /** Oscilaciones por segundo de la barra de pulso: cada barrio es más rápido. */
  readonly pulseFrequency: number;
  readonly music: MusicStyle;
}

export const BARRIOS: readonly BarrioContent[] = [
  {
    number: 1,
    name: 'Rímac',
    tagline: 'Cae el sol detrás del cerro. Primera ronda.',
    mood: 0,
    pulseFrequency: 0.9,
    music: { bpm: 92, transpose: 0, timbales: false },
  },
  {
    number: 2,
    name: 'Barrios Altos',
    tagline: 'Balcones, peña criolla y apuestas serias.',
    mood: 1,
    pulseFrequency: 1.05,
    music: { bpm: 98, transpose: 5, timbales: false },
  },
  {
    number: 3,
    name: 'La Victoria',
    tagline: 'Garúa, neón y la cantina de Don Cerrojo.',
    mood: 2,
    pulseFrequency: 1.2,
    music: { bpm: 106, transpose: 7, timbales: true },
  },
];

/**
 * La noche completa: tres barrios con mesa chica, mesa grande y jefe, como las "antes" de Balatro.
 * Objetivo y pago se ajustan mesa por mesa con la simulación de `npm run balance` (ver docs/BALANCE.md).
 */
export const TABLES: readonly TableDefinition[] = [
  { barrio: 1, kind: 'small', throws: 8, target: 300, reward: 3, bossId: null },
  { barrio: 1, kind: 'big', throws: 7, target: 500, reward: 4, bossId: null },
  { barrio: 1, kind: 'boss', throws: 7, target: 800, reward: 5, bossId: 'cobradora' },
  { barrio: 2, kind: 'small', throws: 7, target: 1200, reward: 3, bossId: null },
  { barrio: 2, kind: 'big', throws: 7, target: 1800, reward: 4, bossId: null },
  { barrio: 2, kind: 'boss', throws: 7, target: 2700, reward: 5, bossId: 'tiaRebaja' },
  { barrio: 3, kind: 'small', throws: 7, target: 4000, reward: 4, bossId: null },
  { barrio: 3, kind: 'big', throws: 6, target: 6000, reward: 5, bossId: null },
  { barrio: 3, kind: 'boss', throws: 6, target: 9000, reward: 6, bossId: 'donCerrojo' },
];

export const TABLE_KIND_LABEL: Readonly<Record<TableDefinition['kind'], string>> = {
  small: 'Mesa chica',
  big: 'Mesa grande',
  boss: 'Mesa del jefe',
};
