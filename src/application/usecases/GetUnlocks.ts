import type { Cosmetic, UnlockId } from '../../domain/types';
import {
  bravaUnlocked,
  conditionProgress,
  isUnlocked,
  unlockedCosmetics,
  type LifetimeProgress,
  type UnlockDefinition,
} from '../../domain/unlocks';
import { progressOf, type RecordsStorePort } from '../ports/RecordsStorePort';

export interface UnlockStatus {
  readonly id: UnlockId;
  readonly unlocked: boolean;
  readonly current: number;
  readonly goal: number;
}

export interface UnlocksView {
  readonly progress: LifetimeProgress;
  readonly statuses: readonly UnlockStatus[];
  readonly brava: boolean;
  /** Objetos de Tu mesa desbloqueados (los de base no se cuentan: se tienen siempre). */
  readonly cosmetics: readonly Cosmetic[];
  /** Mejor puntaje de una noche y mesa más lejana alcanzada, para el título. */
  readonly bestScore: number;
  readonly bestTable: number;
}

/** Estado de los desbloqueables para el título, el manual y Tu mesa. Solo lee. */
export class GetUnlocks {
  constructor(
    private readonly records: RecordsStorePort,
    private readonly unlocks: readonly UnlockDefinition[],
  ) {}

  execute(): UnlocksView {
    const records = this.records.load();
    const progress = progressOf(records);
    return {
      bestScore: records.bestScore,
      bestTable: records.bestTable,
      progress,
      statuses: this.unlocks.map((definition) => ({
        id: definition.id,
        unlocked: isUnlocked(definition, progress),
        ...conditionProgress(definition.condition, progress),
      })),
      brava: bravaUnlocked(this.unlocks, progress),
      cosmetics: unlockedCosmetics(this.unlocks, progress),
    };
  }
}
