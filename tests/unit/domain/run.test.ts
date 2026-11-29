import { describe, expect, it } from 'vitest';
import { RUN_CONFIG } from '../../../src/config';
import { DomainError, type DomainErrorCode } from '../../../src/domain/errors';
import type { DomainEvent } from '../../../src/domain/events';
import { Run } from '../../../src/domain/Run';
import type { CharmId, ShopOffer } from '../../../src/domain/types';
import {
  allCharmsShop,
  CELLS,
  captured,
  configWith,
  fixedRandom,
  lost,
  runInShop,
  throwCoin,
} from '../../support/fixtures';

const expectDomainError = (fn: () => unknown, code: DomainErrorCode): void => {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainError);
  expect((caught as DomainError).code).toBe(code);
};

const types = (events: DomainEvent[]): string[] => events.map((event) => event.type);

/** Config de una sola mesa, para probar reglas de la mesa sin pasar por La Cantina. */
const singleTable = configWith({ tables: [{}] });
const longTable = configWith({ tables: [{ target: 50_000 }] });
const bossOnly = configWith({ tables: [{ bossId: 'donCerrojo' }] });
const coinShop = configWith({ rules: { guaranteedOfferKinds: ['coin', 'coin', 'coin'], offersPerVisit: 3 } });

const buyFirst = (run: Run, predicate: (offer: ShopOffer) => boolean, cell = CELLS.free): ShopOffer => {
  const offer = run.snapshot().offers.find(predicate);
  if (!offer) throw new Error('La oferta buscada no apareció');
  return run.purchase(offer.id, offer.item.kind === 'piece' ? cell : undefined);
};

/** Partida que llega a la mesa 2 con las cábalas pedidas. */
const runWithCharms = (...charmIds: CharmId[]): Run => {
  const run = runInShop(allCharmsShop);
  for (const charmId of charmIds) {
    buyFirst(run, (offer) => offer.item.kind === 'charm' && offer.item.charmId === charmId);
  }
  run.continueToNextTable();
  return run;
};

describe('Run · inicio', () => {
  it('empieza en la mesa chica del Rímac, con 10 monedas de cobre, ×1, objetivo 300 y 8 lanzamientos', () => {
    const run = Run.start(RUN_CONFIG, 11);
    const snapshot = run.snapshot();
    expect(snapshot.phase).toBe('playing');
    expect(snapshot.table).toMatchObject({
      number: 1,
      total: 9,
      barrio: 1,
      barrioTotal: 3,
      kind: 'small',
      target: 300,
      score: 0,
      multiplier: 1,
      throwsAllowed: 8,
      throwsLeft: 8,
      boss: null,
    });
    expect(snapshot.history).toEqual([]);
    expect(snapshot.pendingPayout).toBeNull();
    expect(snapshot.bag).toMatchObject({ total: 10, copper: 10, selected: 'copper' });
    expect(types(run.pullEvents())).toEqual(['RunStarted', 'TableStarted']);
    expect(run.pullEvents()).toEqual([]);
  });

  it('rechaza semillas inválidas', () => {
    expectDomainError(() => Run.start(RUN_CONFIG, -1), 'INVALID_CONFIG');
    expectDomainError(() => Run.start(RUN_CONFIG, 1.5), 'INVALID_CONFIG');
  });

  it('el snapshot es una copia que no altera la partida', () => {
    const run = Run.start(RUN_CONFIG, 1);
    const snapshot = run.snapshot() as unknown as { charms: string[] };
    snapshot.charms.push('toadEye');
    expect(run.snapshot().charms).toEqual([]);
  });
});

