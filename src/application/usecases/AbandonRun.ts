import type { RunRepositoryPort } from '../ports/RunRepositoryPort';

/** Descarta la partida en curso (volver al título). */
export class AbandonRun {
  constructor(private readonly runs: RunRepositoryPort) {}

  execute(): void {
    this.runs.clear();
  }
}
