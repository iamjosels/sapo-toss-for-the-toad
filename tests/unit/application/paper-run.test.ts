import { describe, expect, it } from 'vitest';
import type { GameUseCases } from '../../../src/application';
import type { RunSnapshot } from '../../../src/domain/snapshots';
import type { CoinOutcome } from '../../../src/domain/types';
import { CELLS, captured, createHarness, lost, throwVia } from '../../support/fixtures';

/**
 * "Partidas en papel": el juego completo sin física ni gráficos. Los resultados de los lanzamientos están
 * guionados; todo lo demás (puntos, propinas, cuentas, ofertas, jefes, fases) lo decide el código real.
 */

const play = (game: GameUseCases, outcomes: readonly CoinOutcome[]): RunSnapshot => {
  let run = game.getRun.execute() as RunSnapshot;
  for (const outcome of outcomes) run = throwVia(game, outcome).run;
  return run;
};

const sapo = captured(CELLS.toad);

describe('Partida en papel', () => {
  it('con semilla fija recorre los tres barrios, compra y coloca una pieza, vence a los tres jefes y gana', () => {
    const { game, events } = createHarness();
    let run = game.startRun.execute({ seed: 20261129 });
    expect(run.table).toMatchObject({ number: 1, barrio: 1, kind: 'small', target: 300, throwsAllowed: 8 });

    // Mesa 1 (Rímac, chica): dos aciertos de 150 llegan a 300. La cuenta queda pendiente hasta cerrar.
    run = play(game, [captured(CELLS.hole150), lost('settled'), captured(CELLS.hole150)]);
    expect(run).toMatchObject({ phase: 'tableCleared', table: { score: 300 } });
    expect(run.pendingPayout?.reward).toBe(3);

    // La Cantina 1: se cobra la cuenta y se compra la pieza más barata.
    const copperBefore = run.bag.copper;
    const payout = run.pendingPayout?.total ?? 0;
    run = game.completeTable.execute();
    expect(run.phase).toBe('shopping');
    expect(run.bag.copper).toBe(copperBefore + payout);
    const piece = run.offers.filter((offer) => offer.item.kind === 'piece').sort((a, b) => a.price - b.price)[0];
    if (!piece || piece.item.kind !== 'piece') throw new Error('Debe haber al menos una pieza');
    const cell = piece.item.pieceId === 'goldRing' ? CELLS.hole80 : CELLS.free;
    run = game.purchaseOffer.execute({ offerId: piece.id, cell }).run;
    expect(run.stats.purchases).toBe(1);

    // Mesa 2 (Rímac, grande): un "¡SAPO!" vale 500 y alcanza justo.
    run = game.continueToNextTable.execute();
    expect(run.table).toMatchObject({ number: 2, target: 500, multiplier: 1 });
    run = play(game, [sapo]);
    expect(run.phase).toBe('tableCleared');

    // Mesa 3 (Rímac, La Cobradora): el fallo cobra una moneda extra.
    game.completeTable.execute();
    run = game.continueToNextTable.execute();
    expect(run.table.boss?.id).toBe('cobradora');
    const bagBefore = run.bag.total;
    run = play(game, [lost()]);
    expect(run.bag.total).toBe(bagBefore - 2);
    run = play(game, [sapo, captured(CELLS.hole150)]);
    expect(run).toMatchObject({ phase: 'tableCleared', table: { score: 500 + 300 } });

    // Barrios Altos.
    game.completeTable.execute();
    run = game.continueToNextTable.execute();
    expect(run.table).toMatchObject({ number: 4, barrio: 2, target: 1200 });
    run = play(game, [sapo, sapo]);
    expect(run.table.score).toBe(1500);
    game.completeTable.execute();
    game.continueToNextTable.execute();
    run = play(game, [sapo, sapo, captured(CELLS.hole80)]);
    expect(run.table.score).toBe(500 + 1000 + 80 * 4);

    // La Tía Rebaja: los agujeros pagan la mitad, el puente no.
    game.completeTable.execute();
    run = game.continueToNextTable.execute();
    expect(run.table.boss?.id).toBe('tiaRebaja');
    const rebate = throwVia(game, captured(CELLS.hole50));
    expect(rebate.result.points).toBe(25);
    run = play(game, [sapo, sapo, captured(CELLS.bridge)]);
    expect(run).toMatchObject({ phase: 'tableCleared', table: { score: 25 + 500 + 1000 + 1600 } });

    // La Victoria.
    game.completeTable.execute();
    run = game.continueToNextTable.execute();
    expect(run.table).toMatchObject({ number: 7, barrio: 3, target: 4000 });
    run = play(game, [sapo, sapo, sapo, captured(CELLS.hole50), captured(CELLS.hole50)]);
    expect(run.table.score).toBe(500 + 1000 + 2000 + 400 + 400);
    game.completeTable.execute();
    game.continueToNextTable.execute();
    run = play(game, [sapo, sapo, sapo, captured(CELLS.bridge)]);
    expect(run.phase).toBe('tableCleared');

    // Don Cerrojo: el lanzamiento 3 rebota en la boca cerrada.
    game.completeTable.execute();
    run = game.continueToNextTable.execute();
    expect(run.table).toMatchObject({ number: 9, target: 9000, isLast: true, throwsAllowed: 6 });
    run = play(game, [sapo, sapo]);
    expect(run.table.multiplier).toBe(4);
    expect(events.ofType('MouthWillClose').at(-1)).toMatchObject({ throwNumber: 3 });
    const blocked = throwVia(game, sapo);
    expect(blocked.result).toMatchObject({ captured: false, points: 0 });
    run = play(game, [sapo, captured(CELLS.bridge), captured(CELLS.bridge)]);
    expect(run).toMatchObject({ phase: 'tableCleared', table: { score: 500 + 1000 + 2000 + 3200 + 3200 } });

    run = game.completeTable.execute();
    expect(run.phase).toBe('won');
    expect(run.history).toHaveLength(9);
    expect(run.history.every((record) => record.cleared)).toBe(true);
    expect(run.stats.bestMultiplier).toBe(8);
    expect(run.stats.sapos).toBe(17);
    expect(events.types().at(-1)).toBe('RunWon');
  });

  it('con semilla fija y sin aciertos, se acaban los lanzamientos de la mesa 1 y la partida termina en derrota', () => {
    const { game, events } = createHarness();
    game.startRun.execute({ seed: 7 });
    let phase = 'playing';
    let throws = 0;
    while (phase === 'playing') {
      phase = throwVia(game, lost(throws % 2 === 0 ? 'offTable' : 'settled')).run.phase;
      throws += 1;
    }
    expect(phase).toBe('lost');
    expect(throws).toBe(8);
    const run = game.getRun.execute();
    expect(run?.table.number).toBe(1);
    expect(run?.stats).toMatchObject({ throws: 8, coinsLost: 8, captures: 0, totalScore: 0 });
    expect(run?.history[0]).toMatchObject({ cleared: false, lossReason: 'outOfThrows', bagAtEnd: 2 });
    expect(events.ofType('RunLost')).toEqual([expect.objectContaining({ table: 1, reason: 'outOfThrows' })]);
    expect(() => game.beginThrow.execute()).toThrow(expect.objectContaining({ code: 'INVALID_PHASE' }) as Error);
  });

  it('dos partidas con la misma semilla y los mismos lanzamientos producen la misma historia', () => {
    const replay = () => {
      const { game, events } = createHarness();
      game.startRun.execute({ seed: 555 });
      throwVia(game, captured(CELLS.hole300));
      game.completeTable.execute();
      game.rerollOffers.execute();
      return events.events;
    };
    expect(replay()).toEqual(replay());
  });
});
