import type { UnlockId } from '../../domain/types';
import { newlyUnlocked, progressAfterRun, type UnlockDefinition } from '../../domain/unlocks';
import { ApplicationError } from '../errors';
import { progressOf, type PlayerRecords, type RecordsStorePort } from '../ports/RecordsStorePort';
import type { RunRepositoryPort } from '../ports/RunRepositoryPort';

export interface RunRecordResult {
  readonly previous: PlayerRecords;
  readonly current: PlayerRecords;
  readonly newBestScore: boolean;
  readonly newBestTable: boolean;
  /** Lo que esta partida desbloqueó, en el orden de las definiciones. */
  readonly unlocked: readonly UnlockId[];
}

/**
 * Registra una partida terminada en los récords y en el progreso del jugador. Se llama una sola vez por partida,
 * al mostrar el resultado final; si la partida no terminó, falla.
 */
export class RegisterRunResult {
  constructor(
    private readonly runs: RunRepositoryPort,
    private readonly records: RecordsStorePort,
    private readonly unlocks: readonly UnlockDefinition[],
  ) {}

  execute(): RunRecordResult {
    const run = this.runs.current();
    if (!run) throw new ApplicationError('NO_ACTIVE_RUN', 'No hay una partida para registrar');
    const snapshot = run.snapshot();
    if (snapshot.phase !== 'won' && snapshot.phase !== 'lost') {
      throw new ApplicationError('RUN_NOT_FINISHED', 'La partida todavía no terminó');
    }
    const previous = this.records.load();
    const before = progressOf(previous);
    const after = progressAfterRun(before, snapshot);
    const current: PlayerRecords = {
      bestScore: Math.max(previous.bestScore, snapshot.stats.totalScore),
      bestTable: Math.max(previous.bestTable, snapshot.table.number),
      bestThrow: Math.max(previous.bestThrow, snapshot.stats.bestThrow),
      runsPlayed: after.nightsPlayed,
      runsWon: after.nightsWon,
      bossesBeaten: after.bossesBeaten,
      saposTotal: after.saposTotal,
      bravaWon: after.bravaWon,
    };
    this.records.save(current);
    return {
      previous,
      current,
      newBestScore: snapshot.stats.totalScore > previous.bestScore,
      newBestTable: snapshot.table.number > previous.bestTable,
      unlocked: newlyUnlocked(this.unlocks, before, after),
    };
  }
}
