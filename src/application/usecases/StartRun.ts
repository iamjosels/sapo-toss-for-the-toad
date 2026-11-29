import { withStakes, type RunConfig } from '../../domain/config';
import { Run } from '../../domain/Run';
import type { RunSnapshot } from '../../domain/snapshots';
import type { Stakes } from '../../domain/types';
import { bravaUnlocked, unlockedCharms, type UnlockDefinition } from '../../domain/unlocks';
import { ApplicationError } from '../errors';
import type { EventPublisherPort } from '../ports/EventPublisherPort';
import { progressOf, type RecordsStorePort } from '../ports/RecordsStorePort';
import type { RunRepositoryPort } from '../ports/RunRepositoryPort';

export interface StartRunCommand {
  /** Entero de 32 bits sin signo. La misma semilla reproduce las mismas ofertas de La Cantina. */
  readonly seed: number;
  /** "brava" solo si está desbloqueada. Por defecto, la noche normal. */
  readonly stakes?: Stakes;
}

/** Cómo se arma la noche con el progreso del jugador. */
export interface StartRunOptions {
  readonly unlocks: readonly UnlockDefinition[];
  readonly bravaTargetFactor: number;
}

/**
 * Empieza una partida nueva y reemplaza la anterior si la había. La Cantina suma las cábalas que el jugador
 * desbloqueó y la Noche brava sube los objetivos.
 */
export class StartRun {
  constructor(
    private readonly config: RunConfig,
    private readonly runs: RunRepositoryPort,
    private readonly events: EventPublisherPort,
    private readonly records: RecordsStorePort,
    private readonly options: StartRunOptions,
  ) {}

  execute(command: StartRunCommand): RunSnapshot {
    if (!Number.isInteger(command.seed) || command.seed < 0 || command.seed > 0xffffffff) {
      throw new ApplicationError('INVALID_SEED', `Semilla inválida: ${command.seed}`);
    }
    const progress = progressOf(this.records.load());
    const stakes = command.stakes ?? 'normal';
    if (stakes === 'brava' && !bravaUnlocked(this.options.unlocks, progress)) {
      throw new ApplicationError('STAKES_LOCKED', 'La Noche brava se desbloquea ganando una noche');
    }
    const extra = unlockedCharms(this.options.unlocks, progress).filter((id) => !this.config.shopCharms.includes(id));
    const config = withStakes(
      { ...this.config, shopCharms: [...this.config.shopCharms, ...extra] },
      stakes,
      this.options.bravaTargetFactor,
    );
    const run = Run.start(config, command.seed);
    this.runs.save(run);
    this.events.publish(run.pullEvents());
    return run.snapshot();
  }
}
