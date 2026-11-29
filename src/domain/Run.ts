import { Bag } from './Bag';
import { Board } from './Board';
import { createBoss, valueWithoutBoss, type BossRule } from './Boss';
import { CHARM_BEHAVIORS, type CharmContext, type CharmEffect, type CharmHook } from './charms';
import { validateRunConfig, type RunConfig, type TableDefinition } from './config';
import { DomainError } from './errors';
import type { DomainEvent } from './events';
import { deriveSeed, type RandomSource } from './random';
import {
  computePayout,
  isTableWon,
  rerollCost,
  scoreCapture,
  tableLossReason,
  tipFor,
  type Payout,
  type TableLossReason,
} from './rules';
import { generateOffers, priceOf } from './shop';
import type { PurchaseFunds, RunPhase, RunSnapshot, RunStats, TableRecord, ThrowResult } from './snapshots';
import {
  cellKey,
  type Cell,
  type CharmId,
  type CoinOutcome,
  type CoinType,
  type PlacedTarget,
  type ShopOffer,
  type ThrowReport,
  type ThrowTicket,
} from './types';

interface TableProgress {
  readonly number: number;
  readonly definition: TableDefinition;
  readonly boss: BossRule | null;
  score: number;
  multiplier: number;
  bestMultiplier: number;
  throwsMade: number;
  tipGiven: number;
  captures: number;
  sapos: number;
  coinsLost: number;
  bestThrow: number;
  charmUses: Partial<Record<CharmId, number>>;
}

type MutableStats = { -readonly [K in keyof RunStats]: RunStats[K] };

/**
 * Agregado raíz de una partida. Toda regla de ¡SAPO! pasa por aquí: los casos de uso solo le dan órdenes
 * y publican los eventos que acumula. Nada de física, render ni DOM.
 */
export class Run {
  private phase: RunPhase = 'playing';
  private tableIndex = 0;
  private table!: TableProgress;
  private inFlight: ThrowTicket | null = null;
  private offers: ShopOffer[] = [];
  private shopVisits = 0;
  private rerollsThisVisit = 0;
  private throwCounter = 0;
  private readonly charms: CharmId[] = [];
  private readonly history: TableRecord[] = [];
  private lastPayout: Payout | null = null;
  private readonly stats: MutableStats = {
    totalScore: 0,
    throws: 0,
    captures: 0,
    sapos: 0,
    coinsLost: 0,
    tipsEarned: 0,
    bestThrow: 0,
    bestMultiplier: 1,
    coinsCharged: 0,
    payoutsEarned: 0,
    coinsSpent: 0,
    purchases: 0,
    rerolls: 0,
  };
  private pending: DomainEvent[] = [];

  private constructor(
    private readonly config: RunConfig,
    readonly seed: number,
    private readonly bag: Bag,
    private readonly board: Board,
  ) {}

  static start(config: RunConfig, seed: number): Run {
    validateRunConfig(config);
    if (!Number.isInteger(seed) || seed < 0)
      throw new DomainError('INVALID_CONFIG', 'La semilla debe ser un entero >= 0');
    const run = new Run(config, seed >>> 0, new Bag(config.rules.startingBag), Board.fromLayout(config.board));
    run.stats.bestMultiplier = config.rules.startingMultiplier;
    run.record({ type: 'RunStarted', seed: run.seed, tables: config.tables.length });
    run.startTable();
    return run;
  }

  // ---------------------------------------------------------------- comandos de la mesa

  selectCoin(type: CoinType): void {
    this.requireIdleAtTable();
    this.bag.select(type);
    this.record({ type: 'CoinSelected', coinType: type });
  }

  cycleCoin(direction: 1 | -1 = 1): CoinType {
    this.requireIdleAtTable();
    const before = this.bag.selectedType;
    const after = this.bag.cycle(direction);
    if (after !== before) this.record({ type: 'CoinSelected', coinType: after });
    return after;
  }