describe('Run · lanzamientos', () => {
  it('lanzar saca una ficha y numera el lanzamiento', () => {
    const run = Run.start(RUN_CONFIG, 1);
    const ticket = run.beginThrow();
    expect(ticket).toEqual({ id: 't1', coinType: 'copper', throwNumber: 1, mouthClosed: false });
    expect(run.snapshot().bag.total).toBe(9);
    expect(run.snapshot().inFlight?.id).toBe('t1');
  });

  it('no se puede lanzar dos veces sin resolver, ni resolver sin lanzar', () => {
    const run = Run.start(RUN_CONFIG, 1);
    expectDomainError(
      () => run.resolveThrow({ throwId: 't1', outcomes: [lost()], toadTouched: false }),
      'NO_THROW_IN_PROGRESS',
    );
    run.beginThrow();
    expectDomainError(() => run.beginThrow(), 'THROW_IN_PROGRESS');
    expectDomainError(() => run.selectCoin('copper'), 'THROW_IN_PROGRESS');
  });

  it('rechaza informes de otro lanzamiento o con forma inválida', () => {
    const run = Run.start(RUN_CONFIG, 1);
    const ticket = run.beginThrow();
    expectDomainError(
      () => run.resolveThrow({ throwId: 't9', outcomes: [lost()], toadTouched: false }),
      'UNKNOWN_THROW',
    );
    expectDomainError(
      () => run.resolveThrow({ throwId: ticket.id, outcomes: [], toadTouched: false }),
      'INVALID_REPORT',
    );
    expectDomainError(
      () =>
        run.resolveThrow({
          throwId: ticket.id,
          outcomes: [lost('settled', 'half'), lost('settled', 'half')],
          toadTouched: false,
        }),
      'INVALID_REPORT',
    );
    expectDomainError(
      () => run.resolveThrow({ throwId: ticket.id, outcomes: [captured(CELLS.free)], toadTouched: false }),
      'INVALID_REPORT',
    );
    expect(run.snapshot().inFlight?.id).toBe(ticket.id);
  });

  it('un acierto suma puntos, devuelve la moneda y da propina', () => {
    const run = Run.start(singleTable, 1);
    run.pullEvents();
    const { result } = throwCoin(run, captured(CELLS.hole150));
    expect(result).toMatchObject({ points: 150, captured: true, sapo: false, tip: 2, coinReturned: true });
    const snapshot = run.snapshot();
    expect(snapshot.table.score).toBe(150);
    expect(snapshot.bag.total).toBe(12);
    expect(snapshot.table.tipGiven).toBe(2);
    expect(types(run.pullEvents())).toEqual(['ThrowStarted', 'CoinCaptured', 'TipGranted']);
  });

  it('un fallo pierde la moneda y no da propina', () => {
    const run = Run.start(singleTable, 1);
    const { result } = throwCoin(run, lost('settled'));
    expect(result).toMatchObject({ points: 0, captured: false, tip: 0, coinReturned: false });
    expect(run.snapshot().bag.total).toBe(9);
    expect(run.snapshot().stats.coinsLost).toBe(1);
  });

  it('la propina respeta el tope por mesa de la configuración', () => {
    const run = Run.start(longTable, 1);
    const tips = [1, 2, 3, 4].map(() => throwCoin(run, captured(CELLS.hole50)).result.tip);
    expect(tips).toEqual([2, 1, 0, 0]);
    expect(run.snapshot().table.tipGiven).toBe(RUN_CONFIG.rules.tipCapPerTable);
  });

  it('"¡SAPO!": suma 500 × multiplicador y después duplica el multiplicador para los siguientes', () => {
    const run = Run.start(longTable, 1);
    run.pullEvents();
    const sapo = throwCoin(run, captured(CELLS.toad)).result;
    expect(sapo).toMatchObject({ points: 500, sapo: true });
    expect(types(run.pullEvents())).toEqual([
      'ThrowStarted',
      'CoinCaptured',
      'ToadSapo',
      'MultiplierChanged',
      'TipGranted',
    ]);
    expect(throwCoin(run, captured(CELLS.toad)).result.points).toBe(1000);
    expect(throwCoin(run, captured(CELLS.hole100)).result.points).toBe(400);
    expect(run.snapshot().table).toMatchObject({ score: 1900, multiplier: 4, sapos: 2, bestThrow: 1000 });
    expect(run.snapshot().stats).toMatchObject({ sapos: 2, bestMultiplier: 4 });
  });

  it('la ficha partida puntúa por cada mitad y vuelve una sola vez', () => {
    const run = runInShop(coinShop);
    buyFirst(run, (offer) => offer.item.kind === 'coin' && offer.item.coinType === 'split');
    run.continueToNextTable();
    run.selectCoin('split');
    const before = run.snapshot().bag.total;
    const { ticket, result } = throwCoin(run, [captured(CELLS.hole100, 'half'), captured(CELLS.hole80, 'half')]);
    expect(ticket.coinType).toBe('split');
    expect(result.points).toBe(180);
    expect(run.snapshot().bag.contents.split).toBe(1);
    expect(run.snapshot().bag.total).toBe(before + result.tip);
    expect(run.snapshot().stats.captures).toBe(3);
  });

  it('la ficha partida admite un informe entero si nunca llegó a partirse', () => {
    const run = runInShop(coinShop);
    buyFirst(run, (offer) => offer.item.kind === 'coin' && offer.item.coinType === 'split');
    run.continueToNextTable();
    run.selectCoin('split');
    expect(throwCoin(run, lost('offTable')).result.captured).toBe(false);
  });

  it('cycleCoin cambia la ficha seleccionada y avisa', () => {
    const run = runInShop(coinShop);
    buyFirst(run, (offer) => offer.item.kind === 'coin' && offer.item.coinType === 'lead');
    run.continueToNextTable();
    run.pullEvents();
    expect(run.cycleCoin()).toBe('lead');
    expect(types(run.pullEvents())).toEqual(['CoinSelected']);
    expect(run.snapshot().bag.selected).toBe('lead');
  });
});

