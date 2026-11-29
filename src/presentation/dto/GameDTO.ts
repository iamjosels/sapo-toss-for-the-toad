import type {
  BossId,
  CharmId,
  CoinType,
  Cosmetic,
  CosmeticSlot,
  OfferKind,
  PieceId,
  TargetKind,
  UnlockId,
} from '../../domain/types';
import type { MedalId } from '../../domain/medals';
import type { ArtKey } from '../ui/art/ArtProvider';

/** Datos listos para pintar: textos en español y números ya formateados. Las pantallas no leen el dominio. */

/** Texto con partes resaltadas (el número que importa de un efecto). */
export interface TextRun {
  readonly text: string;
  readonly strong: boolean;
}

export interface BagSlotDTO {
  readonly type: CoinType;
  readonly symbol: string;
  readonly name: string;
  readonly count: number;
  readonly selected: boolean;
}

export interface CharmDTO {
  readonly id: CharmId;
  readonly name: string;
  readonly description: string;
  readonly trigger: string;
}

export interface SelectedCoinDTO {
  readonly type: CoinType;
  readonly symbol: string;
  readonly name: string;
  readonly description: string;
}

export interface BossBadgeDTO {
  readonly id: BossId;
  readonly name: string;
  readonly rule: string;
}

export interface HudDTO {
  readonly barrio: string;
  readonly tableKind: string;
  readonly tableLabel: string;
  readonly score: number;
  readonly target: number;
  readonly progress: number;
  readonly multiplier: string;
  readonly multiplierHot: boolean;
  readonly throwsLeft: number;
  readonly throwsAllowed: number;
  readonly bag: readonly BagSlotDTO[];
  readonly bagTotal: number;
  readonly selected: SelectedCoinDTO;
  readonly tip: string;
  readonly charms: readonly CharmDTO[];
  readonly boss: BossBadgeDTO | null;
  readonly bossWarning: string | null;
}

export interface TableLabelDTO {
  readonly row: number;
  readonly col: number;
  readonly kind: TargetKind;
  readonly text: string;
  readonly purchased: boolean;
  readonly golden: boolean;
  /** El jefe de la mesa rebaja lo que paga este objetivo. */
  readonly rebated: boolean;
}

export type OfferArtDTO =
  | { readonly kind: 'coin'; readonly coinType: CoinType; readonly quantity: number }
  | { readonly kind: 'piece'; readonly pieceId: PieceId; readonly art: ArtKey }
  | { readonly kind: 'charm'; readonly charmId: CharmId };

/** Tarjeta que anuncia un barrio nuevo en la cortina. */
export interface BarrioCardDTO {
  readonly number: number;
  /** La Noche brava viste la cortina de fiesta. */
  readonly brava: boolean;
  readonly kicker: string;
  readonly name: string;
  readonly time: string;
  readonly tagline: string;
  readonly accent: string;
}

export interface OfferDTO {
  readonly id: string;
  readonly kind: OfferKind;
  readonly kindLabel: string;
  readonly name: string;
  readonly art: OfferArtDTO;
  readonly effect: readonly TextRun[];
  /** Cuándo actúa o qué hay que hacer con ella ("Al empezar la mesa", "Se coloca en tu mesa"…). */
  readonly when: string;
  readonly price: number;
  readonly affordable: boolean;
  /** Monedas de cobre que faltan para comprarla (0 si alcanza). */
  readonly missing: number;
  /** Por qué no se puede comprar, dicho corto para el botón ("Te faltan 2"); null si se puede. */
  readonly blockedReason: string | null;
  /** Monedas que quedarían en la bolsa después de comprarla: son las que se lanzan en la mesa siguiente. */
  readonly coinsAfter: number;
  readonly sold: boolean;
  readonly placement: 'none' | 'freeCell' | 'upgrade';
}

export interface BoardCellDTO {
  readonly row: number;
  readonly col: number;
  readonly kind: TargetKind | null;
  readonly label: string;
  readonly free: boolean;
  readonly golden: boolean;
  /** Tiene un objetivo que acepta el aro dorado. */
  readonly upgradable: boolean;
  /** Celda detrás del sapo: la moneda no llega, así que no admite piezas. */
  readonly shadowed: boolean;
}

export interface NextTableDTO {
  readonly title: string;
  readonly barrio: string;
  readonly kind: string;
  readonly target: number;
  readonly throws: number;
  readonly boss: BossBadgeDTO | null;
}

