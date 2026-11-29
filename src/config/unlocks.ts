import { validateUnlocks, type UnlockDefinition } from '../domain/unlocks';
import type { UnlockId } from '../domain/types';

/**
 * Qué se desbloquea y cómo. Cada fase de la noche deja algo: vencer al jefe de un barrio pone su cábala en La
 * Cantina y ganar la noche abre la Noche brava. Los objetos de Tu mesa (sapo, mesa y mira) siguen tres caminos: la
 * constancia (noches jugadas), la maestría ("¡SAPO!" sumados) y la hazaña (ganar la noche, ganar una Noche brava).
 * Ninguno cambia el balance: solo cómo se ve la mesa.
 */
export const UNLOCKS: readonly UnlockDefinition[] = validateUnlocks([
  {
    id: 'cobradoraPurse',
    condition: { kind: 'bossBeaten', bossId: 'cobradora' },
    reward: { kind: 'charm', charmId: 'cobradoraPurse' },
  },
  {
    id: 'tiaScissors',
    condition: { kind: 'bossBeaten', bossId: 'tiaRebaja' },
    reward: { kind: 'charm', charmId: 'tiaScissors' },
  },
  {
    id: 'cerrojoKey',
    condition: { kind: 'bossBeaten', bossId: 'donCerrojo' },
    reward: { kind: 'charm', charmId: 'cerrojoKey' },
  },
  { id: 'nocheBrava', condition: { kind: 'nightWon' }, reward: { kind: 'stakes', stakes: 'brava' } },
  {
    id: 'patinaToad',
    condition: { kind: 'nightsPlayed', count: 3 },
    reward: { kind: 'cosmetic', cosmetic: { slot: 'toad', item: 'patina' } },
  },
  {
    id: 'neonAim',
    condition: { kind: 'nightsPlayed', count: 5 },
    reward: { kind: 'cosmetic', cosmetic: { slot: 'aim', item: 'neon' } },
  },
  {
    id: 'walnutTable',
    condition: { kind: 'sapos', count: 10 },
    reward: { kind: 'cosmetic', cosmetic: { slot: 'table', item: 'walnut' } },
  },
  {
    id: 'chichaTable',
    condition: { kind: 'nightWon' },
    reward: { kind: 'cosmetic', cosmetic: { slot: 'table', item: 'chicha' } },
  },
  {
    id: 'goldenToad',
    condition: { kind: 'sapos', count: 25 },
    reward: { kind: 'cosmetic', cosmetic: { slot: 'toad', item: 'gold' } },
  },
  {
    id: 'goldAim',
    condition: { kind: 'bravaWon' },
    reward: { kind: 'cosmetic', cosmetic: { slot: 'aim', item: 'gold' } },
  },
]);

/** La Noche brava duplica los objetivos. Medido con `npm run balance:runs`: el experto con todo desbloqueado gana la mitad de las noches (docs/BALANCE.md). */
export const BRAVA_TARGET_FACTOR = 2.0;

export interface UnlockContent {
  readonly name: string;
  /** Qué hay que hacer, en una línea. */
  readonly how: string;
  /** Qué da, con resaltados entre llaves. */
  readonly reward: string;
  /** Por qué existe (el respaldo de diseño; va al manual y a docs/RESPALDO.md). */
  readonly why: string;
  /** Unidad del progreso para la barra ("¡SAPO!"); vacío si es de una sola vez. */
  readonly unit: string;
}

export const UNLOCK_CONTENT: { readonly [K in UnlockId]: UnlockContent } = {
  cobradoraPurse: {
    name: 'Monedero de la Cobradora',
    how: 'Vence a La Cobradora (mesa 3, Rímac).',
    reward: 'Cábala nueva en La Cantina: cada {tiro que te sobra} paga {1 moneda} en la cuenta.',
    why: 'La Cobradora castiga desperdiciar tiros; su monedero premia lo contrario. Enseña a ganar con tiros de sobra.',
    unit: '',
  },
  tiaScissors: {
    name: 'Tijera de la Tía Rebaja',
    how: 'Vence a la Tía Rebaja (mesa 6, Barrios Altos).',
    reward: 'Cábala nueva en La Cantina: todo cuesta {1 menos}.',
    why: 'La Tía rebaja lo que pagan los agujeros; su tijera rebaja los precios. Hace que comprar dos cosas por visita sea posible.',
    unit: '',
  },
  cerrojoKey: {
    name: 'Llave de Don Cerrojo',
    how: 'Vence a Don Cerrojo (mesa 9, La Victoria).',
    reward: 'Cábala nueva en La Cantina: cada "¡SAPO!" suma {+1} al multiplicador antes de multiplicarlo.',
    why: 'Don Cerrojo le cierra la boca al sapo; su llave la abre más. Premia la jugada estrella del juego.',
    unit: '',
  },
  nocheBrava: {
    name: 'Noche brava',
    how: 'Gana una noche completa.',
    reward: 'Modo nuevo: la misma noche con {todos los objetivos al doble}.',
    why: 'Después de ganar, el reto tiene que crecer. Como las apuestas de Balatro, sube la dificultad sin reglas nuevas.',
    unit: '',
  },
  patinaToad: {
    name: 'Sapo de pátina',
    how: 'Juega 3 noches, ganes o pierdas.',
    reward: 'El sapo con {pátina verde}, como el bronce viejo de las cantinas. Se elige en Tu mesa.',
    why: 'Premia volver a jugar desde el principio. Llega pronto y muestra que el juego guarda lo que haces, aunque pierdas.',
    unit: 'noches',
  },
  neonAim: {
    name: 'Mira neón',
    how: 'Juega 5 noches.',
    reward: 'La línea de tiro y la retícula en {turquesa y magenta}, como el letrero de la chichería.',
    why: 'Segundo premio de constancia. La mira es lo que más se mira en una partida: cambiarla se nota en cada tiro sin tocar la dificultad.',
    unit: 'noches',
  },
  walnutTable: {
    name: 'Mesa de nogal',
    how: 'Mete 10 "¡SAPO!" sumando todas tus partidas.',
    reward: 'La mesa en {madera de nogal}, más oscura y elegante.',
    why: 'Primer premio de maestría, a medio camino del sapo de oro: marca que ya le agarraste la mano a la boca del sapo.',
    unit: '"¡SAPO!"',
  },
  chichaTable: {
    name: 'Mesa chicha',
    how: 'Gana una noche completa.',
    reward: 'La mesa {pintada con franjas chicha}: magenta, amarillo y turquesa.',
    why: 'Ganar la noche es la hazaña del juego. Junto con la Noche brava, deja una marca que se ve en cada partida.',
    unit: '',
  },
  goldenToad: {
    name: 'Sapo de oro',
    how: 'Mete 25 "¡SAPO!" sumando todas tus partidas.',
    reward: 'El sapo de bronce se vuelve {de oro}. Se elige en Tu mesa.',
    why: 'Premio de maestría que solo se ve: no cambia el balance y muestra cuánto jugaste.',
    unit: '"¡SAPO!"',
  },
  goldAim: {
    name: 'Mira de oro',
    how: 'Gana una Noche brava.',
    reward: 'La línea de tiro y la retícula {doradas}.',
    why: 'El premio más difícil del juego: solo lo tiene quien gana con los objetivos al doble.',
    unit: '',
  },
};