  /** Saca la ficha seleccionada de la bolsa. La ficha misma es el costo del lanzamiento. */
  beginThrow(): ThrowTicket {
    this.requireIdleAtTable();
    if (this.table.throwsMade >= this.table.definition.throws) {
      throw new DomainError('INVALID_PHASE', 'No quedan lanzamientos en esta mesa');
    }
    const coinType = this.bag.take();
    this.table.throwsMade += 1;
    this.throwCounter += 1;
    this.stats.throws += 1;
    const throwNumber = this.table.throwsMade;
    const ticket: ThrowTicket = {
      id: `t${this.throwCounter}`,
      coinType,
      throwNumber,
      mouthClosed: this.table.boss?.isMouthClosedOn(throwNumber) ?? false,
    };
    this.inFlight = ticket;
    this.record({ type: 'ThrowStarted', ticket });
    return ticket;
  }

  /** Aplica las reglas al informe de la física. Es la única forma de que cambien los puntos. */
  resolveThrow(report: ThrowReport): ThrowResult {
    this.requirePhase('playing');
    const ticket = this.inFlight;
    if (!ticket) throw new DomainError('NO_THROW_IN_PROGRESS', 'No hay ninguna moneda en vuelo');
    if (report.throwId !== ticket.id) {
      throw new DomainError(
        'UNKNOWN_THROW',
        `El informe es del lanzamiento ${report.throwId} y en vuelo está ${ticket.id}`,
      );
    }
    const outcomes = this.normalizeOutcomes(ticket, report.outcomes);

    const captures = outcomes.flatMap((outcome) =>
      outcome.kind === 'captured' ? [{ outcome, target: this.board.targetAt(outcome.cell) as PlacedTarget }] : [],
    );
    const enteredToad = captures.some(({ target }) => target.kind === 'toad');
    const triggered: CharmId[] = [];

    if (report.toadTouched && !enteredToad) {
      for (const effect of this.fireCharms('onToadTouched', ticket.id, triggered)) {
        if (effect.multiplierBonus) this.changeMultiplier(this.table.multiplier + effect.multiplierBonus);
      }
    }

    let points = 0;
    for (const { outcome, target } of captures) {
      let toadFactor = this.config.rules.toadMultiplierFactor;
      if (target.kind === 'toad') {
        for (const effect of this.fireCharms('onSapo', ticket.id, triggered)) {
          if (effect.toadFactor) toadFactor = Math.max(toadFactor, effect.toadFactor);
          // La suma va antes del puntaje y de multiplicar: la Llave hace que el "¡SAPO!" valga más y crezca más.
          if (effect.multiplierBonus) this.changeMultiplier(this.table.multiplier + effect.multiplierBonus);
        }
      }
      const value = this.valueOf(target);
      const score = scoreCapture(target, value, this.table.multiplier, toadFactor);
      points += score.points;
      this.table.score += score.points;
      this.table.captures += 1;
      this.stats.totalScore += score.points;
      this.stats.captures += 1;
      this.record({
        type: 'CoinCaptured',
        throwId: ticket.id,
        cell: { ...outcome.cell },
        targetKind: target.kind,
        part: outcome.part,
        points: score.points,
        multiplier: this.table.multiplier,
        tableScore: this.table.score,
      });
      if (target.kind === 'toad') {
        this.stats.sapos += 1;
        this.table.sapos += 1;
        this.record({ type: 'ToadSapo', throwId: ticket.id, points: score.points, multiplier: score.multiplierAfter });
      }
      if (score.multiplierAfter !== this.table.multiplier) this.changeMultiplier(score.multiplierAfter);
      for (const effect of this.fireCharms('onCoinCaptured', ticket.id, triggered)) {
        if (effect.multiplierBonus) this.changeMultiplier(this.table.multiplier + effect.multiplierBonus);
      }
    }

    for (const outcome of outcomes) {
      if (outcome.kind === 'lost') {
        this.record({ type: 'CoinLost', throwId: ticket.id, reason: outcome.reason, part: outcome.part });
      }
    }

    const captured = captures.length > 0;
    let tip = 0;
    let coinReturned = false;
    if (captured) {
      this.bag.add(ticket.coinType);
      coinReturned = true;
      tip = tipFor(this.bag.total, this.table.tipGiven, this.config.rules);
      if (tip > 0) {
        this.bag.add('copper', tip);
        this.table.tipGiven += tip;
        this.stats.tipsEarned += tip;
        this.record({ type: 'TipGranted', amount: tip, tipGivenThisTable: this.table.tipGiven });
      }
    } else {
      this.stats.coinsLost += 1;
      this.table.coinsLost += 1;
      for (const effect of this.fireCharms('onCoinLost', ticket.id, triggered)) {
        if (effect.returnCoin && !coinReturned) {
          this.bag.add(ticket.coinType);
          coinReturned = true;
          this.record({ type: 'CoinReturned', throwId: ticket.id, coinType: ticket.coinType });
        }
      }
      // La Cobradora cobra por cada lanzamiento perdido de verdad (si una cábala devolvió la moneda, no cobra).
      const charge = this.table.boss?.chargePerLostThrow ?? 0;
      if (!coinReturned && charge > 0) {
        const amount = this.bag.charge(charge);
        if (amount > 0) {
          this.stats.coinsCharged += amount;
          this.record({ type: 'CoinCharged', throwId: ticket.id, amount, bagLeft: this.bag.total });
        }
      }
    }

    this.stats.bestThrow = Math.max(this.stats.bestThrow, points);
    this.table.bestThrow = Math.max(this.table.bestThrow, points);
    this.inFlight = null;
    this.evaluateTable();

    return {
      throwId: ticket.id,
      points,
      captured,
      sapo: enteredToad,
      tip,
      coinReturned,
      charmsTriggered: triggered,
      phase: this.phase,
    };
  }

