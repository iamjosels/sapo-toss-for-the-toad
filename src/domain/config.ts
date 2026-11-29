import { assertConfig } from './errors';
import {
  BOSS_IDS,
  CHARM_IDS,
  COIN_TYPES,
  PIECE_IDS,
  STAKES,
  cellKey,
  type BossId,
  type Cell,
  type CharmId,
  type CoinType,
  type OfferKind,
  type PieceId,
  type SpecialCoinType,
  type Stakes,
  type TableKind,
  type TargetKind,
} from './types';

/** Números de diseño. Los valores reales viven en `src/config/tuning.ts`. */
export interface GameRules {
  readonly startingBag: Readonly<Partial<Record<CoinType, number>>>;
  readonly tipEveryCoins: number;
  readonly tipCapPerTable: number;
  readonly startingMultiplier: number;
  readonly toadPoints: number;
  readonly toadMultiplierFactor: number;
  readonly offersPerVisit: number;
  /** Tipos de oferta que siempre aparecen en cada visita, en este orden. */
  readonly guaranteedOfferKinds: readonly OfferKind[];
  /** Monedas que deben quedar en la bolsa tras comprar, para poder seguir jugando. */
  readonly minCoinsAfterPurchase: number;
  /** La cuenta: +1 moneda de interés por cada `interestEvery` monedas de cobre guardadas, hasta `interestCap`. */
  readonly interestEvery: number;
  readonly interestCap: number;
  /** Volver a sacar ofertas cuesta `rerollBaseCost` y sube `rerollCostStep` con cada uso en la misma visita. */
  readonly rerollBaseCost: number;
  readonly rerollCostStep: number;
}

export interface BoardTargetDefinition {
  readonly cell: Cell;
  readonly kind: Exclude<TargetKind, 'seesaw'>;
  readonly value: number;
}

export interface BoardLayout {
  readonly rows: number;
  readonly cols: number;
  readonly targets: readonly BoardTargetDefinition[];
}

export interface CoinOffer {
  readonly price: number;
  readonly packSize: number;
}

/**
 * Una pieza se coloca en una celda libre (agujero extra, balancín) o mejora un objetivo que ya existe
 * (aro dorado). La tienda y el agregado validan cada caso con su propia regla.
 */
export type PieceDefinition =
  | {
      readonly price: number;
      readonly placement: 'freeCell';
      readonly target: { readonly kind: 'hole' | 'seesaw'; readonly value: number };
    }
  | {
      readonly price: number;
      readonly placement: 'upgrade';
      readonly upgrade: { readonly factor: number; readonly kinds: readonly TargetKind[] };
    };

export interface CharmParams {
  readonly toadEye: { readonly multiplierBonus: number };
  readonly holyCard: { readonly returnsPerTable: number };
  readonly horseshoe: { readonly multiplierBonus: number };
  readonly ekeko: { readonly payoutBonus: number };
  readonly luckyCuy: { readonly every: number; readonly multiplierBonus: number };
  readonly pucaraBull: { readonly toadFactor: number };
  /** Cada tiro que sobra al ganar la mesa paga monedas en la cuenta, hasta un tope. */
  readonly cobradoraPurse: { readonly perThrowLeft: number; readonly cap: number };
  /** Todo en La Cantina cuesta menos, sin bajar de un mínimo. */
  readonly tiaScissors: { readonly discount: number; readonly minPrice: number };
  /** Cada "¡SAPO!" suma al multiplicador antes de multiplicarlo. */
  readonly cerrojoKey: { readonly multiplierBonus: number };
}

export type CharmDefinitions = { readonly [K in CharmId]: { readonly price: number; readonly params: CharmParams[K] } };

/**
 * Reglas de un jefe, declaradas como efectos. Un jefe puede combinar varias; las que no declara no actúan.
 */
export interface BossDefinition {
  /** La boca del sapo se cierra en los lanzamientos múltiplos de este número. */
  readonly mouthClosedEvery?: number;
  /** Monedas extra que se cobran de la bolsa por cada lanzamiento perdido. */
  readonly chargePerLostThrow?: number;
  /** Los objetivos de estos tipos pagan su valor multiplicado por `factor`. */
  readonly valueFactor?: { readonly kinds: readonly TargetKind[]; readonly factor: number };
}