describe('Run · fases', () => {
  it('llegar al objetivo cierra la mesa y bloquea más lanzamientos', () => {
    const run = Run.start(RUN_CONFIG, 1);
    throwCoin(run, captured(CELLS.hole300));
    expect(run.snapshot().phase).toBe('tableCleared');
    expectDomainError(() => run.beginThrow(), 'INVALID_PHASE');
    expect(run.pullEvents().some((event) => event.type === 'TableWon')).toBe(true);
  });

  it('vaciar la bolsa sin llegar al objetivo pierde la partida', () => {
    const run = Run.start(singleTable, 1);
    for (let i = 0; i < 10; i++) throwCoin(run, lost());
    const snapshot = run.snapshot();
    expect(snapshot.phase).toBe('lost');
    expect(snapshot.bag.total).toBe(0);
    expect(run.pullEvents().at(-1)).toMatchObject({ type: 'RunLost', reason: 'emptyBag' });
    expect(snapshot.history).toEqual([expect.objectContaining({ number: 1, cleared: false, lossReason: 'emptyBag' })]);
  });

  it('quedarse sin lanzamientos de la mesa también pierde, aunque queden monedas', () => {
    const run = Run.start(RUN_CONFIG, 1);
    for (let i = 0; i < 7; i++) throwCoin(run, lost());
    expect(run.snapshot().table.throwsLeft).toBe(1);
    throwCoin(run, captured(CELLS.hole50));
    const snapshot = run.snapshot();
    expect(snapshot.phase).toBe('lost');
    expect(snapshot.bag.total).toBeGreaterThan(0);
    expect(types(run.pullEvents()).slice(-2)).toEqual(['TableLost', 'RunLost']);
    expect(snapshot.history[0]).toMatchObject({ lossReason: 'outOfThrows', throws: 8, captures: 1, score: 50 });
  });

  it('llegar al objetivo con el último lanzamiento gana la mesa', () => {
    const run = Run.start(RUN_CONFIG, 1);
    for (let i = 0; i < 7; i++) throwCoin(run, lost());
    throwCoin(run, captured(CELLS.hole300));
    expect(run.snapshot().phase).toBe('tableCleared');
  });

  it('completar la última mesa gana la partida', () => {
    const run = Run.start(singleTable, 1);
    throwCoin(run, captured(CELLS.hole300));
    run.completeTable(fixedRandom(0.5));
    expect(run.snapshot().phase).toBe('won');
    expect(run.pullEvents().at(-1)?.type).toBe('RunWon');
  });

  it('completar una mesa intermedia abre La Cantina y la siguiente mesa reinicia multiplicador y propina', () => {
    const run = Run.start(configWith({ tables: [{ target: 200 }, { target: 320 }] }), 1);
    throwCoin(run, captured(CELLS.toad));
    run.completeTable(fixedRandom(0.2, 0.8));
    expect(run.snapshot().phase).toBe('shopping');
    expect(run.snapshot().offers).toHaveLength(4);
    expect(run.snapshot().shopVisits).toBe(1);
    run.continueToNextTable();
    expect(run.snapshot().table).toMatchObject({
      number: 2,
      target: 320,
      score: 0,
      multiplier: 1,
      tipGiven: 0,
      throwsMade: 0,
      captures: 0,
    });
    expect(run.snapshot().offers).toEqual([]);
    expect(run.snapshot().history).toEqual([
      expect.objectContaining({ number: 1, cleared: true, score: 500, sapos: 1, bestMultiplier: 2 }),
    ]);
  });

  it('cada orden exige su fase', () => {
    const run = Run.start(RUN_CONFIG, 1);
    expectDomainError(() => run.completeTable(fixedRandom(0.5)), 'INVALID_PHASE');
    expectDomainError(() => run.purchase('v1-o1'), 'INVALID_PHASE');
    expectDomainError(() => run.rerollOffers(fixedRandom(0.5)), 'INVALID_PHASE');
    expectDomainError(() => run.continueToNextTable(), 'INVALID_PHASE');
  });

  it('la semilla de La Cantina depende solo de la semilla y de la visita', () => {
    expect(Run.start(RUN_CONFIG, 5).nextShopSeed()).toBe(Run.start(RUN_CONFIG, 5).nextShopSeed());
    expect(Run.start(RUN_CONFIG, 5).nextShopSeed()).not.toBe(Run.start(RUN_CONFIG, 6).nextShopSeed());
  });
});

