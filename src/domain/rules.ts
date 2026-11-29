import type { GameRules } from './config';
import type { Target } from './types';

export interface CaptureScore {
  readonly points: number;
  readonly multiplierAfter: number;
}

/**
 * Puntaje de una captura. Un objetivo suma su valor × multiplicador. El sapo suma sus puntos con el
 * multiplicador actual y después lo multiplica por `toadFactor`: el primer "¡SAPO!" vale 500 y encadenarlos
 * es lo que paga. `value` es el valor que paga el objetivo en esta mesa (un jefe lo puede rebajar).
 */
export const scoreCapture = (target: Target, value: number, multiplier: number, toadFactor: number): CaptureScore => {
  if (target.kind === 'toad') return { points: value * multiplier, multiplierAfter: multiplier * toadFactor };
  return { points: value * multiplier, multiplierAfter: multiplier };
};

/** Propina por acertar: +1 moneda por cada `tipEveryCoins` en la bolsa, sin pasar el tope por mesa. */
export const tipFor = (coinsInBag: number, tipGivenThisTable: number, rules: GameRules): number => {
  const earned = Math.floor(Math.max(0, coinsInBag) / rules.tipEveryCoins);
  const remaining = Math.max(0, rules.tipCapPerTable - tipGivenThisTable);
  return Math.min(earned, remaining);
};

export const isTableWon = (score: number, target: number): boolean => score >= target;

export type TableLossReason = 'emptyBag' | 'outOfThrows';

/**
 * Por qué se pierde la mesa, si se pierde: la bolsa quedó vacía o se acabaron los lanzamientos de la mesa, sin
 * monedas en vuelo y sin llegar al objetivo. `null` si todavía se puede jugar o si ya se ganó.
 */
export const tableLossReason = (
  score: number,
  target: number,
  coinsInBag: number,
  throwsLeft: number,
  throwInFlight: boolean,
): TableLossReason | null => {
  if (isTableWon(score, target) || throwInFlight) return null;
  if (coinsInBag === 0) return 'emptyBag';
  if (throwsLeft <= 0) return 'outOfThrows';
  return null;
};

/** Desglose de la cuenta de una mesa ganada, en monedas de cobre. */
export interface Payout {
  readonly reward: number;
  readonly interest: number;
  readonly charmBonus: number;
  readonly total: number;
}

/** La cuenta: pago de la mesa + interés por el cobre guardado (con tope) + bonos de cábalas. */
export const computePayout = (reward: number, copper: number, charmBonus: number, rules: GameRules): Payout => {
  const interest = Math.min(rules.interestCap, Math.floor(Math.max(0, copper) / rules.interestEvery));
  return { reward, interest, charmBonus, total: reward + interest + charmBonus };
};

/** Precio de volver a sacar ofertas: sube con cada uso dentro de la misma visita. */
export const rerollCost = (rerollsThisVisit: number, rules: GameRules): number =>
  rules.rerollBaseCost + rerollsThisVisit * rules.rerollCostStep;