  // ---------------------------------------------------------------- entre mesas

  /**
   * Cierra la mesa ganada: cobra la cuenta y abre La Cantina o, si era la última, termina la partida en
   * victoria. La cuenta se cobra también en la última mesa, para que la boleta final sea completa.
   */
  completeTable(rng: RandomSource): void {
    this.requirePhase('tableCleared');
    const payout = this.payoutFor();
    if (payout.total > 0) this.bag.add('copper', payout.total);
    for (const charmId of this.payoutCharms().charmIds) {
      this.table.charmUses[charmId] = (this.table.charmUses[charmId] ?? 0) + 1;
      this.record({ type: 'CharmTriggered', charmId, throwId: '' });
    }
    this.stats.payoutsEarned += payout.total;
    this.lastPayout = payout;
    this.record({ type: 'TablePaid', table: this.table.number, ...payout });
    if (this.isLastTable()) {
      this.phase = 'won';
      this.record({ type: 'RunWon', stats: { ...this.stats } });
      return;
    }
    this.shopVisits += 1;
    this.rerollsThisVisit = 0;
    this.offers = this.priced(generateOffers(this.config, this.charms, rng, this.shopVisits));
    this.phase = 'shopping';
    this.record({ type: 'ShopOpened', visit: this.shopVisits, offers: this.offers.map((offer) => ({ ...offer })) });
  }

  /** Semilla de las ofertas de la próxima visita. Depende solo de la semilla de la partida y del número de visita. */
  nextShopSeed(): number {
    return deriveSeed(this.seed, this.shopVisits + 1);
  }

  /** Semilla de la próxima tanda al volver a sacar en esta visita. */
  nextRerollSeed(): number {
    return deriveSeed(this.seed, 1000 + this.shopVisits * 50 + this.rerollsThisVisit + 1);
  }

