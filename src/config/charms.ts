import type { CharmParams } from '../domain/config';
import type { CharmId } from '../domain/types';

/** Cuándo actúa una cábala, para la etiqueta de la carta. */
export type CharmTrigger = 'tableStart' | 'capture' | 'toadTouch' | 'lost' | 'sapo' | 'payout' | 'shop';

export interface CharmContent<K extends CharmId> {
  readonly id: K;
  readonly name: string;
  readonly description: string;
  readonly trigger: CharmTrigger;
  readonly price: number;
  readonly params: CharmParams[K];
}

export const CHARMS: { readonly [K in CharmId]: CharmContent<K> } = {
  toadEye: {
    id: 'toadEye',
    name: 'Ojo de Sapo',
    description: 'Si la moneda roza el sapo sin entrar, {+1} al multiplicador.',
    trigger: 'toadTouch',
    price: 4,
    params: { multiplierBonus: 1 },
  },
  holyCard: {
    id: 'holyCard',
    name: 'Estampita',
    description: 'La {primera moneda} que pierdes en cada mesa vuelve a tu bolsa.',
    trigger: 'lost',
    price: 3,
    params: { returnsPerTable: 1 },
  },
  horseshoe: {
    id: 'horseshoe',
    name: 'Herradura',
    description: 'Empiezas cada mesa con {+1} al multiplicador.',
    trigger: 'tableStart',
    price: 6,
    params: { multiplierBonus: 1 },
  },
  ekeko: {
    id: 'ekeko',
    name: 'Ekeko',
    description: '{+3 monedas} en cada cuenta.',
    trigger: 'payout',
    price: 5,
    params: { payoutBonus: 3 },
  },
  luckyCuy: {
    id: 'luckyCuy',
    name: 'Cuy de la Suerte',
    description: 'Cada {3 aciertos} en una mesa, {+1} al multiplicador.',
    trigger: 'capture',
    price: 6,
    params: { every: 3, multiplierBonus: 1 },
  },
  pucaraBull: {
    id: 'pucaraBull',
    name: 'Torito de Pucará',
    description: 'El "¡SAPO!" multiplica {×3} en vez de ×2.',
    trigger: 'sapo',
    price: 7,
    params: { toadFactor: 3 },
  },
  // Desbloqueables: cada jefe vencido deja en La Cantina algo que le da la vuelta a su propia regla.
  cobradoraPurse: {
    id: 'cobradoraPurse',
    name: 'Monedero de la Cobradora',
    description: 'Cada {tiro que te sobra} al ganar la mesa paga {1 moneda} en la cuenta (hasta 3).',
    trigger: 'payout',
    price: 5,
    params: { perThrowLeft: 1, cap: 3 },
  },
  tiaScissors: {
    id: 'tiaScissors',
    name: 'Tijera de la Tía Rebaja',
    description: 'Todo en La Cantina cuesta {1 menos} (nunca menos de 1).',
    trigger: 'shop',
    price: 4,
    params: { discount: 1, minPrice: 1 },
  },
  cerrojoKey: {
    id: 'cerrojoKey',
    name: 'Llave de Don Cerrojo',
    description: 'Cada "¡SAPO!" suma {+1} al multiplicador antes de multiplicarlo.',
    trigger: 'sapo',
    price: 7,
    params: { multiplierBonus: 1 },
  },
};

/** Cábalas que salen en La Cantina desde la primera partida. Las demás se desbloquean. */
export const BASE_SHOP_CHARMS: readonly CharmId[] = [
  'toadEye',
  'holyCard',
  'horseshoe',
  'ekeko',
  'luckyCuy',
  'pucaraBull',
];