describe('Run · La Cantina', () => {
  it('comprar una pieza la coloca y descuenta cobre', () => {
    const run = runInShop();
    const copper = run.snapshot().bag.copper;
    run.pullEvents();
    const sold = buyFirst(run, (offer) => offer.item.kind === 'piece', CELLS.free);
    expect(sold.sold).toBe(true);
    expect(run.snapshot().bag.copper).toBe(copper - sold.price);
    expect(run.snapshot().board.targets.find((t) => t.cell.row === 3 && t.cell.col === 1)?.purchased).toBe(true);
    expect(types(run.pullEvents())).toEqual(['PiecePlaced', 'OfferPurchased']);
  });

  it('una pieza sin celda, en celda ocupada o fuera de la mesa no se cobra', () => {
    const run = runInShop();
    const piece = run.snapshot().offers.find((offer) => offer.item.kind === 'piece') as ShopOffer;
    const copper = run.snapshot().bag.copper;
    expectDomainError(() => run.purchase(piece.id), 'CELL_REQUIRED');
    expectDomainError(() => run.purchase(piece.id, CELLS.toad), 'CELL_OCCUPIED');
    expectDomainError(() => run.purchase(piece.id, { row: 7, col: 7 }), 'OUT_OF_BOUNDS');
    expect(run.snapshot().bag.copper).toBe(copper);
    expect(run.snapshot().offers.find((offer) => offer.id === piece.id)?.sold).toBe(false);
  });

  it('sin fondos suficientes falla sin romper el estado', () => {
    const run = runInShop(configWith({ rules: { startingBag: { copper: 1 } } }));
    const before = run.snapshot();
    const expensive = before.offers.find((offer) => offer.price > before.bag.copper) as ShopOffer;
    expectDomainError(() => run.purchase(expensive.id, CELLS.free), 'INSUFFICIENT_FUNDS');
    expect(run.snapshot()).toEqual(before);
  });

  it('no deja la bolsa vacía al comprar', () => {
    const run = runInShop(
      configWith({
        rules: { ...allCharmsShop.rules, startingBag: { copper: 4 } },
        tables: [{ reward: 0 }, {}],
      }),
    );
    const charm = run.snapshot().offers.find((o) => o.item.kind === 'charm' && o.item.charmId === 'toadEye');
    expect(run.snapshot().bag.total).toBe(charm?.price);
    // El dominio ya lo avisa en la foto: la interfaz no ofrece "Comprar" en algo que se va a rechazar.
    expect(charm?.funds).toBe('mustKeepCoin');
    expectDomainError(() => run.purchase(charm?.id ?? ''), 'MUST_KEEP_A_COIN');
  });

  it('cada oferta dice si se puede pagar, y coincide con lo que la compra acepta o rechaza', () => {
    const shopWith = (copper: number) =>
      runInShop(
        configWith({ rules: { ...allCharmsShop.rules, startingBag: { copper } }, tables: [{ reward: 0 }, {}] }),
      );
    const seen = new Set<string>();
    for (const copper of [1, 3, 4, 5, 6, 8, 20]) {
      const { offers, bag } = shopWith(copper).snapshot();
      for (const offer of offers) {
        const gained = offer.item.kind === 'coin' ? offer.item.quantity : 0;
        const expected =
          offer.price > bag.copper ? 'notEnoughCopper' : bag.total - offer.price + gained < 1 ? 'mustKeepCoin' : 'ok';
        expect(offer.funds).toBe(expected);
        seen.add(expected);
        const attempt = () => shopWith(copper).purchase(offer.id);
        if (expected === 'ok') expect(attempt).not.toThrow();
        else expectDomainError(attempt, expected === 'notEnoughCopper' ? 'INSUFFICIENT_FUNDS' : 'MUST_KEEP_A_COIN');
      }
    }
    expect(seen).toEqual(new Set(['ok', 'notEnoughCopper', 'mustKeepCoin']));
  });

  it('no se compra dos veces la misma oferta ni una que no existe', () => {
    const run = runInShop();
    const coin = buyFirst(run, (offer) => offer.item.kind === 'coin');
    expectDomainError(() => run.purchase(coin.id), 'OFFER_ALREADY_BOUGHT');
    expectDomainError(() => run.purchase('nada'), 'OFFER_NOT_FOUND');
  });

  it('comprar fichas especiales las agrega a la bolsa', () => {
    const run = runInShop();
    const offer = buyFirst(run, (o) => o.item.kind === 'coin');
    if (offer.item.kind !== 'coin') throw new Error('se esperaba una ficha');
    expect(run.snapshot().bag.contents[offer.item.coinType]).toBe(offer.item.quantity);
  });

  it('una cábala comprada queda activa y no se vuelve a ofrecer', () => {
    const run = runWithCharms('toadEye', 'holyCard', 'horseshoe', 'ekeko', 'luckyCuy', 'pucaraBull');
    expect(run.snapshot().charms).toHaveLength(6);
    while (run.snapshot().phase === 'playing') throwCoin(run, captured(CELLS.hole300));
    run.completeTable(fixedRandom(0.4));
    expect(run.snapshot().offers.some((offer) => offer.item.kind === 'charm')).toBe(false);
  });

  it('el aro dorado duplica un agujero existente y no se aplica dos veces ni fuera de un agujero', () => {
    const run = runInShop(configWith({ rules: { startingBag: { copper: 40 } }, tables: [{}, {}] }));
    const ring = (): ShopOffer | undefined =>
      run.snapshot().offers.find((offer) => offer.item.kind === 'piece' && offer.item.pieceId === 'goldRing');
    let guard = 0;
    while (!ring() && guard++ < 20) run.rerollOffers(fixedRandom((guard * 0.137) % 1, 0.5, 0.9, 0.2, 0.7));
    const offer = ring() as ShopOffer;
    expect(offer).toBeDefined();
    expectDomainError(() => run.purchase(offer.id, CELLS.toad), 'NOT_UPGRADABLE');
    expectDomainError(() => run.purchase(offer.id, CELLS.free), 'NOT_UPGRADABLE');
    run.pullEvents();
    run.purchase(offer.id, CELLS.hole150);
    const upgraded = run.snapshot().board.targets.find((t) => t.cell.row === 1 && t.cell.col === 4);
    expect(upgraded).toMatchObject({ kind: 'hole', value: 300, golden: true, purchased: false });
    expect(run.pullEvents()[0]).toMatchObject({ type: 'TargetUpgraded', from: 150 });
  });

  it('volver a sacar cambia solo las ofertas no vendidas y cuesta más cada vez', () => {
    const run = runInShop(configWith({ rules: { startingBag: { copper: 30 } }, tables: [{}, {}] }));
    const sold = buyFirst(run, (offer) => offer.item.kind === 'coin');
    const copper = run.snapshot().bag.copper;
    expect(run.snapshot().rerollCost).toBe(1);
    run.pullEvents();
    const offers = run.rerollOffers(fixedRandom(0.3, 0.6, 0.9, 0.1));
    expect(offers.find((offer) => offer.id === sold.id)?.sold).toBe(true);
    expect(offers.filter((offer) => !offer.sold).every((offer) => offer.id.startsWith('v1-r1-'))).toBe(true);
    expect(run.snapshot().bag.copper).toBe(copper - 1);
    expect(run.snapshot().rerollCost).toBe(2);
    expect(run.pullEvents()).toEqual([expect.objectContaining({ type: 'OffersRerolled', cost: 1 })]);
    run.rerollOffers(fixedRandom(0.5));
    expect(run.snapshot().bag.copper).toBe(copper - 3);
    expect(run.snapshot().stats).toMatchObject({ rerolls: 2, coinsSpent: sold.price + 3 });
  });

  it('volver a sacar sin cobre suficiente no cambia nada', () => {
    const poor = runInShop(configWith({ rules: { startingBag: { copper: 1 } }, tables: [{ reward: 0 }, {}] }));
    const snapshot = poor.snapshot();
    expect(snapshot.bag.total).toBe(1);
    expectDomainError(() => poor.rerollOffers(fixedRandom(0.5)), 'MUST_KEEP_A_COIN');
    expect(poor.snapshot()).toEqual(snapshot);
  });
});

