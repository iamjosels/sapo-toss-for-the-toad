import type { RunSnapshot } from '../../domain/snapshots';
import type { RandomFactoryPort } from '../ports/RandomPort';
import type { RunContext } from './RunContext';

/** Cierra una mesa ganada: abre La Cantina con ofertas reproducibles o declara la victoria. */
export class CompleteTable {
  constructor(
    private readonly context: RunContext,
    private readonly random: RandomFactoryPort,
  ) {}

  execute(): RunSnapshot {
    return this.context.apply((run) => {
      run.completeTable(this.random.create(run.nextShopSeed()));
      return run.snapshot();
    });
  }
}