  /**
   * Compra una oferta. Si es una pieza, la coloca o aplica en `cell` en la misma operación: nunca queda una
   * pieza pagada sin usar. Se valida todo antes de cobrar, así un error no deja el estado a medias.
   */
  purchase(offerId: string, cell?: Cell): ShopOffer {
    this.requirePhase('shopping');
    const index = this.offers.findIndex((offer) => offer.id === offerId);
    const offer = this.offers[index];
    if (!offer) throw new DomainError('OFFER_NOT_FOUND', `No existe la oferta ${offerId}`);
    if (offer.sold) throw new DomainError('OFFER_ALREADY_BOUGHT', 'Esa oferta ya se compró');

    const { item } = offer;
    if (item.kind === 'charm' && this.charms.includes(item.charmId)) {
      throw new DomainError('ALREADY_OWNED', 'Ya tienes esa cábala');
    }
    if (item.kind === 'piece') {
      if (!cell) throw new DomainError('CELL_REQUIRED', 'Elige una celda para la pieza');
      const piece = this.config.pieces[item.pieceId];
      if (piece.placement === 'freeCell') this.board.validatePlacement(cell);
      else this.board.validateUpgrade(cell, piece.upgrade.kinds);
    }
    this.requireFunds(this.fundsForOffer(offer), offer.price);

    this.bag.spend(offer.price);
    this.stats.coinsSpent += offer.price;
    this.stats.purchases += 1;
    switch (item.kind) {
      case 'coin':
        this.bag.add(item.coinType, item.quantity);
        break;
      case 'charm':
        this.charms.push(item.charmId);
        break;
      case 'piece': {
        const piece = this.config.pieces[item.pieceId];
        if (piece.placement === 'freeCell') {
          const placed = this.board.place(cell as Cell, piece.target, item.pieceId);
          this.record({ type: 'PiecePlaced', target: placed });
        } else {
          const from = (this.board.targetAt(cell as Cell) as PlacedTarget).value;
          const upgraded = this.board.upgrade(cell as Cell, piece.upgrade.factor, piece.upgrade.kinds);
          this.record({ type: 'TargetUpgraded', target: upgraded, from });
        }
        break;
      }
    }
    const sold: ShopOffer = { ...offer, sold: true };
    this.offers[index] = sold;
    // Una cábala de descuento rebaja al instante lo que queda en el mostrador.
    if (item.kind === 'charm') this.offers = this.priced(this.offers);
    this.record({ type: 'OfferPurchased', offer: sold, copperLeft: this.bag.copper });
    return sold;
  }

  /**
   * Volver a sacar: cambia las ofertas que no se vendieron por otras nuevas. El precio sube con cada uso en la
   * misma visita. Las vendidas se quedan en el mostrador.
   */
  rerollOffers(rng: RandomSource): ShopOffer[] {
    this.requirePhase('shopping');
    const cost = rerollCost(this.rerollsThisVisit, this.config.rules);
    this.requireFunds(this.fundsFor(cost, 0), cost);
    const unsold = this.offers.filter((offer) => !offer.sold);
    if (unsold.length === 0) throw new DomainError('OFFER_NOT_FOUND', 'No quedan ofertas para cambiar');

    this.bag.spend(cost);
    this.stats.coinsSpent += cost;
    this.stats.rerolls += 1;
    this.rerollsThisVisit += 1;
    const fresh = generateOffers(this.config, this.charms, rng, this.shopVisits, {
      count: unsold.length,
      idPrefix: `v${this.shopVisits}-r${this.rerollsThisVisit}`,
      exclude: unsold.map((offer) => offer.item),
    });
    let next = 0;
    this.offers = this.priced(this.offers.map((offer) => (offer.sold ? offer : (fresh[next++] ?? offer))));
    this.record({
      type: 'OffersRerolled',
      visit: this.shopVisits,
      cost,
      offers: this.offers.map((offer) => ({ ...offer })),
    });
    return this.offers.map((offer) => ({ ...offer }));
  }

  continueToNextTable(): void {
    this.requirePhase('shopping');
    this.tableIndex += 1;
    this.offers = [];
    this.phase = 'playing';
    this.startTable();
  }

  // ---------------------------------------------------------------- lectura

