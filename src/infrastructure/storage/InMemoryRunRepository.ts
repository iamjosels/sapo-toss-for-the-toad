import type { RunRepositoryPort } from '../../application/ports/RunRepositoryPort';
import type { Run } from '../../domain/Run';

export class InMemoryRunRepository implements RunRepositoryPort {
  private run: Run | null = null;

  current(): Run | null {
    return this.run;
  }

  save(run: Run): void {
    this.run = run;
  }

  clear(): void {
    this.run = null;
  }
}
