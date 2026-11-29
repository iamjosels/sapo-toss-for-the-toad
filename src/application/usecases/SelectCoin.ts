import type { RunSnapshot } from '../../domain/snapshots';
import type { CoinType } from '../../domain/types';
import type { RunContext } from './RunContext';

export type SelectCoinCommand = { readonly coinType: CoinType } | { readonly direction: 1 | -1 };

/** Elige la ficha del próximo lanzamiento, por tipo o rotando entre las disponibles. */
export class SelectCoin {
  constructor(private readonly context: RunContext) {}

  execute(command: SelectCoinCommand): RunSnapshot {
    return this.context.apply((run) => {
      if ('coinType' in command) run.selectCoin(command.coinType);
      else run.cycleCoin(command.direction);
      return run.snapshot();
    });
  }
}