  snapshot(): RunSnapshot {
    const boss = this.table.boss;
    const bossDefinition = boss ? this.config.bosses[boss.id] : null;
    const definition = this.table.definition;
    return {
      seed: this.seed,
      phase: this.phase,
      table: {
        number: this.table.number,
        total: this.config.tables.length,
        barrio: definition.barrio,
        barrioTotal: this.config.tables[this.config.tables.length - 1]?.barrio ?? 1,
        kind: definition.kind,
        reward: definition.reward,
        target: definition.target,
        score: this.table.score,
        multiplier: this.table.multiplier,
        throwsMade: this.table.throwsMade,
        throwsAllowed: definition.throws,
        throwsLeft: Math.max(0, definition.throws - this.table.throwsMade),
        tipGiven: this.table.tipGiven,
        tipCap: this.config.rules.tipCapPerTable,
        captures: this.table.captures,
        sapos: this.table.sapos,
        bestThrow: this.table.bestThrow,
        boss:
          boss && bossDefinition
            ? {
                id: boss.id,
                mouthClosedEvery: bossDefinition.mouthClosedEvery ?? null,
                mouthClosedNext: boss.willCloseNext(this.table.throwsMade),
                chargePerLostThrow: boss.chargePerLostThrow,
                valueFactor: bossDefinition.valueFactor
                  ? { kinds: [...bossDefinition.valueFactor.kinds], factor: bossDefinition.valueFactor.factor }
                  : null,
              }
            : null,
        isLast: this.isLastTable(),
      },
      bag: {
        contents: this.bag.snapshot(),
        total: this.bag.total,
        copper: this.bag.copper,
        selected: this.bag.selectedType,
      },
      board: {
        rows: this.board.rows,
        cols: this.board.cols,
        targets: this.board.snapshot(),
        blocked: this.board.blockedCells(),
      },
      charms: [...this.charms],
      offers: this.offers.map((offer) => ({ ...offer, funds: this.fundsForOffer(offer) })),
      stakes: this.config.stakes,
      shopVisits: this.shopVisits,
      rerollCost: rerollCost(this.rerollsThisVisit, this.config.rules),
      rerollFunds: this.fundsFor(rerollCost(this.rerollsThisVisit, this.config.rules), 0),
      inFlight: this.inFlight ? { ...this.inFlight } : null,
      stats: { ...this.stats },
      night: this.config.tables.map((table, index) => ({
        number: index + 1,
        barrio: table.barrio,
        kind: table.kind,
        target: table.target,
        throws: table.throws,
        reward: table.reward,
        bossId: table.bossId,
      })),
      history: this.history.map((record) => ({ ...record })),
      pendingPayout: this.phase === 'tableCleared' ? this.payoutFor() : null,
      lastPayout: this.lastPayout ? { ...this.lastPayout } : null,
    };
  }

  /** Devuelve y vacía los eventos acumulados desde la última llamada. */
  pullEvents(): DomainEvent[] {
    const events = this.pending;
    this.pending = [];
    return events;
  }

  // ---------------------------------------------------------------- internos

  private startTable(): void {
    const number = this.tableIndex + 1;
    const definition = this.config.tables[this.tableIndex];
    if (!definition) throw new DomainError('INVALID_PHASE', `No existe la mesa ${number}`);
    const bossId = definition.bossId;
    this.table = {
      number,
      definition,
      boss: bossId ? createBoss(bossId, this.config.bosses[bossId]) : null,
      score: 0,
      multiplier: this.config.rules.startingMultiplier,
      bestMultiplier: this.config.rules.startingMultiplier,
      throwsMade: 0,
      tipGiven: 0,
      captures: 0,
      sapos: 0,
      coinsLost: 0,
      bestThrow: 0,
      charmUses: {},
    };
    this.record({
      type: 'TableStarted',
      table: number,
      barrio: definition.barrio,
      target: definition.target,
      bossId,
      stakes: this.config.stakes,
    });
    const triggered: CharmId[] = [];
    for (const effect of this.fireCharms('onTableStart', '', triggered)) {
      if (effect.multiplierBonus) this.changeMultiplier(this.table.multiplier + effect.multiplierBonus);
    }
    this.announceMouth();
  }