export interface KeeperLinesDTO {
  readonly enter: string;
  readonly buy: readonly string[];
  readonly poor: readonly string[];
  readonly reroll: readonly string[];
}

export interface CantinaDTO {
  readonly visit: number;
  readonly copper: number;
  readonly bagTotal: number;
  readonly bag: readonly BagSlotDTO[];
  readonly offers: readonly OfferDTO[];
  readonly board: readonly BoardCellDTO[];
  readonly next: NextTableDTO;
  readonly nextLabel: string;
  readonly nextIsBoss: boolean;
  readonly charms: readonly CharmDTO[];
  readonly reroll: { readonly cost: number; readonly affordable: boolean; readonly available: boolean };
  readonly keeper: KeeperLinesDTO;
}

export interface ReceiptLineDTO {
  readonly label: string;
  readonly detail: string;
  readonly value: string;
  readonly emphasis?: 'gold' | 'sapo' | 'muted';
}

export interface PayoutLineDTO {
  readonly label: string;
  readonly detail: string;
  readonly amount: number;
}

/** La cuenta de una mesa ganada: la boleta que se imprime línea por línea. */
export interface ReceiptDTO {
  readonly title: string;
  readonly tableLabel: string;
  readonly barrio: string;
  readonly score: number;
  readonly target: number;
  /** Puntos por encima del objetivo. */
  readonly overflow: number;
  readonly stats: readonly ReceiptLineDTO[];
  readonly payout: readonly PayoutLineDTO[];
  readonly payoutTotal: number;
  readonly copperBefore: number;
  readonly copperAfter: number;
  readonly continueLabel: string;
  readonly isLast: boolean;
}

export interface RouteStopDTO {
  readonly number: number;
  readonly barrio: number;
  readonly barrioName: string;
  readonly kind: string;
  readonly target: number;
  readonly score: number | null;
  readonly state: 'cleared' | 'lost' | 'unplayed';
  readonly bossId: BossId | null;
}

export interface MedalDTO {
  readonly id: MedalId;
  readonly name: string;
  readonly description: string;
}

export interface SummaryStatDTO {
  readonly label: string;
  readonly value: number;
  readonly suffix?: string;
}

export interface RunSummaryDTO {
  readonly won: boolean;
  readonly title: string;
  readonly subtitle: string;
  readonly totalScore: number;
  readonly stats: readonly SummaryStatDTO[];
  readonly route: readonly RouteStopDTO[];
  readonly medals: readonly MedalDTO[];
  readonly rank: string;
  readonly record: { readonly best: number; readonly isNewBest: boolean; readonly previous: number };
  readonly advice: string | null;
  readonly seed: number;
  /** Lo que esta partida desbloqueó (se anuncia al final del resumen). */
  readonly unlocked: readonly UnlockCardDTO[];
  /** "Noche brava" si se jugó con objetivos altos. */
  readonly stakesLabel: string | null;
}

export interface BossIntroDTO {
  readonly id: BossId;
  readonly name: string;
  readonly tagline: string;
  readonly rule: string;
  readonly tableLabel: string;
  readonly target: number;
  readonly throws: number;
}

/** Ilustración de un desbloqueable: una cábala o un icono propio (Noche brava, objetos de Tu mesa). */
export type UnlockArtDTO =
  | { readonly kind: 'charm'; readonly charmId: CharmId }
  | { readonly kind: 'unlock'; readonly key: 'nocheBrava' }
  | { readonly kind: 'cosmetic'; readonly cosmetic: Cosmetic };

/** Qué se puede hacer desde la ficha de un desbloqueable ganado. */
export type UnlockActionDTO =
  | { readonly kind: 'brava'; readonly label: string }
  | { readonly kind: 'customize'; readonly label: string; readonly cosmetic: Cosmetic };

/**
 * Un desbloqueable. La tarjeta de la colección muestra solo el dibujo, el nombre y el estado; la ficha (al entrar)
 * muestra todo lo demás: cómo se gana, cuánto falta, qué da y por qué existe.
 */
export interface UnlockEntryDTO {
  readonly id: UnlockId;
  readonly title: string;
  /** "Cábala de jefe", "Modo de juego" o "Tu mesa · El sapo". */
  readonly category: string;
  readonly how: string;
  readonly reward: readonly TextRun[];
  readonly why: string;
  readonly unlocked: boolean;
  /** Ganado y todavía sin abrir su ficha. */
  readonly fresh: boolean;
  /** 0 a 1, para la barra. */
  readonly progress: number;
  /** "7 de 25 "¡SAPO!"", "Tu mejor noche llegó a la mesa 4 de 6" o "Desbloqueado". */
  readonly progressLabel: string;
  /** Avance corto para la tarjeta ("3/5"); vacío si se gana de una vez. */
  readonly progressShort: string;
  readonly art: UnlockArtDTO;
  readonly action: UnlockActionDTO | null;
}

