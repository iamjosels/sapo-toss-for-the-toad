import { BARRIOS, BOSSES, CHARMS, COINS, PIECES, TABLE_KIND_LABEL } from '../../config';
import { CHARM_TRIGGER_LABEL, DEFEAT_ADVICE, KEEPER } from '../../config/cantina';
import { MEDAL_RULES, MEDALS, RANKS } from '../../config/medals';
import { BRAVA_MOODS, BRAVA_TAGLINES } from '../../config/brava';
import { MOODS } from '../../config/scene';
import { awardMedals, rankFor } from '../../domain/medals';
import type { OfferSnapshot, RunSnapshot, TableRecord } from '../../domain/snapshots';
import {
  COIN_TYPES,
  type Stakes,
  type BossId,
  type CharmId,
  type OfferItem,
  type PlacedTarget,
  type UnlockId,
} from '../../domain/types';
import { textRuns } from './textRuns';
import { UnlockMapper } from './UnlockMapper';
import type {
  BagSlotDTO,
  BarrioCardDTO,
  BoardCellDTO,
  BossBadgeDTO,
  BossIntroDTO,
  CantinaDTO,
  CharmDTO,
  HudDTO,
  NextTableDTO,
  OfferDTO,
  PayoutLineDTO,
  ReceiptDTO,
  ReceiptLineDTO,
  RouteStopDTO,
  RunSummaryDTO,
  TableLabelDTO,
} from '../dto/GameDTO';

// ---------------------------------------------------------------- piezas comunes

export { textRuns } from './textRuns';

/** El mismo texto sin las marcas de resaltado. */
export const plainText = (text: string): string => text.replace(/[{}]/g, '');

const barrioName = (barrio: number): string => BARRIOS[barrio - 1]?.name ?? `Barrio ${barrio}`;

const bagSlots = (run: RunSnapshot): BagSlotDTO[] =>
  COIN_TYPES.filter((type) => run.bag.contents[type] > 0 || type === 'copper').map((type) => ({
    type,
    symbol: COINS[type].symbol,
    name: COINS[type].name,
    count: run.bag.contents[type],
    selected: run.bag.selected === type,
  }));

const charmDTO = (id: CharmId): CharmDTO => ({
  id,
  name: CHARMS[id].name,
  description: plainText(CHARMS[id].description),
  trigger: CHARM_TRIGGER_LABEL[CHARMS[id].trigger],
});

const bossBadge = (id: BossId | null): BossBadgeDTO | null =>
  id ? { id, name: BOSSES[id].name, rule: BOSSES[id].rule } : null;

/** Lo que paga un objetivo en la mesa actual, con la regla del jefe aplicada. */
const paidValue = (run: RunSnapshot, target: PlacedTarget): number => {
  const factor = run.table.boss?.valueFactor;
  return factor && factor.kinds.includes(target.kind) ? Math.round(target.value * factor.factor) : target.value;
};

const toadFactor = (run: RunSnapshot): number =>
  run.charms.includes('pucaraBull') ? CHARMS.pucaraBull.params.toadFactor : 2;

// ---------------------------------------------------------------- mesa

/** Del snapshot del dominio a lo que muestra el HUD de la mesa. */
export const HudMapper = {
  toDTO(run: RunSnapshot): HudDTO {
    const { table } = run;
    const boss = table.boss ? BOSSES[table.boss.id] : null;
    return {
      barrio: barrioName(table.barrio),
      tableKind: run.stakes === 'brava' ? `Brava · ${TABLE_KIND_LABEL[table.kind]}` : TABLE_KIND_LABEL[table.kind],
      tableLabel: `${table.number} de ${table.total}`,
      score: table.score,
      target: table.target,
      progress: Math.min(1, table.score / table.target),
      multiplier: `×${table.multiplier}`,
      multiplierHot: table.multiplier > 1,
      throwsLeft: table.throwsLeft,
      throwsAllowed: table.throwsAllowed,
      bag: bagSlots(run),
      bagTotal: run.bag.total,
      selected: {
        type: run.bag.selected,
        symbol: COINS[run.bag.selected].symbol,
        name: COINS[run.bag.selected].name,
        description: plainText(COINS[run.bag.selected].description),
      },
      tip: `Propina ${table.tipGiven}/${table.tipCap}`,
      charms: run.charms.map(charmDTO),
      boss: bossBadge(table.boss?.id ?? null),
      bossWarning: boss && table.boss?.mouthClosedNext && run.phase === 'playing' ? boss.warning : null,
    };
  },
};