  private evaluateTable(): void {
    const { score, number } = this.table;
    const target = this.table.definition.target;
    if (isTableWon(score, target)) {
      this.phase = 'tableCleared';
      this.closeTable(null);
      this.record({ type: 'TableWon', table: number, score, target });
      return;
    }
    const throwsLeft = this.table.definition.throws - this.table.throwsMade;
    const reason = tableLossReason(score, target, this.bag.total, throwsLeft, this.inFlight !== null);
    if (reason) {
      this.phase = 'lost';
      this.closeTable(reason);
      this.record({ type: 'TableLost', table: number, score, target, reason });
      this.record({ type: 'RunLost', table: number, reason, stats: { ...this.stats } });
      return;
    }
    this.announceMouth();
  }

  private closeTable(lossReason: TableLossReason | null): void {
    const { definition } = this.table;
    this.history.push({
      number: this.table.number,
      barrio: definition.barrio,
      kind: definition.kind,
      bossId: definition.bossId,
      target: definition.target,
      score: this.table.score,
      cleared: lossReason === null,
      lossReason,
      throws: this.table.throwsMade,
      throwsAllowed: definition.throws,
      captures: this.table.captures,
      sapos: this.table.sapos,
      coinsLost: this.table.coinsLost,
      bestThrow: this.table.bestThrow,
      bestMultiplier: this.table.bestMultiplier,
      tipEarned: this.table.tipGiven,
      bagAtEnd: this.bag.total,
    });
  }

  /** La cuenta de la mesa actual, sin cobrarla: la boleta la muestra antes de que el jugador siga. */
  private payoutFor(): Payout {
    const { bonus } = this.payoutCharms();
    return computePayout(this.table.definition.reward, this.bag.copper, bonus, this.config.rules);
  }

  /** Bonos de cábalas para la cuenta, sin efectos secundarios: se usa para mostrarla y para cobrarla. */
  private payoutCharms(): { bonus: number; charmIds: CharmId[] } {
    let bonus = 0;
    const charmIds: CharmId[] = [];
    for (const charmId of this.charms) {
      const handler = CHARM_BEHAVIORS[charmId].onPayout as
        ((context: CharmContext, params: unknown) => CharmEffect | null) | undefined;
      const effect = handler?.(this.charmContext(charmId), this.config.charms[charmId].params);
      if (effect?.payoutBonus) {
        bonus += effect.payoutBonus;
        charmIds.push(charmId);
      }
    }
    return { bonus, charmIds };
  }

  private valueOf(target: PlacedTarget): number {
    return this.table.boss ? this.table.boss.valueOf(target) : valueWithoutBoss(target);
  }

  private announceMouth(): void {
    const boss = this.table.boss;
    if (boss?.willCloseNext(this.table.throwsMade)) {
      this.record({ type: 'MouthWillClose', throwNumber: this.table.throwsMade + 1 });
    }
  }

  /**
   * Valida la forma del informe y aplica la autoridad del dominio: una entrada al sapo con la boca
   * cerrada se convierte en pérdida por bloqueo.
   */
  private normalizeOutcomes(ticket: ThrowTicket, outcomes: readonly CoinOutcome[]): CoinOutcome[] {
    const wholes = outcomes.filter((outcome) => outcome.part === 'whole').length;
    const halves = outcomes.length - wholes;
    const validShape =
      ticket.coinType === 'split'
        ? (wholes === 1 && halves === 0) || (wholes === 0 && halves === 2)
        : wholes === 1 && halves === 0;
    if (!validShape) {
      throw new DomainError('INVALID_REPORT', `Forma de informe inválida para una ficha ${ticket.coinType}`);
    }
    return outcomes.map((outcome) => {
      if (outcome.kind !== 'captured') return outcome;
      const target = this.board.targetAt(outcome.cell);
      if (!target) throw new DomainError('INVALID_REPORT', `No hay objetivo en la celda ${cellKey(outcome.cell)}`);
      if (target.kind === 'toad' && ticket.mouthClosed) {
        return { kind: 'lost', reason: 'blocked', part: outcome.part };
      }
      return outcome;
    });
  }

  private charmContext(charmId: CharmId): CharmContext {
    return {
      usesThisTable: this.table.charmUses[charmId] ?? 0,
      multiplier: this.table.multiplier,
      capturesThisTable: this.table.captures,
      throwsLeft: Math.max(0, this.table.definition.throws - this.table.throwsMade),
    };
  }

