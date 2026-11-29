import type { CharmParams } from './config';
import type { CharmId } from './types';

/** Datos que una cábala puede leer cuando se dispara su gancho. */
export interface CharmContext {
  /** Veces que esta cábala ya actuó en la mesa actual. */
  readonly usesThisTable: number;
  readonly multiplier: number;
  /** Partes de moneda que puntuaron en esta mesa, contando la actual. */
  readonly capturesThisTable: number;
  /** Tiros que quedan en la mesa actual. */
  readonly throwsLeft: number;
}

/** Lo que una cábala pide cambiar. El agregado `Run` lo aplica y emite los eventos. */
export interface CharmEffect {
  readonly multiplierBonus?: number;
  readonly returnCoin?: boolean;
  /** Monedas extra en la cuenta de la mesa. */
  readonly payoutBonus?: number;
  /** Factor con el que el "¡SAPO!" multiplica el multiplicador. Gana el mayor. */
  readonly toadFactor?: number;
  /** Monedas menos en cada precio de La Cantina, con un precio mínimo. */
  readonly priceDiscount?: { readonly amount: number; readonly minPrice: number };
}

/**
 * Ganchos de una cábala. Todos son opcionales para poder sumar cábalas nuevas sin tocar el agregado.
 * Devolver `null` significa "no actúo esta vez".
 */
export interface CharmBehavior<P> {
  onTableStart?(context: CharmContext, params: P): CharmEffect | null;
  onCoinCaptured?(context: CharmContext, params: P): CharmEffect | null;
  /** La moneda tocó el sapo sin entrar en la boca. */
  onToadTouched?(context: CharmContext, params: P): CharmEffect | null;
  /** Ninguna parte de la moneda puntuó: la moneda se pierde salvo que una cábala la devuelva. */
  onCoinLost?(context: CharmContext, params: P): CharmEffect | null;
  /** Una moneda entró en la boca del sapo, antes de multiplicar el multiplicador. */
  onSapo?(context: CharmContext, params: P): CharmEffect | null;
  /** Se arma la cuenta de una mesa ganada. */
  onPayout?(context: CharmContext, params: P): CharmEffect | null;
  /** Se ponen precios en La Cantina. Es pasivo: no cuenta como uso ni emite evento. */
  onShopPrice?(context: CharmContext, params: P): CharmEffect | null;
}

export type CharmHook = keyof CharmBehavior<unknown>;

/** Ojo de Sapo: rozar el sapo sin entrar suma al multiplicador. */
const toadEye: CharmBehavior<CharmParams['toadEye']> = {
  onToadTouched: (_context, params) => ({ multiplierBonus: params.multiplierBonus }),
};

/** Estampita: la primera moneda perdida de cada mesa vuelve a la bolsa. */
const holyCard: CharmBehavior<CharmParams['holyCard']> = {
  onCoinLost: (context, params) => (context.usesThisTable < params.returnsPerTable ? { returnCoin: true } : null),
};

/** Herradura: cada mesa empieza con el multiplicador más alto. */
const horseshoe: CharmBehavior<CharmParams['horseshoe']> = {
  onTableStart: (_context, params) => ({ multiplierBonus: params.multiplierBonus }),
};

/** Ekeko: la cuenta de cada mesa paga monedas extra. */
const ekeko: CharmBehavior<CharmParams['ekeko']> = {
  onPayout: (_context, params) => ({ payoutBonus: params.payoutBonus }),
};

/** Cuy de la Suerte: cada N aciertos en la misma mesa sube el multiplicador. */
const luckyCuy: CharmBehavior<CharmParams['luckyCuy']> = {
  onCoinCaptured: (context, params) =>
    context.capturesThisTable > 0 && context.capturesThisTable % params.every === 0
      ? { multiplierBonus: params.multiplierBonus }
      : null,
};

/** Torito de Pucará: el "¡SAPO!" multiplica más. */
const pucaraBull: CharmBehavior<CharmParams['pucaraBull']> = {
  onSapo: (_context, params) => ({ toadFactor: params.toadFactor }),
};

/** Monedero de la Cobradora: lo que no gastaste en tiros te lo pagan en la cuenta. */
const cobradoraPurse: CharmBehavior<CharmParams['cobradoraPurse']> = {
  onPayout: (context, params) => {
    const bonus = Math.min(params.cap, context.throwsLeft * params.perThrowLeft);
    return bonus > 0 ? { payoutBonus: bonus } : null;
  },
};

/** Tijera de la Tía Rebaja: todo en La Cantina cuesta menos. */
const tiaScissors: CharmBehavior<CharmParams['tiaScissors']> = {
  onShopPrice: (_context, params) => ({ priceDiscount: { amount: params.discount, minPrice: params.minPrice } }),
};

/** Llave de Don Cerrojo: cada "¡SAPO!" suma al multiplicador antes de multiplicarlo. */
const cerrojoKey: CharmBehavior<CharmParams['cerrojoKey']> = {
  onSapo: (_context, params) => ({ multiplierBonus: params.multiplierBonus }),
};

export const CHARM_BEHAVIORS: { readonly [K in CharmId]: CharmBehavior<CharmParams[K]> } = {
  toadEye,
  holyCard,
  horseshoe,
  ekeko,
  luckyCuy,
  pucaraBull,
  cobradoraPurse,
  tiaScissors,
  cerrojoKey,
};
