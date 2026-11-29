import type { GameRules } from '../domain/config';

/**
 * Números de diseño de las reglas. Cambiar un valor aquí cambia el juego sin tocar el dominio.
 * Fuente: tabla de valores del prompt maestro 00 y del GDD.
 */
export const RULES: GameRules = {
  startingBag: { copper: 10 },
  tipEveryCoins: 5,
  tipCapPerTable: 3,
  startingMultiplier: 1,
  toadPoints: 500,
  toadMultiplierFactor: 2,
  offersPerVisit: 4,
  guaranteedOfferKinds: ['coin', 'piece'],
  minCoinsAfterPurchase: 1,
  interestEvery: 5,
  interestCap: 4,
  rerollBaseCost: 1,
  rerollCostStep: 1,
};
