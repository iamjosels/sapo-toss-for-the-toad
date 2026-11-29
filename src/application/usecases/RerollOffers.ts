import type { RunSnapshot } from '../../domain/snapshots';
import type { RandomFactoryPort } from '../ports/RandomPort';
import type { RunContext } from './RunContext';

/** Volver a sacar en La Cantina: cambia las ofertas no vendidas por otras, con una semilla reproducible. */
export class RerollOffers {
  constructor(
    private readonly context: RunContext,
    private readonly random: RandomFactoryPort,
  ) {}

  execute(): RunSnapshot {
    return this.context.apply((run) => {
      run.rerollOffers(this.random.create(run.nextRerollSeed()));
      return run.snapshot();
    });
  }
}