/** Etiquetas de valor sobre la mesa 3D, con la rebaja del jefe y el aro dorado a la vista. */
export const TableLabelMapper = {
  toDTO(run: RunSnapshot): TableLabelDTO[] {
    return run.board.targets.map((target) => {
      const value = paidValue(run, target);
      return {
        row: target.cell.row,
        col: target.cell.col,
        kind: target.kind,
        text: target.kind === 'toad' ? `${value} ×${toadFactor(run)}` : String(value),
        purchased: target.purchased,
        golden: target.golden,
        rebated: value < target.value,
      };
    });
  },
};

// ---------------------------------------------------------------- La Cantina

const offerContent = (
  item: OfferItem,
): Pick<OfferDTO, 'kindLabel' | 'name' | 'art' | 'effect' | 'when' | 'placement'> => {
  switch (item.kind) {
    case 'coin': {
      const coin = COINS[item.coinType];
      return {
        kindLabel: 'Ficha',
        name: coin.name,
        art: { kind: 'coin', coinType: item.coinType, quantity: item.quantity },
        effect: textRuns(coin.description),
        when: item.quantity === 1 ? '1 ficha para tu bolsa' : `${item.quantity} fichas para tu bolsa`,
        placement: 'none',
      };
    }
    case 'piece': {
      const piece = PIECES[item.pieceId];
      const upgrade = piece.placement === 'upgrade';
      return {
        kindLabel: 'Pieza',
        name: piece.name,
        art: {
          kind: 'piece',
          pieceId: item.pieceId,
          art: upgrade ? 'goldHole' : piece.target.kind,
        },
        effect: textRuns(piece.description),
        when: upgrade ? 'Mejora un agujero de tu mesa' : 'Se coloca en tu mesa',
        placement: upgrade ? 'upgrade' : 'freeCell',
      };
    }
    case 'charm': {
      const charm = CHARMS[item.charmId];
      return {
        kindLabel: 'Cábala',
        name: charm.name,
        art: { kind: 'charm', charmId: item.charmId },
        effect: textRuns(charm.description),
        when: CHARM_TRIGGER_LABEL[charm.trigger],
        placement: 'none',
      };
    }
  }
};

const offerDTO = (offer: OfferSnapshot, run: RunSnapshot): OfferDTO => {
  const missing = Math.max(0, offer.price - run.bag.copper);
  const gained = offer.item.kind === 'coin' ? offer.item.quantity : 0;
  return {
    id: offer.id,
    kind: offer.item.kind,
    price: offer.price,
    sold: offer.sold,
    affordable: offer.funds === 'ok',
    missing,
    blockedReason:
      offer.funds === 'notEnoughCopper'
        ? `Te faltan ${missing}`
        : offer.funds === 'mustKeepCoin'
          ? 'Te quedas sin tiros'
          : null,
    coinsAfter: run.bag.total - offer.price + gained,
    ...offerContent(offer.item),
  };
};

const cellLabel = (target: PlacedTarget): string => (target.kind === 'toad' ? 'SAPO' : String(target.value));

const UPGRADABLE_KINDS: readonly string[] =
  PIECES.goldRing.placement === 'upgrade' ? PIECES.goldRing.upgrade.kinds : ['hole'];

/** Grilla de 5 × 5 para colocar piezas. Las celdas detrás del sapo se marcan como tapadas. */
const boardCells = (run: RunSnapshot): BoardCellDTO[] => {
  const cells: BoardCellDTO[] = [];
  for (let row = 0; row < run.board.rows; row++) {
    for (let col = 0; col < run.board.cols; col++) {
      const target = run.board.targets.find((t) => t.cell.row === row && t.cell.col === col);
      const blocked = run.board.blocked.some((c) => c.row === row && c.col === col);
      cells.push({
        row,
        col,
        kind: target?.kind ?? null,
        label: target ? cellLabel(target) : '',
        free: !target && !blocked,
        golden: target?.golden ?? false,
        upgradable: target !== undefined && UPGRADABLE_KINDS.includes(target.kind) && !target.golden,
        shadowed: blocked,
      });
    }
  }
  return cells;
};

const nextTable = (run: RunSnapshot): NextTableDTO => {
  const index = run.table.number;
  const definition = run.night[index];
  if (!definition) {
    return { title: 'Final', barrio: '', kind: '', target: 0, throws: 0, boss: null };
  }
  return {
    title: `Mesa ${index + 1}`,
    barrio: barrioName(definition.barrio),
    kind: TABLE_KIND_LABEL[definition.kind],
    target: definition.target,
    throws: definition.throws,
    boss: bossBadge(definition.bossId),
  };
};

