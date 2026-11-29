import type { RunSnapshot } from '../../domain/snapshots';
import type { RunContext } from './RunContext';

/** Sale de La Cantina y empieza la siguiente mesa. */
export class ContinueToNextTable {
  constructor(private readonly context: RunContext) {}

  execute(): RunSnapshot {
    return this.context.apply((run) => {
      run.continueToNextTable();
      return run.snapshot();
    });
  }
}