describe('Run · cábalas en juego', () => {
  it('Ojo de Sapo: rozar el sapo sin entrar sube el multiplicador antes de puntuar', () => {
    const run = runWithCharms('toadEye');
    run.pullEvents();
    const { result } = throwCoin(run, captured(CELLS.hole100), true);
    expect(result.charmsTriggered).toEqual(['toadEye']);
    expect(result.points).toBe(200);
    expect(run.snapshot().table.multiplier).toBe(2);
  });

  it('Ojo de Sapo no actúa si la moneda entra en la boca', () => {
    const run = runWithCharms('toadEye');
    const { result } = throwCoin(run, captured(CELLS.toad), true);
    expect(result.charmsTriggered).toEqual([]);
    expect(result.points).toBe(500);
  });

  it('Herradura: cada mesa empieza con +1 al multiplicador', () => {
    const run = runWithCharms('horseshoe');
    expect(run.snapshot().table.multiplier).toBe(2);
    expect(throwCoin(run, captured(CELLS.hole100)).result.points).toBe(200);
  });

  it('Cuy de la Suerte: el tercer acierto de la mesa sube el multiplicador para el cuarto', () => {
    const run = runWithCharms('luckyCuy');
    const points = [0, 1, 2, 3].map(() => throwCoin(run, captured(CELLS.hole50)).result);
    expect(points.map((r) => r.points)).toEqual([50, 50, 50, 100]);
    expect(points[2]?.charmsTriggered).toEqual(['luckyCuy']);
  });

  it('Torito de Pucará: el "¡SAPO!" multiplica ×3', () => {
    const run = runWithCharms('pucaraBull');
    const { result } = throwCoin(run, captured(CELLS.toad));
    expect(result).toMatchObject({ points: 500, charmsTriggered: ['pucaraBull'] });
    expect(run.snapshot().table.multiplier).toBe(3);
  });

  it('Ekeko: suma monedas a la cuenta de la mesa', () => {
    const run = runWithCharms('ekeko');
    while (run.snapshot().phase === 'playing') throwCoin(run, captured(CELLS.hole300));
    const pending = run.snapshot().pendingPayout;
    expect(pending?.charmBonus).toBe(3);
    run.pullEvents();
    const copper = run.snapshot().bag.copper;
    run.completeTable(fixedRandom(0.3));
    expect(run.snapshot().bag.copper).toBe(copper + (pending?.total ?? 0));
    expect(run.pullEvents()).toContainEqual(expect.objectContaining({ type: 'CharmTriggered', charmId: 'ekeko' }));
  });

  it('Estampita: la primera moneda perdida vuelve; la segunda no', () => {
    const run = runWithCharms('toadEye', 'holyCard');
    const total = run.snapshot().bag.total;
    const first = throwCoin(run, lost()).result;
    expect(first).toMatchObject({ coinReturned: true, charmsTriggered: ['holyCard'] });
    expect(run.snapshot().bag.total).toBe(total);
    const second = throwCoin(run, lost()).result;
    expect(second).toMatchObject({ coinReturned: false, charmsTriggered: [] });
    expect(run.snapshot().bag.total).toBe(total - 1);
  });
});