export const CantinaMapper = {
  toDTO(run: RunSnapshot): CantinaDTO {
    const next = nextTable(run);
    const nextIsBoss = next.boss !== null;
    const unsold = run.offers.some((offer) => !offer.sold);
    return {
      visit: run.shopVisits,
      copper: run.bag.copper,
      bagTotal: run.bag.total,
      bag: bagSlots(run),
      offers: run.offers.map((offer) => offerDTO(offer, run)),
      board: boardCells(run),
      next,
      nextLabel: nextIsBoss ? `Enfrentar a ${next.boss?.name ?? 'el jefe'}` : `Ir a la ${next.title.toLowerCase()}`,
      nextIsBoss,
      charms: run.charms.map(charmDTO),
      reroll: {
        cost: run.rerollCost,
        affordable: run.rerollFunds === 'ok',
        available: unsold,
      },
      keeper: {
        enter: keeperGreeting(run.stakes === 'brava' ? KEEPER.bravaEnter : KEEPER.enter, nextIsBoss, run.shopVisits),
        buy: KEEPER.buy,
        poor: KEEPER.poor,
        reroll: KEEPER.reroll,
      },
    };
  },
};

// ---------------------------------------------------------------- la cuenta

export const ReceiptMapper = {
  toDTO(run: RunSnapshot): ReceiptDTO {
    const { table } = run;
    const payout = run.pendingPayout ?? run.lastPayout ?? { reward: 0, interest: 0, charmBonus: 0, total: 0 };
    const stats: ReceiptLineDTO[] = [
      { label: 'Aciertos', detail: `de ${table.throwsMade} tiros`, value: String(table.captures) },
      {
        label: '"¡SAPO!"',
        detail: table.sapos > 0 ? 'el multiplicador se duplicó' : 'ninguno esta vez',
        value: String(table.sapos),
        emphasis: table.sapos > 0 ? 'sapo' : 'muted',
      },
      { label: 'Mejor tiro', detail: '', value: String(table.bestThrow), emphasis: 'gold' },
      { label: 'Tiros que sobraron', detail: `de ${table.throwsAllowed}`, value: String(table.throwsLeft) },
      { label: 'Propina', detail: 'monedas extra por acertar', value: `+${table.tipGiven}` },
    ];
    const lines: PayoutLineDTO[] = [
      { label: 'Pago de la mesa', detail: TABLE_KIND_LABEL[table.kind].toLowerCase(), amount: payout.reward },
      {
        label: 'Interés',
        detail: `+1 por cada 5 de cobre (tenías ${run.bag.copper})`,
        amount: payout.interest,
      },
    ];
    if (payout.charmBonus > 0) {
      const ekeko = run.charms.includes('ekeko');
      lines.push({ label: ekeko ? 'Ekeko' : 'Cábalas', detail: 'bono de cábalas', amount: payout.charmBonus });
    }
    return {
      title:
        table.kind === 'boss'
          ? `¡${BOSSES[table.boss?.id ?? 'donCerrojo'].name.toUpperCase()} VENCIDO!`
          : '¡MESA SUPERADA!',
      tableLabel: `Mesa ${table.number} de ${table.total} · ${TABLE_KIND_LABEL[table.kind]}`,
      barrio: barrioName(table.barrio),
      score: table.score,
      target: table.target,
      overflow: Math.max(0, table.score - table.target),
      stats,
      payout: lines,
      payoutTotal: payout.total,
      copperBefore: run.bag.copper,
      copperAfter: run.bag.copper + (run.pendingPayout ? payout.total : 0),
      continueLabel: table.isLast ? 'Ver la noche completa' : 'Cobrar e ir a La Cantina',
      isLast: table.isLast,
    };
  },
};

// ---------------------------------------------------------------- final

const routeOf = (run: RunSnapshot): RouteStopDTO[] =>
  run.night.map((definition, index) => {
    const record: TableRecord | undefined = run.history[index];
    return {
      number: index + 1,
      barrio: definition.barrio,
      barrioName: barrioName(definition.barrio),
      kind: TABLE_KIND_LABEL[definition.kind],
      target: definition.target,
      score: record ? record.score : null,
      state: record ? (record.cleared ? 'cleared' : 'lost') : 'unplayed',
      bossId: definition.bossId,
    };
  });

const adviceFor = (run: RunSnapshot): string | null => {
  if (run.phase === 'won') return null;
  const last = run.history.at(-1);
  const bossId = last?.bossId;
  if (bossId) return DEFEAT_ADVICE[bossId];
  return last?.lossReason ? DEFEAT_ADVICE[last.lossReason] : null;
};