/** Un grupo de la colección: lo que deja la noche y lo que cambia la mesa. */
export interface UnlockGroupDTO {
  readonly id: 'night' | 'table';
  readonly title: string;
  readonly caption: string;
  /** Columnas de la cuadrícula: las filas se leen de lo más fácil a lo más difícil. */
  readonly columns: number;
  readonly entries: readonly UnlockEntryDTO[];
}

/** La pantalla Desbloqueables. */
export interface UnlocksScreenDTO {
  readonly groups: readonly UnlockGroupDTO[];
  readonly unlocked: number;
  readonly total: number;
  readonly fresh: number;
}

/** Lo que el título muestra del progreso. */
export interface TitleUnlocksDTO {
  readonly brava: boolean;
  /** Qué hace falta para abrir la Noche brava y cuánto se avanzó ("Tu mejor noche: mesa 3 de 9"). */
  readonly bravaHow: string;
  readonly bravaProgress: string;
  /** "6 de 10" para el acceso a Desbloqueables. */
  readonly unlocksLabel: string;
  /** Desbloqueables ganados que todavía no se abrieron. */
  readonly fresh: number;
  /** Objetos de Tu mesa disponibles sobre el total ("3 de 9"). */
  readonly cosmeticsLabel: string;
  /** Chips de la cinta de estadísticas; vacía en la primera partida. */
  readonly stats: readonly { readonly label: string; readonly value: string }[];
}

/** Un objeto de Tu mesa en su tarjeta (dibujo, nombre y estado) y en su ficha (lo demás). */
export interface CosmeticItemDTO {
  readonly cosmetic: Cosmetic;
  /** El desbloqueable que lo da; null si es de base. */
  readonly unlockId: UnlockId | null;
  readonly name: string;
  readonly reward: readonly TextRun[];
  readonly unlocked: boolean;
  readonly selected: boolean;
  /** Ganado y todavía sin probar. */
  readonly fresh: boolean;
  /** Cómo se gana (solo si está bloqueado). */
  readonly how: string | null;
  /** 0 a 1 y su texto ("2 de 3 noches"), solo si está bloqueado. */
  readonly progress: number;
  readonly progressLabel: string;
}

export interface CosmeticSlotDTO {
  readonly slot: CosmeticSlot;
  readonly title: string;
  readonly caption: string;
  readonly items: readonly CosmeticItemDTO[];
}

/** La pantalla Tu mesa. */
export interface CustomizeDTO {
  readonly slots: readonly CosmeticSlotDTO[];
  readonly unlocked: number;
  readonly total: number;
}

/** Tarjeta de "¡Desbloqueaste!" en el resumen. */
export interface UnlockCardDTO {
  readonly id: UnlockId;
  readonly title: string;
  readonly reward: readonly TextRun[];
  readonly art: UnlockArtDTO;
}

export interface CodexEntryDTO {
  readonly title: string;
  readonly subtitle: string;
  readonly text: readonly TextRun[];
  readonly art:
    | { readonly kind: 'target'; readonly key: ArtKey }
    | { readonly kind: 'coin'; readonly coinType: CoinType }
    | { readonly kind: 'charm'; readonly charmId: CharmId }
    | { readonly kind: 'boss'; readonly bossId: BossId };
}

/** El manual de "Cómo se juega", armado desde el contenido del juego. */
export interface CodexDTO {
  readonly targets: readonly CodexEntryDTO[];
  readonly coins: readonly CodexEntryDTO[];
  readonly pieces: readonly CodexEntryDTO[];
  readonly charms: readonly CodexEntryDTO[];
  readonly bosses: readonly CodexEntryDTO[];
  readonly barrios: readonly { readonly name: string; readonly tagline: string; readonly tables: string }[];
  readonly rules: { readonly startingCoins: number; readonly interestEvery: number; readonly interestCap: number };
  /** Celdas del tablero base con su número para el mapa de la mesa. */
  readonly mapMarkers: readonly {
    readonly row: number;
    readonly col: number;
    readonly label: string;
    readonly kind: TargetKind;
  }[];
}