describe('Run · la cuenta', () => {
  it('al ganar se muestra la cuenta pendiente y al cerrar la mesa se cobra en cobre', () => {
    const run = Run.start(configWith({ tables: [{ reward: 4 }, {}] }), 1);
    throwCoin(run, captured(CELLS.hole300));
    const snapshot = run.snapshot();
    // 10 monedas + propina de 2 = 12 de cobre → 2 de interés.
    expect(snapshot.pendingPayout).toEqual({ reward: 4, interest: 2, charmBonus: 0, total: 6 });
    run.pullEvents();
    run.completeTable(fixedRandom(0.3));
    const after = run.snapshot();
    expect(after.bag.copper).toBe(snapshot.bag.copper + 6);
    expect(after.lastPayout).toEqual(snapshot.pendingPayout);
    expect(after.pendingPayout).toBeNull();
    expect(after.stats.payoutsEarned).toBe(6);
    expect(run.pullEvents()[0]).toEqual({
      type: 'TablePaid',
      table: 1,
      reward: 4,
      interest: 2,
      charmBonus: 0,
      total: 6,
    });
  });

  it('el interés tiene tope', () => {
    const run = Run.start(configWith({ rules: { startingBag: { copper: 60 } }, tables: [{}, {}] }), 1);
    throwCoin(run, captured(CELLS.hole300));
    expect(run.snapshot().pendingPayout?.interest).toBe(RUN_CONFIG.rules.interestCap);
  });
});

