import type { RunSnapshot } from './snapshots';

export const MEDAL_IDS = [
  'sharpshooter',
  'toadKing',
  'chain',
  'comeback',
  'cleanTable',
  'fullBag',
  'shopper',
  'cerrojoBroken',
] as const;
export type MedalId = (typeof MEDAL_IDS)[number];

/** Umbrales de las medallas. Los valores viven en `src/config/medals.ts`. */
export interface MedalRules {
  /** Fracción mínima de lanzamientos que puntuaron, con un mínimo de lanzamientos. */
  readonly sharpshooter: { readonly accuracy: number; readonly minThrows: number };
  readonly toadKing: { readonly sapos: number };
  readonly chain: { readonly multiplier: number };
  readonly cleanTable: { readonly minThrows: number };
  readonly fullBag: { readonly coins: number };
  readonly shopper: { readonly purchases: number };
}

/**
 * Medallas de una partida terminada (o en curso). Son reconocimientos, no cambian el juego: se calculan
 * a partir del snapshot y del historial por mesa.
 */
export const awardMedals = (run: RunSnapshot, rules: MedalRules): MedalId[] => {
  const { stats, history } = run;
  const medals: MedalId[] = [];
  const scoringThrows = history.reduce((sum, table) => sum + Math.min(table.captures, table.throws), 0);
  if (stats.throws >= rules.sharpshooter.minThrows && scoringThrows / stats.throws >= rules.sharpshooter.accuracy) {
    medals.push('sharpshooter');
  }
  if (stats.sapos >= rules.toadKing.sapos) medals.push('toadKing');
  if (stats.bestMultiplier >= rules.chain.multiplier) medals.push('chain');
  if (history.some((table) => table.cleared && table.throws === table.throwsAllowed)) medals.push('comeback');
  if (history.some((table) => table.cleared && table.coinsLost === 0 && table.throws >= rules.cleanTable.minThrows)) {
    medals.push('cleanTable');
  }
  if (run.phase === 'won' && run.bag.total >= rules.fullBag.coins) medals.push('fullBag');
  if (stats.purchases >= rules.shopper.purchases) medals.push('shopper');
  if (history.some((table) => table.cleared && table.bossId === 'donCerrojo')) medals.push('cerrojoBroken');
  return medals;
};

/** Rango de la noche según el puntaje total: el último umbral alcanzado. */
export const rankFor = <R extends { readonly minScore: number }>(totalScore: number, ranks: readonly R[]): R => {
  let rank = ranks[0];
  for (const candidate of ranks) if (totalScore >= candidate.minScore) rank = candidate;
  if (!rank) throw new RangeError('rankFor necesita al menos un rango');
  return rank;
};
