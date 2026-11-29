import type { RunSnapshot } from '../../domain/snapshots';
import type { ThrowTicket } from '../../domain/types';
import type { RunContext } from './RunContext';

export interface BeginThrowResult {
  readonly ticket: ThrowTicket;
  readonly run: RunSnapshot;
}

/** Saca la ficha seleccionada para lanzarla. La física usa el ticket para crear la moneda y la boca. */
export class BeginThrow {
  constructor(private readonly context: RunContext) {}

  execute(): BeginThrowResult {
    return this.context.apply((run) => ({ ticket: run.beginThrow(), run: run.snapshot() }));
  }
}