describe('Run · La Cobradora', () => {
  const cobradora = configWith({ tables: [{ bossId: 'cobradora' }] });

  it('cada lanzamiento perdido cobra una moneda más de la bolsa', () => {
    const run = Run.start(cobradora, 1);
    expect(run.snapshot().table.boss).toMatchObject({ id: 'cobradora', chargePerLostThrow: 1, mouthClosedEvery: null });
    run.pullEvents();
    throwCoin(run, lost());
    expect(run.snapshot().bag.total).toBe(8);
    expect(run.pullEvents()).toContainEqual({ type: 'CoinCharged', throwId: 't1', amount: 1, bagLeft: 8 });
    expect(run.snapshot().stats.coinsCharged).toBe(1);
  });

  it('un acierto no cobra nada y la bolsa vacía por el cobro pierde la mesa', () => {
    const run = Run.start(configWith({ rules: { startingBag: { copper: 2 } }, tables: [{ bossId: 'cobradora' }] }), 1);
    throwCoin(run, captured(CELLS.hole50));
    expect(run.snapshot().bag.total).toBe(2);
    throwCoin(run, lost());
    expect(run.snapshot()).toMatchObject({ phase: 'lost', bag: { total: 0 } });
  });

  it('si la Estampita devuelve la moneda, no hay cobro', () => {
    const config = configWith({
      rules: {
        startingBag: { copper: 60 },
        guaranteedOfferKinds: ['charm', 'charm', 'charm', 'charm', 'charm', 'charm'],
        offersPerVisit: 6,
      },
      tables: [{}, { bossId: 'cobradora' }],
    });
    const run = runInShop(config);
    buyFirst(run, (offer) => offer.item.kind === 'charm' && offer.item.charmId === 'holyCard');
    run.continueToNextTable();
    const total = run.snapshot().bag.total;
    throwCoin(run, lost());
    expect(run.snapshot().bag.total).toBe(total);
    throwCoin(run, lost());
    expect(run.snapshot().bag.total).toBe(total - 2);
  });
});

