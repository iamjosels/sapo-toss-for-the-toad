import { BARRIOS } from '../../src/config/tables';
import { PHYSICS } from '../../src/config/physics';
import type { RunConfig } from '../../src/domain/config';
import { deriveSeed, type RandomSource } from '../../src/domain/random';
import { Run } from '../../src/domain/Run';
import type { RunSnapshot } from '../../src/domain/snapshots';
import type { Cell, CoinOutcome, PlacedTarget, ShopOffer } from '../../src/domain/types';
import { mulberry32 } from '../../src/shared/rng';
import { hitProbability, type HitCurve, type HitCurveFile, type PulseFeel, type Skill } from './model';

/**
 * Juega partidas completas con el dominio real y una física de mentira: cada lanzamiento entra o no según la
 * probabilidad medida para ese objetivo y esa habilidad. La política es simple y fija a propósito; lo que se
 * mide es la curva de la configuración, no la inteligencia del bot.
 */

export interface RunResult {
  readonly won: boolean;
  /** Última mesa jugada (la que se ganó al final o la que se perdió). */
  readonly reachedTable: number;
  readonly totalScore: number;
  readonly throws: number;
  readonly purchases: number;
  readonly sapos: number;
  readonly bestMultiplier: number;
}

const keyOf = (cell: Cell, kind: string): string => `${kind}@${cell.row},${cell.col}`;

/** Tabla de probabilidad por objetivo para una habilidad y un barrio. */
export class HitTable {
  private readonly cache = new Map<string, number>();
  private readonly curves = new Map<string, HitCurve>();

  constructor(
    file: HitCurveFile,
    private readonly skill: Skill,
  ) {
    for (const curve of file.curves) this.curves.set(keyOf(curve.cell, curve.kind), curve);
  }

  probability(target: PlacedTarget, barrio: number): number {
    const key = `${keyOf(target.cell, target.kind)}#${barrio}`;
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;
    const curve = this.curves.get(keyOf(target.cell, target.kind));
    const feel: PulseFeel = {
      ...PHYSICS.pulse,
      frequency: BARRIOS[barrio - 1]?.pulseFrequency ?? PHYSICS.pulse.frequency,
    };
    const p = curve ? hitProbability(curve, feel, this.skill) : 0;
    this.cache.set(key, p);
    return p;
  }
}

const valueFor = (run: RunSnapshot, target: PlacedTarget): number => {
  const factor = run.table.boss?.valueFactor;
  return factor && factor.kinds.includes(target.kind) ? Math.round(target.value * factor.factor) : target.value;
};

/** Elige a dónde tirar: si algún objetivo cierra la mesa, el más seguro; si no, el de mayor valor esperado. */
export const chooseTarget = (run: RunSnapshot, hits: HitTable): PlacedTarget | null => {
  const needed = run.table.target - run.table.score;
  const mouthClosed = run.table.boss?.mouthClosedNext ?? false;
  const candidates = run.board.targets.filter((target) => !(target.kind === 'toad' && mouthClosed));
  let best: PlacedTarget | null = null;
  let bestScore = -1;
  const finishers = candidates.filter((target) => valueFor(run, target) * run.table.multiplier >= needed);
  const pool = finishers.length > 0 ? finishers : candidates;
  for (const target of pool) {
    const p = hits.probability(target, run.table.barrio);
    const points = valueFor(run, target) * run.table.multiplier;
    // El sapo vale más que sus puntos: duplica lo que viene después.
    const score = finishers.length > 0 ? p : p * points * (target.kind === 'toad' ? 1.6 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = target;
    }
  }
  return best;
};

const outcomeFor = (target: PlacedTarget, hit: boolean): CoinOutcome =>
  hit ? { kind: 'captured', cell: target.cell, part: 'whole' } : { kind: 'lost', reason: 'settled', part: 'whole' };

/** Prioridad de compra de la política: primero lo que escala, después la economía y el tablero. */
const CHARM_PRIORITY = [
  'cerrojoKey',
  'horseshoe',
  'pucaraBull',
  'tiaScissors',
  'luckyCuy',
  'cobradoraPurse',
  'toadEye',
  'ekeko',
  'holyCard',
] as const;

const bestUpgradeCell = (run: RunSnapshot, hits: HitTable): Cell | null => {
  let best: Cell | null = null;
  let bestValue = 0;
  for (const target of run.board.targets) {
    if (target.kind !== 'hole' || target.golden) continue;
    const ev = hits.probability(target, run.table.barrio) * target.value;
    if (ev > bestValue) {
      bestValue = ev;
      best = target.cell;
    }
  }
  return best;
};

