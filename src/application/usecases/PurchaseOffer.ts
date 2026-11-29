import type { RunSnapshot } from '../../domain/snapshots';
import type { Cell, ShopOffer } from '../../domain/types';
import type { RunContext } from './RunContext';

export interface PurchaseOfferCommand {
  readonly offerId: string;
  /** Obligatoria si la oferta es una pieza: es la celda donde se coloca. */
  readonly cell?: Cell;
}

export interface PurchaseOfferResult {
  readonly offer: ShopOffer;
  readonly run: RunSnapshot;
}

/** Compra en La Cantina. Comprar una pieza y colocarla es una sola operación. */
export class PurchaseOffer {
  constructor(private readonly context: RunContext) {}

  execute(command: PurchaseOfferCommand): PurchaseOfferResult {
    return this.context.apply((run) => ({ offer: run.purchase(command.offerId, command.cell), run: run.snapshot() }));
  }
}