/** Una mesa de la noche: a qué barrio pertenece, qué tamaño tiene, cuánto pide y cuánto paga. */
export interface TableDefinition {
  readonly barrio: number;
  readonly kind: TableKind;
  readonly target: number;
  /** Lanzamientos que permite la mesa. Si se acaban sin llegar al objetivo, se pierde. */
  readonly throws: number;
  /** Pago fijo de la cuenta al ganarla, en monedas de cobre. */
  readonly reward: number;
  readonly bossId: BossId | null;
}

/** Todo lo que el dominio necesita para jugar una partida. `src/config` lo arma a partir del contenido. */
export interface RunConfig {
  readonly rules: GameRules;
  readonly board: BoardLayout;
  readonly tables: readonly TableDefinition[];
  readonly coins: { readonly [K in SpecialCoinType]: CoinOffer };
  readonly pieces: { readonly [K in PieceId]: PieceDefinition };
  readonly charms: CharmDefinitions;
  readonly bosses: { readonly [K in BossId]: BossDefinition };
  /** Cábalas que pueden salir en La Cantina en esta partida (las de siempre más las desbloqueadas). */
  readonly shopCharms: readonly CharmId[];
  readonly stakes: Stakes;
}

const isPositive = (value: number): boolean => Number.isFinite(value) && value > 0;
const isNonNegativeInt = (value: number): boolean => Number.isInteger(value) && value >= 0;