describe('Run · La Tía Rebaja', () => {
  it('los agujeros pagan la mitad; el sapo y el puente pagan completo', () => {
    const run = Run.start(configWith({ tables: [{ bossId: 'tiaRebaja', target: 50_000 }] }), 1);
    expect(run.snapshot().table.boss?.valueFactor).toEqual({ kinds: ['hole', 'seesaw'], factor: 0.5 });
    expect(throwCoin(run, captured(CELLS.hole300)).result.points).toBe(150);
    expect(throwCoin(run, captured(CELLS.bridge)).result.points).toBe(400);
    expect(throwCoin(run, captured(CELLS.toad)).result.points).toBe(500);
  });
});

describe('Run · Don Cerrojo', () => {
  it('la boca se cierra en el lanzamiento 3 y se avisa después del 2', () => {
    const run = Run.start(bossOnly, 1);
    expect(run.snapshot().table.boss).toMatchObject({ id: 'donCerrojo', mouthClosedEvery: 3, mouthClosedNext: false });
    throwCoin(run, lost());
    run.pullEvents();
    throwCoin(run, lost());
    expect(run.pullEvents().find((event) => event.type === 'MouthWillClose')).toEqual({
      type: 'MouthWillClose',
      throwNumber: 3,
    });
    expect(run.snapshot().table.boss?.mouthClosedNext).toBe(true);
    expect(run.beginThrow().mouthClosed).toBe(true);
  });

  it('con la boca cerrada, una entrada al sapo se pierde por bloqueo', () => {
    const run = Run.start(bossOnly, 1);
    throwCoin(run, lost());
    throwCoin(run, lost());
    run.pullEvents();
    const { result } = throwCoin(run, captured(CELLS.toad));
    expect(result).toMatchObject({ points: 0, captured: false, sapo: false });
    expect(run.pullEvents().find((event) => event.type === 'CoinLost')).toMatchObject({ reason: 'blocked' });
  });

  it('con la boca abierta el sapo puntúa normal en la mesa del jefe', () => {
    const run = Run.start(bossOnly, 1);
    expect(throwCoin(run, captured(CELLS.toad)).result.points).toBe(500);
  });
});
