import type { BossId } from '../../domain/types';
import type { LifetimeProgress } from '../../domain/unlocks';

/** Récords y progreso del jugador en este navegador. */
export interface PlayerRecords {
  readonly bestScore: number;
  /** Mesa más lejana a la que se llegó (1 a 9). */
  readonly bestTable: number;
  readonly bestThrow: number;
  readonly runsPlayed: number;
  readonly runsWon: number;
  /** Jefes vencidos alguna vez (para los desbloqueables). */
  readonly bossesBeaten: readonly BossId[];
  /** "¡SAPO!" sumando todas las partidas. */
  readonly saposTotal: number;
  /** Noches bravas ganadas (para la mira de oro). */
  readonly bravaWon: number;
}

export const EMPTY_RECORDS: PlayerRecords = {
  bestScore: 0,
  bestTable: 0,
  bestThrow: 0,
  runsPlayed: 0,
  runsWon: 0,
  bossesBeaten: [],
  saposTotal: 0,
  bravaWon: 0,
};

/** El progreso para los desbloqueables, leído de los récords. */
export const progressOf = (records: PlayerRecords): LifetimeProgress => ({
  bossesBeaten: records.bossesBeaten,
  nightsWon: records.runsWon,
  saposTotal: records.saposTotal,
  nightsPlayed: records.runsPlayed,
  bravaWon: records.bravaWon,
});

/** Dónde se guardan los récords. Si el almacenamiento falla, el juego sigue sin récords. */
export interface RecordsStorePort {
  load(): PlayerRecords;
  save(records: PlayerRecords): boolean;
}
