import type { Run } from '../../domain/Run';
import { ApplicationError } from '../errors';
import type { EventPublisherPort } from '../ports/EventPublisherPort';
import type { RunRepositoryPort } from '../ports/RunRepositoryPort';

/**
 * Dependencias comunes de los casos de uso sobre la partida en curso. Ejecuta una orden sobre el agregado,
 * guarda y publica los eventos. Si la orden falla, no se publica nada.
 */
export class RunContext {
  constructor(
    readonly runs: RunRepositoryPort,
    readonly events: EventPublisherPort,
  ) {}

  require(): Run {
    const run = this.runs.current();
    if (!run) throw new ApplicationError('NO_ACTIVE_RUN', 'No hay una partida en curso');
    return run;
  }

  apply<T>(command: (run: Run) => T): T {
    const run = this.require();
    let result: T;
    try {
      result = command(run);
    } catch (error) {
      // El dominio valida antes de mutar, así que no debería haber eventos; si los hubiera, se descartan.
      run.pullEvents();
      throw error;
    }
    this.runs.save(run);
    this.events.publish(run.pullEvents());
    return result;
  }
}