const bestFreeCell = (run: RunSnapshot, hits: HitTable): Cell | null => {
  const occupied = new Set(
    [...run.board.targets.map((t) => t.cell), ...run.board.blocked].map((cell) => `${cell.row},${cell.col}`),
  );
  let best: Cell | null = null;
  let bestP = 0;
  for (let row = 0; row < run.board.rows; row++) {
    for (let col = 0; col < run.board.cols; col++) {
      if (occupied.has(`${row},${col}`)) continue;
      const probe: PlacedTarget = {
        kind: 'hole',
        value: 100,
        cell: { row, col },
        purchased: true,
        pieceId: 'extraHole',
        golden: false,
      };
      const p = hits.probability(probe, run.table.barrio);
      if (p > bestP) {
        bestP = p;
        best = { row, col };
      }
    }
  }
  return best;
};

/** Compra con una reserva de monedas para la próxima mesa. Devuelve si compró algo. */
const shopOnce = (game: Run, hits: HitTable, reserve: number): boolean => {
  const run = game.snapshot();
  const affordable = (offer: ShopOffer): boolean => !offer.sold && run.bag.copper - offer.price >= reserve;
  const offers = run.offers.filter(affordable);
  for (const charmId of CHARM_PRIORITY) {
    const offer = offers.find((o) => o.item.kind === 'charm' && o.item.charmId === charmId);
    if (offer) {
      game.purchase(offer.id);
      return true;
    }
  }
  const ring = offers.find((o) => o.item.kind === 'piece' && o.item.pieceId === 'goldRing');
  const ringCell = ring ? bestUpgradeCell(run, hits) : null;
  if (ring && ringCell) {
    game.purchase(ring.id, ringCell);
    return true;
  }
  const hole = offers.find((o) => o.item.kind === 'piece' && o.item.pieceId === 'extraHole');
  const holeCell = hole ? bestFreeCell(run, hits) : null;
  if (hole && holeCell) {
    game.purchase(hole.id, holeCell);
    return true;
  }
  return false;
};

/** Monedas que la política guarda para la mesa siguiente: más en los barrios altos. */
const reserveFor = (run: RunSnapshot): number => 6 + run.table.barrio;

export const playRun = (config: RunConfig, seed: number, hits: HitTable): RunResult => {
  const game = Run.start(config, seed);
  const luck = mulberry32(deriveSeed(seed, 77));
  const rngFor = (salt: number): RandomSource => ({ next: mulberry32(salt) });
  let guard = 0;
  for (;;) {
    if (guard++ > 2000) throw new Error('La simulación no terminó');
    const run = game.snapshot();
    if (run.phase === 'won' || run.phase === 'lost') {
      return {
        won: run.phase === 'won',
        reachedTable: run.table.number,
        totalScore: run.stats.totalScore,
        throws: run.stats.throws,
        purchases: run.stats.purchases,
        sapos: run.stats.sapos,
        bestMultiplier: run.stats.bestMultiplier,
      };
    }
    if (run.phase === 'tableCleared') {
      game.completeTable(rngFor(game.nextShopSeed()));
      continue;
    }
    if (run.phase === 'shopping') {
      let bought = 0;
      while (bought < 4 && shopOnce(game, hits, reserveFor(game.snapshot()))) bought++;
      game.continueToNextTable();
      continue;
    }
    const target = chooseTarget(run, hits);
    const ticket = game.beginThrow();
    if (!target) {
      game.resolveThrow({
        throwId: ticket.id,
        outcomes: [outcomeFor(run.board.targets[0] as PlacedTarget, false)],
        toadTouched: false,
      });
      continue;
    }
    const p = hits.probability(target, run.table.barrio);
    const hit = luck() < p;
    const touched = !hit && target.kind === 'toad' && luck() < 0.5;
    game.resolveThrow({ throwId: ticket.id, outcomes: [outcomeFor(target, hit)], toadTouched: touched });
  }
};

export interface CurveSummary {
  readonly skill: string;
  readonly runs: number;
  readonly winRate: number;
  /** Fracción de partidas que llegaron a jugar cada mesa (índice 0 = mesa 1). */
  readonly reached: readonly number[];
  /** Fracción de partidas que ganaron cada mesa. */
  readonly cleared: readonly number[];
  readonly averageThrows: number;
  readonly averagePurchases: number;
  readonly averageSapos: number;
}

export const summarize = (skill: string, results: readonly RunResult[], tables: number): CurveSummary => {
  const reached = Array.from({ length: tables }, (_, i) => results.filter((r) => r.reachedTable >= i + 1).length);
  const cleared = Array.from(
    { length: tables },
    (_, i) => results.filter((r) => r.reachedTable > i + 1 || (r.won && r.reachedTable === i + 1)).length,
  );
  const mean = (pick: (r: RunResult) => number): number =>
    results.reduce((sum, r) => sum + pick(r), 0) / results.length;
  return {
    skill,
    runs: results.length,
    winRate: results.filter((r) => r.won).length / results.length,
    reached: reached.map((n) => n / results.length),
    cleared: cleared.map((n) => n / results.length),
    averageThrows: mean((r) => r.throws),
    averagePurchases: mean((r) => r.purchases),
    averageSapos: mean((r) => r.sapos),
  };
};