export interface RecordInfo {
  readonly best: number;
  readonly previous: number;
  readonly isNewBest: boolean;
}

export const RunSummaryMapper = {
  toDTO(run: RunSnapshot, record: RecordInfo, unlocked: readonly UnlockId[] = []): RunSummaryDTO {
    const won = run.phase === 'won';
    const last = run.history.at(-1);
    const missing = last && !last.cleared ? Math.max(0, last.target - last.score) : 0;
    return {
      won,
      title: won
        ? '¡GANASTE LA NOCHE!'
        : last?.lossReason === 'outOfThrows'
          ? 'SE ACABARON LOS TIROS'
          : 'SE ACABÓ LA BOLSA',
      subtitle: won
        ? 'Le ganaste a Don Cerrojo en su propia cantina.'
        : `Mesa ${run.table.number} en ${barrioName(run.table.barrio)}. Te faltaron ${missing} puntos.`,
      totalScore: run.stats.totalScore,
      stats: [
        {
          label: 'Mesas ganadas',
          value: run.history.filter((table) => table.cleared).length,
          suffix: ` de ${run.night.length}`,
        },
        { label: 'Aciertos', value: run.stats.captures, suffix: ` de ${run.stats.throws} tiros` },
        { label: '"¡SAPO!"', value: run.stats.sapos },
        { label: 'Mejor tiro', value: run.stats.bestThrow },
        { label: 'Mayor multiplicador', value: run.stats.bestMultiplier, suffix: '×' },
        { label: 'Cobre ganado en cuentas', value: run.stats.payoutsEarned },
      ],
      route: routeOf(run),
      medals: awardMedals(run, MEDAL_RULES).map((id) => ({ ...MEDALS[id] })),
      rank: rankFor(run.stats.totalScore, RANKS).name,
      record,
      advice: adviceFor(run),
      seed: run.seed,
      unlocked: UnlockMapper.toCards(unlocked),
      stakesLabel: run.stakes === 'brava' ? 'Noche brava' : null,
    };
  },
};

/** Saludo de Doña Chela: el último de la lista se guarda para antes del jefe; los demás rotan por visita. */
const keeperGreeting = (lines: readonly string[], beforeBoss: boolean, visits: number): string =>
  beforeBoss ? (lines[lines.length - 1] ?? '') : (lines[(visits - 1) % (lines.length - 1)] ?? '');

/**
 * Tarjeta del barrio: solo en la primera mesa de cada barrio, cuando cambia la fase de la noche. Las demás mesas
 * entran directo para no frenar el ritmo.
 */
export const BarrioCardMapper = {
  toDTO(run: RunSnapshot): BarrioCardDTO | null {
    const first = run.night.find((plan) => plan.barrio === run.table.barrio);
    if (!first || first.number !== run.table.number) return null;
    const barrio = BARRIOS[run.table.barrio - 1];
    const brava = run.stakes === 'brava';
    const mood = barrio ? (brava ? BRAVA_MOODS : MOODS)[barrio.mood] : undefined;
    if (!barrio || !mood) return null;
    return {
      number: barrio.number,
      brava,
      kicker: brava
        ? `Noche brava · barrio ${barrio.number} de ${BARRIOS.length}`
        : `Barrio ${barrio.number} de ${BARRIOS.length}`,
      name: barrio.name,
      time: mood.time,
      tagline: (brava ? BRAVA_TAGLINES[barrio.mood] : undefined) ?? barrio.tagline,
      accent: mood.accent,
    };
  },

  /** Color de acento de un barrio para la interfaz; la Noche brava tiene los suyos. */
  accentOf(barrio: number, stakes: Stakes = 'normal'): string | null {
    const mood = (stakes === 'brava' ? BRAVA_MOODS : MOODS)[BARRIOS[barrio - 1]?.mood ?? -1];
    return mood?.accent ?? null;
  },
};

export const BossIntroMapper = {
  toDTO(run: RunSnapshot): BossIntroDTO | null {
    const bossId = run.table.boss?.id;
    if (!bossId) return null;
    const boss = BOSSES[bossId];
    return {
      id: bossId,
      name: boss.name,
      tagline: boss.tagline,
      rule: boss.rule,
      tableLabel: `Mesa ${run.table.number} · ${barrioName(run.table.barrio)}`,
      target: run.table.target,
      throws: run.table.throwsAllowed,
    };
  },
};