/** Valida la configuración completa. Falla pronto y con un mensaje que dice qué número corregir. */
export const validateRunConfig = (config: RunConfig): RunConfig => {
  const { rules, board, tables } = config;

  for (const key of ['tipEveryCoins', 'startingMultiplier', 'interestEvery'] as const) {
    assertConfig(isPositive(rules[key]), `rules.${key} debe ser mayor que 0`);
  }
  for (const key of [
    'tipCapPerTable',
    'toadPoints',
    'offersPerVisit',
    'minCoinsAfterPurchase',
    'interestCap',
    'rerollBaseCost',
    'rerollCostStep',
  ] as const) {
    assertConfig(isNonNegativeInt(rules[key]), `rules.${key} debe ser un entero mayor o igual a 0`);
  }
  assertConfig(rules.toadMultiplierFactor >= 1, 'rules.toadMultiplierFactor debe ser al menos 1');
  assertConfig(
    rules.guaranteedOfferKinds.length <= rules.offersPerVisit,
    'Hay más tipos de oferta garantizados que ofertas por visita',
  );

  let startingCoins = 0;
  for (const type of COIN_TYPES) {
    const count = rules.startingBag[type] ?? 0;
    assertConfig(isNonNegativeInt(count), `rules.startingBag.${type} debe ser un entero mayor o igual a 0`);
    startingCoins += count;
  }
  assertConfig(startingCoins > 0, 'La bolsa inicial no puede estar vacía');

  assertConfig(isPositive(board.rows) && isPositive(board.cols), 'El tablero necesita filas y columnas');
  const seen = new Set<string>();
  let toads = 0;
  for (const target of board.targets) {
    const { row, col } = target.cell;
    assertConfig(
      Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 && row < board.rows && col < board.cols,
      `El objetivo en ${cellKey(target.cell)} está fuera del tablero`,
    );
    assertConfig(!seen.has(cellKey(target.cell)), `Hay dos objetivos en la celda ${cellKey(target.cell)}`);
    assertConfig(target.value >= 0, `El objetivo en ${cellKey(target.cell)} tiene un valor negativo`);
    seen.add(cellKey(target.cell));
    if (target.kind === 'toad') {
      toads += 1;
      assertConfig(
        target.value === rules.toadPoints,
        'El valor del sapo en el tablero debe coincidir con rules.toadPoints',
      );
    }
  }
  assertConfig(toads === 1, 'El tablero debe tener exactamente un sapo');

  assertConfig(tables.length > 0, 'La partida necesita al menos una mesa');
  let previousTarget = 0;
  let previousBarrio = 1;
  tables.forEach((table, index) => {
    const label = `tables[${index}]`;
    if (table.bossId !== null) {
      assertConfig(BOSS_IDS.includes(table.bossId), `Jefe desconocido: ${table.bossId}`);
    }
    assertConfig((table.kind === 'boss') === (table.bossId !== null), `${label}: solo las mesas de jefe tienen jefe`);
    assertConfig(isPositive(table.target), `${label}.target debe ser mayor que 0`);
    assertConfig(table.target > previousTarget, `${label}.target debe ser mayor que el de la mesa anterior`);
    assertConfig(isNonNegativeInt(table.reward), `${label}.reward debe ser un entero mayor o igual a 0`);
    assertConfig(Number.isInteger(table.throws) && table.throws > 0, `${label}.throws debe ser un entero mayor que 0`);
    assertConfig(
      Number.isInteger(table.barrio) && table.barrio >= previousBarrio && table.barrio <= previousBarrio + 1,
      `${label}.barrio debe seguir el orden de los barrios`,
    );
    previousTarget = table.target;
    previousBarrio = table.barrio;
  });
  for (const id of BOSS_IDS) {
    const boss = config.bosses[id];
    if (boss.mouthClosedEvery !== undefined) {
      assertConfig(
        Number.isInteger(boss.mouthClosedEvery) && boss.mouthClosedEvery > 0,
        `bosses.${id}.mouthClosedEvery debe ser un entero mayor que 0`,
      );
    }
    if (boss.chargePerLostThrow !== undefined) {
      assertConfig(isNonNegativeInt(boss.chargePerLostThrow), `bosses.${id}.chargePerLostThrow inválido`);
    }
    if (boss.valueFactor !== undefined) {
      assertConfig(
        boss.valueFactor.factor >= 0 && boss.valueFactor.kinds.length > 0,
        `bosses.${id}.valueFactor inválido`,
      );
    }
  }
  for (const [type, offer] of Object.entries(config.coins)) {
    assertConfig(isNonNegativeInt(offer.price) && isPositive(offer.packSize), `Precio o paquete inválido para ${type}`);
  }
  for (const id of PIECE_IDS) {
    const piece = config.pieces[id];
    assertConfig(isNonNegativeInt(piece.price), `Precio inválido para la pieza ${id}`);
    if (piece.placement === 'freeCell') {
      assertConfig(piece.target.value >= 0, `Pieza inválida: ${id}`);
    } else {
      assertConfig(piece.upgrade.factor > 1 && piece.upgrade.kinds.length > 0, `Mejora inválida: ${id}`);
    }
  }
  for (const id of CHARM_IDS) {
    assertConfig(isNonNegativeInt(config.charms[id].price), `Precio inválido para la cábala ${id}`);
  }
  assertConfig(
    config.shopCharms.every((id) => CHARM_IDS.includes(id)) &&
      new Set(config.shopCharms).size === config.shopCharms.length,
    'shopCharms solo puede tener cábalas conocidas y sin repetir',
  );
  assertConfig(STAKES.includes(config.stakes), `Apuesta desconocida: ${config.stakes}`);
  const { discount, minPrice } = config.charms.tiaScissors.params;
  assertConfig(isNonNegativeInt(discount) && minPrice >= 1, 'La tijera no puede dejar nada gratis');
  return config;
};

/**
 * La "Noche brava": la misma noche con objetivos más altos. Los objetivos se redondean a 50 para que se lean
 * fácil y siguen creciendo mesa a mesa.
 */
export const withStakes = (config: RunConfig, stakes: Stakes, targetFactor: number): RunConfig => {
  if (stakes === 'normal') return { ...config, stakes };
  assertConfig(targetFactor > 1, 'La Noche brava tiene que subir los objetivos');
  return validateRunConfig({
    ...config,
    stakes,
    tables: config.tables.map((table) => ({ ...table, target: Math.round((table.target * targetFactor) / 50) * 50 })),
  });
};
