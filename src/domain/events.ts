import type {
  BossId,
  Cell,
  CharmId,
  CoinPart,
  CoinType,
  LossReason,
  PlacedTarget,
  ShopOffer,
  Stakes,
  TargetKind,
  ThrowTicket,
} from './types';
import type { TableLossReason } from './rules';
import type { RunStats } from './snapshots';

/** Eventos de dominio. La presentación y el audio reaccionan a ellos; nunca deciden reglas. */
export type DomainEvent =
  | { readonly type: 'RunStarted'; readonly seed: number; readonly tables: number }
  | {
      readonly type: 'TableStarted';
      readonly table: number;
      readonly barrio: number;
      readonly target: number;
      readonly bossId: BossId | null;
      /** La Noche brava cambia la música y el ambiente, no solo el objetivo. */
      readonly stakes: Stakes;
    }
  | { readonly type: 'CoinSelected'; readonly coinType: CoinType }
  | { readonly type: 'ThrowStarted'; readonly ticket: ThrowTicket }
  | {
      readonly type: 'CoinCaptured';
      readonly throwId: string;
      readonly cell: Cell;
      readonly targetKind: TargetKind;
      readonly part: CoinPart;
      readonly points: number;
      readonly multiplier: number;
      readonly tableScore: number;
    }
  | { readonly type: 'ToadSapo'; readonly throwId: string; readonly points: number; readonly multiplier: number }
  | { readonly type: 'CoinLost'; readonly throwId: string; readonly reason: LossReason; readonly part: CoinPart }
  | { readonly type: 'CoinReturned'; readonly throwId: string; readonly coinType: CoinType }
  | { readonly type: 'CharmTriggered'; readonly charmId: CharmId; readonly throwId: string }
  | { readonly type: 'MultiplierChanged'; readonly from: number; readonly to: number }
  | { readonly type: 'TipGranted'; readonly amount: number; readonly tipGivenThisTable: number }
  | { readonly type: 'MouthWillClose'; readonly throwNumber: number }
  | { readonly type: 'TableWon'; readonly table: number; readonly score: number; readonly target: number }
  | {
      readonly type: 'TableLost';
      readonly table: number;
      readonly score: number;
      readonly target: number;
      readonly reason: TableLossReason;
    }
  | { readonly type: 'RunWon'; readonly stats: RunStats }
  | { readonly type: 'RunLost'; readonly table: number; readonly reason: TableLossReason; readonly stats: RunStats }
  | { readonly type: 'ShopOpened'; readonly visit: number; readonly offers: readonly ShopOffer[] }
  | { readonly type: 'OfferPurchased'; readonly offer: ShopOffer; readonly copperLeft: number }
  | { readonly type: 'PiecePlaced'; readonly target: PlacedTarget }
  | { readonly type: 'TargetUpgraded'; readonly target: PlacedTarget; readonly from: number }
  | { readonly type: 'CoinCharged'; readonly throwId: string; readonly amount: number; readonly bagLeft: number }
  | {
      readonly type: 'TablePaid';
      readonly table: number;
      readonly reward: number;
      readonly interest: number;
      readonly charmBonus: number;
      readonly total: number;
    }
  | {
      readonly type: 'OffersRerolled';
      readonly visit: number;
      readonly cost: number;
      readonly offers: readonly ShopOffer[];
    };

export type DomainEventType = DomainEvent['type'];

/** Mapa nombre → evento, útil para un bus tipado. */
export type DomainEventMap = { [E in DomainEvent as E['type']]: E };
