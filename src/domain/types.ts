export const COIN_TYPES = ['copper', 'lead', 'bouncy', 'split'] as const;
export type CoinType = (typeof COIN_TYPES)[number];
/** Fichas que se compran en La Cantina. El cobre no se vende: es la moneda con la que se paga. */
export type SpecialCoinType = Exclude<CoinType, 'copper'>;

export const TARGET_KINDS = ['hole', 'toad', 'bridge', 'butterfly', 'seesaw'] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

export const PIECE_IDS = ['extraHole', 'seesaw', 'goldRing'] as const;
export type PieceId = (typeof PIECE_IDS)[number];

export const CHARM_IDS = [
  'toadEye',
  'holyCard',
  'horseshoe',
  'ekeko',
  'luckyCuy',
  'pucaraBull',
  // Desbloqueables: cada jefe vencido deja algo suyo.
  'cobradoraPurse',
  'tiaScissors',
  'cerrojoKey',
] as const;
export type CharmId = (typeof CHARM_IDS)[number];

export const BOSS_IDS = ['cobradora', 'tiaRebaja', 'donCerrojo'] as const;

/** Tamaño de la mesa dentro de su barrio: chica, grande o la del jefe. */
export const TABLE_KINDS = ['small', 'big', 'boss'] as const;
export type TableKind = (typeof TABLE_KINDS)[number];
export type BossId = (typeof BOSS_IDS)[number];

/** Celda de la grilla. La fila 0 es la más lejana al jugador. */
export interface Cell {
  readonly row: number;
  readonly col: number;
}

/** Un objetivo de la mesa y cuántos puntos vale. El sapo además multiplica el multiplicador. */
export interface Target {
  readonly kind: TargetKind;
  readonly value: number;
}

export interface PlacedTarget extends Target {
  readonly cell: Cell;
  /** Pieza comprada en La Cantina (true) o parte del tablero base (false). */
  readonly purchased: boolean;
  readonly pieceId: PieceId | null;
  /** Mejorado con el aro dorado: su valor ya incluye la mejora. */
  readonly golden: boolean;
}

export type OfferKind = 'coin' | 'piece' | 'charm';

export type OfferItem =
  | { readonly kind: 'coin'; readonly coinType: SpecialCoinType; readonly quantity: number }
  | { readonly kind: 'piece'; readonly pieceId: PieceId }
  | { readonly kind: 'charm'; readonly charmId: CharmId };

export interface ShopOffer {
  readonly id: string;
  readonly item: OfferItem;
  readonly price: number;
  readonly sold: boolean;
}

/**
 * Motivo por el que una moneda no puntuó. `blocked` lo asigna el dominio cuando la física informa
 * una entrada al sapo con la boca cerrada: el dominio es la autoridad sobre las reglas.
 */
export type LossReason = 'offTable' | 'settled' | 'timeout' | 'blocked';

export type CoinPart = 'whole' | 'half';

/** Resultado físico de una moneda (o media moneda). Lo produce la física; el dominio lo interpreta. */
export type CoinOutcome =
  | { readonly kind: 'captured'; readonly cell: Cell; readonly part: CoinPart }
  | { readonly kind: 'lost'; readonly reason: LossReason; readonly part: CoinPart };

/** Informe completo de un lanzamiento, cuando todas sus partes ya terminaron de moverse. */
export interface ThrowReport {
  readonly throwId: string;
  readonly outcomes: readonly CoinOutcome[];
  /** Alguna parte de la moneda tocó el cuerpo del sapo (con o sin entrar). */
  readonly toadTouched: boolean;
}

/** Lo que el dominio entrega al iniciar un lanzamiento: la física lo usa para configurar la moneda y la boca. */
export interface ThrowTicket {
  readonly id: string;
  readonly coinType: CoinType;
  readonly throwNumber: number;
  readonly mouthClosed: boolean;
}

export const cellKey = (cell: Cell): string => `${cell.row},${cell.col}`;
export const sameCell = (a: Cell, b: Cell): boolean => a.row === b.row && a.col === b.col;

/** Apuestas de la noche: la normal y la "Noche brava", que se desbloquea ganando una noche. */
export const STAKES = ['normal', 'brava'] as const;
export type Stakes = (typeof STAKES)[number];

/** Todo lo que se puede desbloquear entre partidas. */
export const UNLOCK_IDS = [
  'cobradoraPurse',
  'tiaScissors',
  'cerrojoKey',
  'nocheBrava',
  'patinaToad',
  'neonAim',
  'walnutTable',
  'chichaTable',
  'goldenToad',
  'goldAim',
] as const;
export type UnlockId = (typeof UNLOCK_IDS)[number];

/**
 * Objetos que personalizan la mesa. Solo cambian cómo se ve: ninguno toca puntos, precios ni física. El primero de
 * cada lista se tiene desde el principio; los demás se desbloquean jugando.
 */
export const TOAD_SKINS = ['bronze', 'patina', 'gold'] as const;
export type ToadSkin = (typeof TOAD_SKINS)[number];
export const TABLE_FINISHES = ['classic', 'walnut', 'chicha'] as const;
export type TableFinish = (typeof TABLE_FINISHES)[number];
export const AIM_THEMES = ['cream', 'neon', 'gold'] as const;
export type AimTheme = (typeof AIM_THEMES)[number];

export type Cosmetic =
  | { readonly slot: 'toad'; readonly item: ToadSkin }
  | { readonly slot: 'table'; readonly item: TableFinish }
  | { readonly slot: 'aim'; readonly item: AimTheme };
export type CosmeticSlot = Cosmetic['slot'];
export const COSMETIC_SLOTS: readonly CosmeticSlot[] = ['toad', 'table', 'aim'];

/** Lo que cada lugar trae puesto desde la primera partida. */
export const BASE_COSMETICS = { toad: 'bronze', table: 'classic', aim: 'cream' } as const satisfies {
  readonly [S in CosmeticSlot]: Extract<Cosmetic, { slot: S }>['item'];
};