  /**
   * Precios de las ofertas no vendidas con los descuentos de las cábalas (la Tijera). Se calcula siempre desde el
   * precio de lista, así dos descuentos no se pisan ni se acumulan por error.
   */
  private priced(offers: readonly ShopOffer[]): ShopOffer[] {
    let discount = 0;
    let floor = 1;
    for (const charmId of this.charms) {
      const handler = CHARM_BEHAVIORS[charmId].onShopPrice as
        ((context: CharmContext, params: unknown) => CharmEffect | null) | undefined;
      const effect = handler?.(this.charmContext(charmId), this.config.charms[charmId].params);
      if (effect?.priceDiscount) {
        discount += effect.priceDiscount.amount;
        floor = Math.max(floor, effect.priceDiscount.minPrice);
      }
    }
    return offers.map((offer) => {
      if (offer.sold) return offer;
      const list = priceOf(offer.item, this.config);
      return { ...offer, price: discount > 0 ? Math.max(floor, list - discount) : list };
    });
  }

  private *fireCharms(hook: CharmHook, throwId: string, triggered: CharmId[]): Generator<CharmEffect> {
    for (const charmId of this.charms) {
      const behavior = CHARM_BEHAVIORS[charmId] as Record<CharmHook, unknown>;
      const handler = behavior[hook] as ((context: CharmContext, params: unknown) => CharmEffect | null) | undefined;
      if (!handler) continue;
      const effect = handler(this.charmContext(charmId), this.config.charms[charmId].params);
      if (!effect) continue;
      this.table.charmUses[charmId] = (this.table.charmUses[charmId] ?? 0) + 1;
      triggered.push(charmId);
      this.record({ type: 'CharmTriggered', charmId, throwId });
      yield effect;
    }
  }

  private changeMultiplier(to: number): void {
    const from = this.table.multiplier;
    if (from === to) return;
    this.table.multiplier = to;
    this.table.bestMultiplier = Math.max(this.table.bestMultiplier, to);
    this.stats.bestMultiplier = Math.max(this.stats.bestMultiplier, to);
    this.record({ type: 'MultiplierChanged', from, to });
  }

  /**
   * Si se puede pagar `price` con cobre y quedar con al menos una moneda para lanzar. `coinsGained` son las
   * monedas que la compra agrega a la bolsa (una oferta de fichas).
   */
  private fundsFor(price: number, coinsGained: number): PurchaseFunds {
    if (price > this.bag.copper) return 'notEnoughCopper';
    const coinsAfter = this.bag.total - price + coinsGained;
    if (coinsAfter < this.config.rules.minCoinsAfterPurchase) return 'mustKeepCoin';
    return 'ok';
  }

  private fundsForOffer(offer: ShopOffer): PurchaseFunds {
    return this.fundsFor(offer.price, offer.item.kind === 'coin' ? offer.item.quantity : 0);
  }

  /** Valida que alcance el cobre y que quede al menos una moneda. No cobra nada. */
  private requireFunds(funds: PurchaseFunds, price: number): void {
    if (funds === 'notEnoughCopper') {
      throw new DomainError('INSUFFICIENT_FUNDS', `Necesitas ${price} monedas de cobre y tienes ${this.bag.copper}`);
    }
    if (funds === 'mustKeepCoin') {
      throw new DomainError('MUST_KEEP_A_COIN', 'Guarda al menos una moneda para la siguiente mesa');
    }
  }

  private isLastTable(): boolean {
    return this.tableIndex === this.config.tables.length - 1;
  }

  private requirePhase(phase: RunPhase): void {
    if (this.phase !== phase) {
      throw new DomainError(
        'INVALID_PHASE',
        `Esta acción requiere la fase "${phase}" y la partida está en "${this.phase}"`,
      );
    }
  }

  private requireIdleAtTable(): void {
    this.requirePhase('playing');
    if (this.inFlight) throw new DomainError('THROW_IN_PROGRESS', 'Espera a que la moneda termine de moverse');
  }

  private record(event: DomainEvent): void {
    this.pending.push(event);
  }
}
