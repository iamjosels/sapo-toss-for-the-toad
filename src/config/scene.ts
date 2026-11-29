import type { CoinType } from '../domain/types';
import type { Vec3Like } from './physics';

/** Paleta del volumen 2 (60 / 30 / 10). El amarillo se reserva para monedas, puntaje y "¡SAPO!". */
export const PALETTE = {
  night: '#15110C',
  night2: '#231C14',
  night3: '#3A3026',
  wood: '#6B4226',
  woodDark: '#4A2C17',
  woodLight: '#8A5A35',
  bronze: '#A86C2E',
  bronzeHi: '#E7B566',
  bronzeLight: '#F0C98A',
  bronzeDeep: '#6E4219',
  green: '#2E7A4C',
  patina: '#3E8A6A',
  cream: '#F4EEE3',
  muted: '#A79E8E',
  magenta: '#FF2E88',
  orange: '#FF8A1F',
  yellow: '#FFE14D',
  cyan: '#19D3C5',
  metal: '#5B5447',
  metalLight: '#A39A8A',
  hole: '#0B0806',
} as const;

export interface CoinLook {
  readonly face: string;
  readonly rim: string;
  readonly ink: string;
}

/** Cada ficha tiene color y símbolo propios: ninguna información depende solo del color. */
export const COIN_LOOK: { readonly [K in CoinType]: CoinLook } = {
  copper: { face: '#F2B84B', rim: '#B9831A', ink: '#6E4219' },
  lead: { face: '#A3A9B3', rim: '#5F6570', ink: '#22262C' },
  bouncy: { face: '#FFE14D', rim: '#19D3C5', ink: '#0E3B3F' },
  split: { face: '#FFC24D', rim: '#FF8A1F', ink: '#5A2A08' },
};

/** Un afiche pegado en la pared de la cantina. */
export interface PosterLook {
  readonly lines: readonly string[];
  readonly bg: string;
  readonly stripe: string;
  /** Color de las letras; por defecto, tinta oscura. Los afiches de neón de la Noche brava van claros. */
  readonly ink?: string;
}

/**
 * Ambiente de un barrio (color script). La mesa y las reglas de lectura no cambian; cambia la hora de la noche,
 * lo que se ve por el ventanal, la luz que cae sobre la mesa y la música. Cada barrio es más tarde y más intenso,
 * como la dificultad: el jugador siente que la noche avanza sin leer un número.
 */
export interface Mood {
  readonly name: string;
  /** Hora que anuncia la tarjeta del barrio. */
  readonly time: string;
  readonly skyTop: string;
  readonly skyBottom: string;
  /** Sol bajo, luna o nada (la madrugada tiene el cielo cubierto de garúa). */
  readonly celestial: {
    readonly kind: 'sun' | 'moon' | 'none';
    readonly color: string;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
  };
  readonly stars: number;
  /** Silueta del horizonte: el cerro con su cruz, los balcones de cajón o la calle de letreros. */
  readonly skyline: 'hill' | 'balconies' | 'signs';
  readonly windows: readonly string[];
  /** Fracción de ventanas encendidas: pocas al atardecer, casi todas de noche. */
  readonly litWindows: number;
  readonly neon: string;
  readonly neonText: string;
  readonly rim: string;
  /** Color que multiplica la pared de la cantina. */
  readonly wall: string;
  readonly lamp: { readonly color: string; readonly intensity: number };
  readonly ambient: { readonly sky: string; readonly ground: string; readonly intensity: number };
  /** Color de la niebla y del fondo lejano. */
  readonly fog: string;
  /** Densidad de la garúa sobre el ventanal (0 = nada). */
  readonly garua: number;
  readonly posters: readonly PosterLook[];
  /** Acento de la interfaz en este barrio. */
  readonly accent: string;
}

