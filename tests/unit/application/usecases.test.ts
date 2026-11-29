import { describe, expect, it } from 'vitest';
import { ApplicationError } from '../../../src/application';
import { DomainError } from '../../../src/domain/errors';
import { EventBusPublisher, type DomainEventBusMap } from '../../../src/infrastructure/events/EventBusPublisher';
import { EventBus } from '../../../src/shared/EventBus';
import { CELLS, captured, createHarness, lost, throwVia } from '../../support/fixtures';

describe('Casos de uso', () => {
  it('StartRun crea la partida, la guarda y publica sus eventos', () => {
    const { game, events, runs } = createHarness();
    const snapshot = game.startRun.execute({ seed: 99 });
    expect(snapshot.seed).toBe(99);
    expect(runs.current()).not.toBeNull();
    expect(events.types()).toEqual(['RunStarted', 'TableStarted']);
  });

  it('StartRun valida la semilla', () => {
    const { game } = createHarness();
    for (const seed of [-1, 1.2, 2 ** 32, Number.NaN]) {
      expect(() => game.startRun.execute({ seed })).toThrow(ApplicationError);
    }
  });

  it('sin partida activa, las órdenes fallan con NO_ACTIVE_RUN', () => {
    const { game } = createHarness();
    expect(() => game.beginThrow.execute()).toThrow(expect.objectContaining({ code: 'NO_ACTIVE_RUN' }) as Error);
    expect(game.getRun.execute()).toBeNull();
  });

  it('BeginThrow y ResolveThrow devuelven el ticket, el resultado y el estado nuevo', () => {
    const { game } = createHarness();
    game.startRun.execute({ seed: 1 });
    const { ticket, run } = game.beginThrow.execute();
    expect(run.inFlight?.id).toBe(ticket.id);
    const resolved = game.resolveThrow.execute({
      throwId: ticket.id,
      outcomes: [captured(CELLS.hole200)],
      toadTouched: false,
    });
    expect(resolved.result.points).toBe(200);
    expect(resolved.run.table.score).toBe(200);
    expect(resolved.run.inFlight).toBeNull();
  });

  it('si el dominio rechaza una orden, no se publica nada y el estado no cambia', () => {
    const { game, events } = createHarness();
    game.startRun.execute({ seed: 1 });
    events.clear();
    const before = game.getRun.execute();
    expect(() => game.resolveThrow.execute({ throwId: 'x', outcomes: [lost()], toadTouched: false })).toThrow(
      DomainError,
    );
    expect(events.events).toEqual([]);
    expect(game.getRun.execute()).toEqual(before);
  });

  it('SelectCoin acepta un tipo o una dirección', () => {
    const { game } = createHarness();
    game.startRun.execute({ seed: 1 });
    expect(game.selectCoin.execute({ coinType: 'copper' }).bag.selected).toBe('copper');
    expect(game.selectCoin.execute({ direction: 1 }).bag.selected).toBe('copper');
  });

  it('CompleteTable genera las mismas ofertas con la misma semilla', () => {
    const offersFor = (seed: number) => {
      const { game } = createHarness();
      game.startRun.execute({ seed });
      throwVia(game, captured(CELLS.hole300));
      return game.completeTable.execute().offers;
    };
    expect(offersFor(2024)).toEqual(offersFor(2024));
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(offersFor(seed)));
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });

  it('PurchaseOffer y ContinueToNextTable llevan a la mesa 2 con la pieza en el tablero', () => {
    // Primera semilla cuya visita ofrece una pieza para celda libre (el aro dorado va sobre un agujero).
    const open = (seed: number) => {
      const harness = createHarness();
      harness.game.startRun.execute({ seed });
      throwVia(harness.game, captured(CELLS.hole300));
      return { ...harness, shop: harness.game.completeTable.execute() };
    };
    const freeCellPiece = (shop: ReturnType<typeof open>['shop']) =>
      shop.offers.find((offer) => offer.item.kind === 'piece' && offer.item.pieceId !== 'goldRing');
    let seed = 1;
    while (!freeCellPiece(open(seed).shop) && seed < 50) seed++;
    const { game, events, shop } = open(seed);
    const piece = freeCellPiece(shop);
    if (!piece) throw new Error('La Cantina debe ofrecer al menos una pieza para celda libre');
    const { offer, run } = game.purchaseOffer.execute({ offerId: piece.id, cell: CELLS.free });
    expect(offer.sold).toBe(true);
    expect(run.board.targets.some((target) => target.purchased)).toBe(true);
    const next = game.continueToNextTable.execute();
    expect(next.table.number).toBe(2);
    expect(events.ofType('PiecePlaced')).toHaveLength(1);
  });

  it('RerollOffers cambia las ofertas no vendidas y cobra con semilla reproducible', () => {
    const run = () => {
      const { game, events } = createHarness();
      game.startRun.execute({ seed: 3 });
      throwVia(game, captured(CELLS.hole300));
      const shop = game.completeTable.execute();
      const after = game.rerollOffers.execute();
      return { shop, after, events };
    };
    const first = run();
    expect(first.after.bag.copper).toBe(first.shop.bag.copper - 1);
    expect(first.after.offers.map((o) => o.id)).not.toEqual(first.shop.offers.map((o) => o.id));
    expect(first.events.ofType('OffersRerolled')).toHaveLength(1);
    expect(run().after.offers).toEqual(first.after.offers);
  });

  it('AbandonRun descarta la partida', () => {
    const { game } = createHarness();
    game.startRun.execute({ seed: 1 });
    game.abandonRun.execute();
    expect(game.getRun.execute()).toBeNull();
  });

  it('EventBusPublisher reenvía cada evento por su canal y por "*"', () => {
    const bus = new EventBus<DomainEventBusMap>();
    const seen: string[] = [];
    bus.on('TableStarted', (event) => seen.push(`mesa ${event.table}`));
    bus.on('*', (event) => seen.push(event.type));
    new EventBusPublisher(bus).publish([
      { type: 'RunStarted', seed: 1, tables: 3 },
      { type: 'TableStarted', table: 1, barrio: 1, target: 300, bossId: null, stakes: 'normal' },
    ]);
    expect(seen).toEqual(['RunStarted', 'mesa 1', 'TableStarted']);
  });
});
