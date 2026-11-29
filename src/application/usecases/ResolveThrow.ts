import type { RunSnapshot, ThrowResult } from '../../domain/snapshots';
import type { ThrowReport } from '../../domain/types';
import type { RunContext } from './RunContext';

export interface ResolveThrowResult {
  readonly result: ThrowResult;
  readonly run: RunSnapshot;
}

/** Recibe el informe de la física cuando la moneda terminó de moverse y aplica las reglas. */
export class ResolveThrow {
  constructor(private readonly context: RunContext) {}

  execute(report: ThrowReport): ResolveThrowResult {
    return this.context.apply((run) => ({ result: run.resolveThrow(report), run: run.snapshot() }));
  }
}