export const MOODS: readonly Mood[] = [
  {
    // Atardecer en el Rímac: el sol cae detrás del cerro San Cristóbal y la cantina recién se llena.
    name: 'Rímac',
    time: '7:10 p.m.',
    skyTop: '#4A2A55',
    skyBottom: '#F59A3C',
    celestial: { kind: 'sun', color: '#FFD27A', x: 0.88, y: 0.6, radius: 16 },
    stars: 2,
    skyline: 'hill',
    windows: ['#FFB65C', '#FFD27A', '#FF8A1F'],
    litWindows: 0.18,
    neon: '#FF2E88',
    neonText: 'CHICHERÍA',
    rim: '#FFB070',
    wall: '#FFFFFF',
    lamp: { color: '#FFE2BA', intensity: 6.5 },
    ambient: { sky: '#5A3E52', ground: '#2A1A0E', intensity: 1.0 },
    fog: '#1E140D',
    garua: 0,
    posters: [
      { lines: ['GRAN', 'BAILE'], bg: '#FF2E88', stripe: '#FFE14D' },
      { lines: ['¡SÁBADO!'], bg: '#FFE14D', stripe: '#19D3C5' },
      { lines: ['CHICHA', 'EN VIVO'], bg: '#19D3C5', stripe: '#FF2E88' },
      { lines: ['SAPO', 'DE ORO'], bg: '#FF8A1F', stripe: '#FFE14D' },
    ],
    accent: '#FF8A1F',
  },
  {
    // Noche en Barrios Altos: luna sobre los balcones coloniales, peña criolla al frente y luz más fría.
    name: 'Barrios Altos',
    time: '10:40 p.m.',
    skyTop: '#0B1030',
    skyBottom: '#3B2D62',
    celestial: { kind: 'moon', color: '#E9ECFF', x: 0.604, y: 0.5, radius: 11 },
    stars: 22,
    skyline: 'balconies',
    windows: ['#F7C948', '#FFE08A', '#FFB65C'],
    litWindows: 0.55,
    neon: '#19D3C5',
    neonText: 'PEÑA CRIOLLA',
    rim: '#7FA8FF',
    wall: '#C9D2F2',
    lamp: { color: '#FFD9A0', intensity: 6.2 },
    ambient: { sky: '#2C3A7A', ground: '#140F1C', intensity: 0.85 },
    fog: '#0D0F1E',
    garua: 0,
    posters: [
      { lines: ['PEÑA', 'CRIOLLA'], bg: '#19D3C5', stripe: '#FFE14D' },
      { lines: ['VALS', 'Y POLKA'], bg: '#F4EEE3', stripe: '#FF2E88' },
      { lines: ['JARANA'], bg: '#FFE14D', stripe: '#3B2D62' },
      { lines: ['SAPO', 'DE ORO'], bg: '#FF8A1F', stripe: '#19D3C5' },
    ],
    accent: '#19D3C5',
  },
  {
    // Madrugada en La Victoria: cielo cubierto, garúa en el vidrio y letreros de neón de la calle.
    name: 'La Victoria',
    time: '1:15 a.m.',
    skyTop: '#06040A',
    skyBottom: '#4A0C24',
    celestial: { kind: 'none', color: '#000000', x: 0, y: 0, radius: 0 },
    stars: 0,
    skyline: 'signs',
    windows: ['#FF6A4D', '#FF2E88', '#19D3C5'],
    litWindows: 0.4,
    neon: '#FF2E88',
    neonText: 'CUMBIA',
    rim: '#FF4FA0',
    wall: '#F2B9C8',
    lamp: { color: '#FFB99A', intensity: 5.6 },
    ambient: { sky: '#5A1A48', ground: '#12060C', intensity: 0.8 },
    fog: '#12050B',
    garua: 0.75,
    posters: [
      { lines: ['CUMBIA', 'TODA LA', 'NOCHE'], bg: '#FF2E88', stripe: '#19D3C5' },
      { lines: ['AMANE', 'CIDA'], bg: '#19D3C5', stripe: '#FFE14D' },
      { lines: ['¡HOY!'], bg: '#FFE14D', stripe: '#FF2E88' },
      { lines: ['DON', 'CERROJO'], bg: '#15110C', stripe: '#FF2E88' },
    ],
    accent: '#FF2E88',
  },
];

/** Luminancia relativa (0 a 1) de un color hex, para comprobar que la noche se oscurece barrio a barrio. */
export const luminance = (hex: string): number => {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  const channel = (shift: number): number => {
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
};

export type PixelScale = 2 | 3 | 4 | 'off';
export const PIXEL_SCALES: readonly PixelScale[] = [2, 3, 4, 'off'];

export interface SceneTuning {
  readonly camera: {
    readonly fov: number;
    readonly position: Vec3Like;
    readonly target: Vec3Like;
    readonly near: number;
    readonly far: number;
    /** Ancho de mundo que debe entrar siempre en pantalla (la mesa con sus bordes y un margen). */
    readonly minVisibleWidth: number;
  };
  readonly pixel: {
    readonly defaultScale: PixelScale;
    /** Amplitud del dithering sobre la mesa y en el fondo (en niveles de 0 a 1). */
    readonly ditherNear: number;
    readonly ditherFar: number;
    /** Niveles de color por canal en el fondo. */
    readonly farLevels: number;
    /** Desde esta distancia a la cámara se considera fondo. */
    readonly farDistance: number;
  };
  readonly lights: {
    readonly lamp: {
      readonly color: string;
      readonly intensity: number;
      readonly position: Vec3Like;
      readonly angle: number;
    };
    readonly ambient: { readonly sky: string; readonly ground: string; readonly intensity: number };
    readonly rimIntensity: number;
    readonly fillIntensity: number;
  };
  readonly table: {
    readonly thickness: number;
    readonly legHeight: number;
    readonly drawerHeight: number;
    readonly drawers: number;
  };
  readonly coinShadow: { readonly maxOpacity: number; readonly fadeHeight: number };
}

export const SCENE: SceneTuning = {
  camera: {
    fov: 30,
    position: { x: 0, y: 0.74, z: 1.2 },
    target: { x: 0, y: -0.05, z: -0.1 },
    near: 0.05,
    far: 30,
    minVisibleWidth: 0.92,
  },
  pixel: { defaultScale: 3, ditherNear: 0.6 / 255, ditherFar: 3 / 255, farLevels: 22, farDistance: 2.2 },
  lights: {
    lamp: { color: '#FFE2BA', intensity: 6.5, position: { x: 0.05, y: 1.05, z: 0.18 }, angle: 0.62 },
    ambient: { sky: '#3A2E4A', ground: '#1A120B', intensity: 0.9 },
    rimIntensity: 1.6,
    fillIntensity: 0.35,
  },
  table: { thickness: 0.045, legHeight: 0.78, drawerHeight: 0.11, drawers: 5 },
  coinShadow: { maxOpacity: 0.55, fadeHeight: 0.6 },
};
