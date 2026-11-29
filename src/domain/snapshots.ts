import type { Payout, TableLossReason } from './rules';
import type {
  BossId,
  Cell,
  CharmId,
  CoinType,
  PlacedTarget,
  ShopOffer,
  Stakes,
  TableKind,
  TargetKind,
  ThrowTicket,
} from './types';

export type RunPhase = 'playing' | 'tableCleared' | 'shopping' | 'won' | 'lost';

export interface RunStats {
  readonly totalScore: number;
  readonly throws: number;
  /** Partes de moneda que puntuaron (una ficha partida puede sumar dos). */
  readonly captures: number;
  readonly sapos: number;
  readonly coinsLost: number;
  readonly tipsEarned: number;
  readonly bestThrow: number;
  /** Mayor multiplicador alcanzado en cualquier mesa. */
  readonly bestMultiplier: number;
  /** Monedas cobradas por La Cobradora. */
  readonly coinsCharged: number;
  /** Cobre ganado en las cuentas de las mesas. */
  readonly payoutsEarned: number;
  /** Cobre gastado en La Cantina (compras y volver a sacar). */
  readonly coinsSpent: number;
  readonly purchases: number;
  readonly rerolls: number;
}

/** Cómo terminó cada mesa jugada: sirve para la cuenta, la ruta de la noche y las medallas. */
export interface TableRecord {
  readonly number: number;
  readonly barrio: number;
  readonly kind: TableKind;
  readonly bossId: BossId | null;
  readonly target: number;
  readonly score: number;
  readonly cleared: boolean;
  /** Por qué se perdió, si se perdió. */
  readonly lossReason: TableLossReason | null;
  readonly throws: number;
  readonly throwsAllowed: number;
  readonly captures: number;
  readonly sapos: number;
  readonly coinsLost: number;
  readonly bestThrow: number;
  readonly bestMultiplier: number;
  readonly tipEarned: number;
  /** Monedas en la bolsa al terminar la mesa, antes de la cuenta. */
  readonly bagAtEnd: number;
}

export interface BossSnapshot {
  readonly id: BossId;
  /** Cada cuántos lanzamientos cierra la boca del sapo, o null si este jefe no la cierra. */
  readonly mouthClosedEvery: number | null;
  readonly mouthClosedNext: boolean;
  readonly chargePerLostThrow: number;
  readonly valueFactor: { readonly kinds: readonly TargetKind[]; readonly factor: number } | null;
}

export interface TableSnapshot {
  readonly number: number;
  readonly total: number;
  readonly barrio: number;
  readonly barrioTotal: number;
  readonly kind: TableKind;
  readonly reward: number;
  readonly captures: number;
  readonly sapos: number;
  readonly bestThrow: number;
  readonly target: number;
  readonly score: number;
  readonly multiplier: number;
  readonly throwsMade: number;
  /** Lanzamientos que permite la mesa y cuántos quedan. */
  readonly throwsAllowed: number;
  readonly throwsLeft: number;
  readonly tipGiven: number;
  readonly tipCap: number;
  readonly boss: BossSnapshot | null;
  readonly isLast: boolean;
}

export interface BagSnapshot {
  readonly contents: Readonly<Record<CoinType, number>>;
  readonly total: number;
  readonly copper: number;
  readonly selected: CoinType;
}

export interface BoardSnapshot {
  readonly rows: number;
  readonly cols: number;
  readonly targets: readonly PlacedTarget[];
  /** Celdas vacías que no admiten piezas (detrás del sapo). */
  readonly blocked: readonly Cell[];
}

/** Una mesa del plan de la noche, para mostrar lo que viene y la ruta completa. */
export interface TablePlan {
  readonly number: number;
  readonly barrio: number;
  readonly kind: TableKind;
  readonly target: number;
  readonly throws: number;
  readonly reward: number;
  readonly bossId: BossId | null;
}

/**
 * Si el jugador puede pagar algo ahora. `mustKeepCoin`: el cobre alcanza, pero se quedaría sin monedas para lanzar
 * en la mesa siguiente (la regla pide guardar al menos una).
 */
export type PurchaseFunds = 'ok' | 'notEnoughCopper' | 'mustKeepCoin';

/** Una oferta de La Cantina con lo que el dominio dice sobre si se puede pagar. */
export interface OfferSnapshot extends ShopOffer {
  readonly funds: PurchaseFunds;
}

/** Estado de la partida para leer desde afuera. Es una copia: cambiarla no afecta al juego. */
export interface RunSnapshot {
  readonly seed: number;
  readonly phase: RunPhase;
  readonly table: TableSnapshot;
  readonly bag: BagSnapshot;
  readonly board: BoardSnapshot;
  readonly charms: readonly CharmId[];
  readonly offers: readonly OfferSnapshot[];
  /** "normal" o "brava" (objetivos más altos). */
  readonly stakes: Stakes;
  readonly shopVisits: number;
  /** Precio de volver a sacar ofertas en esta visita. */
  readonly rerollCost: number;
  readonly rerollFunds: PurchaseFunds;
  readonly inFlight: ThrowTicket | null;
  readonly stats: RunStats;
  /** Las mesas de la noche, en orden. */
  readonly night: readonly TablePlan[];
  /** Mesas terminadas, en orden. La mesa en juego no aparece hasta que se gana o se pierde. */
  readonly history: readonly TableRecord[];
  /** Cuenta que se cobrará al cerrar la mesa ganada (fase `tableCleared`). */
  readonly pendingPayout: Payout | null;
  /** Última cuenta cobrada. */
  readonly lastPayout: Payout | null;
}

/** Resultado de resolver un lanzamiento, para que la presentación sepa qué celebrar. */
export interface ThrowResult {
  readonly throwId: string;
  readonly points: number;
  readonly captured: boolean;
  readonly sapo: boolean;
  readonly tip: number;
  readonly coinReturned: boolean;
  readonly charmsTriggered: readonly CharmId[];
  readonly phase: RunPhase;
}
