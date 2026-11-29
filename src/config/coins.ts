import type { CoinType, SpecialCoinType } from '../domain/types';

export interface CoinPhysics {
  /** Multiplica la masa base de la ficha (32 g). */
  readonly massFactor: number;
  readonly restitution: number;
  readonly friction: number;
  readonly linearDamping: number;
  readonly angularDamping: number;
  /** Impulso vertical extra en el primer contacto (saltarina), en m/s. */
  readonly firstBounceBoost: number;
  /** Se divide en dos medias fichas en el primer contacto (partida). */
  readonly splitsOnFirstContact: boolean;
}

export interface CoinDefinition {
  readonly id: CoinType;
  readonly name: string;
  readonly symbol: string;
  readonly description: string;
  /** Paquete que vende La Cantina. El cobre no se vende. */
  readonly shop: { readonly price: number; readonly packSize: number } | null;
  readonly physics: CoinPhysics;
}

const BASE_PHYSICS: CoinPhysics = {
  massFactor: 1,
  restitution: 0.32,
  friction: 0.35,
  linearDamping: 0.08,
  angularDamping: 0.25,
  firstBounceBoost: 0,
  splitsOnFirstContact: false,
};

export const COINS: { readonly [K in CoinType]: CoinDefinition } = {
  copper: {
    id: 'copper',
    name: 'Cobre',
    symbol: 'Cu',
    description: 'La moneda de siempre. Sirve para lanzar y para pagar.',
    shop: null,
    physics: BASE_PHYSICS,
  },
  lead: {
    id: 'lead',
    name: 'Plomo',
    symbol: 'Pb',
    description: 'Pesa el {doble} y casi no rebota. Se queda donde cae.',
    shop: { price: 3, packSize: 2 },
    physics: {
      ...BASE_PHYSICS,
      massFactor: 2,
      restitution: 0.05,
      friction: 0.6,
      linearDamping: 0.35,
      angularDamping: 0.6,
    },
  },
  bouncy: {
    id: 'bouncy',
    name: 'Saltarina',
    symbol: 'Sa',
    description: '{Rebota alto} en el primer golpe. Para pasar por encima del sapo.',
    shop: { price: 3, packSize: 2 },
    physics: { ...BASE_PHYSICS, restitution: 0.55, friction: 0.25, firstBounceBoost: 0.35 },
  },
  split: {
    id: 'split',
    name: 'Partida',
    symbol: '½',
    description: 'Al primer golpe se parte en {dos mitades}. Cada mitad puntúa por su cuenta.',
    shop: { price: 2, packSize: 1 },
    physics: { ...BASE_PHYSICS, splitsOnFirstContact: true },
  },
};

export const SPECIAL_COINS: readonly SpecialCoinType[] = ['lead', 'bouncy', 'split'];
