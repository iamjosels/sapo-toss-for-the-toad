import type { RunSnapshot } from '../../domain/snapshots';
import type { RunRepositoryPort } from '../ports/RunRepositoryPort';

/** Consulta: el estado actual de la partida, o null si no hay ninguna. */
export class GetRun {
  constructor(private readonly runs: RunRepositoryPort) {}

  execute(): RunSnapshot | null {
    return this.runs.current()?.snapshot() ?? null;
  }
}
