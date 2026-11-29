import type { Cosmetic, CosmeticSlot } from '../domain/types';

/**
 * Tu mesa: los tres lugares que se personalizan y los objetos que se tienen desde el principio. Los objetos que se
 * desbloquean toman su nombre, condición y razón de UNLOCK_CONTENT (config/unlocks.ts).
 */
export const COSMETIC_SLOT_CONTENT: {
  readonly [S in CosmeticSlot]: { readonly title: string; readonly caption: string };
} = {
  toad: { title: 'El sapo', caption: 'La estrella de la mesa.' },
  table: { title: 'La mesa', caption: 'La madera donde caen las monedas.' },
  aim: { title: 'La mira', caption: 'Retícula, flechas y anillo de pulso.' },
};

export const BASE_COSMETIC_CONTENT: {
  readonly [S in CosmeticSlot]: { readonly name: string; readonly reward: string };
} = {
  toad: { name: 'Sapo de bronce', reward: 'El de siempre, con brillo de cantina.' },
  table: { name: 'Mesa clásica', reward: 'Madera de cedro, como las de toda la vida.' },
  aim: { name: 'Mira crema', reward: 'Crema con el centro amarillo: la que se lee en cualquier mesa.' },
};

/** Colores con los que se dibuja cada objeto en su tarjeta: principal, sombra y acento. */
export interface CosmeticSwatch {
  readonly main: string;
  readonly deep: string;
  readonly accent: string;
}

export const COSMETIC_SWATCH: { readonly [key: string]: CosmeticSwatch } = {
  'toad:bronze': { main: '#C98A45', deep: '#6E4219', accent: '#F0C98A' },
  'toad:patina': { main: '#4E9A7C', deep: '#24573F', accent: '#B8E6CF' },
  'toad:gold': { main: '#F2C230', deep: '#A87A10', accent: '#FFF4C2' },
  'table:classic': { main: '#8A5A35', deep: '#4A2C17', accent: '#6B4226' },
  'table:walnut': { main: '#4A2C1E', deep: '#1F120B', accent: '#3A2318' },
  'table:chicha': { main: '#8A5A35', deep: '#D9246F', accent: '#FFD93B' },
  'aim:cream': { main: '#F4EEE3', deep: '#15110C', accent: '#FFE14D' },
  'aim:neon': { main: '#19D3C5', deep: '#15110C', accent: '#FF2E88' },
  'aim:gold': { main: '#F2C230', deep: '#15110C', accent: '#F4EEE3' },
};

export const swatchOf = (cosmetic: Cosmetic): CosmeticSwatch =>
  COSMETIC_SWATCH[`${cosmetic.slot}:${cosmetic.item}`] ?? { main: '#888888', deep: '#222222', accent: '#ffffff' };
