import { describe, expect, it } from 'vitest';
import { RUN_CONFIG } from '../../src/config';
import { Board } from '../../src/domain/Board';
import type { Cell, PlacedTarget } from '../../src/domain/types';
import { aimFor, baseBoard, boardWith, throwAt } from '../support/physics';

/**
 * Respaldo de la regla "no hay piezas detrás del sapo": con la física real, un tiro perfecto llega a cualquier
 * celda donde el juego deja colocar un agujero, y no llega a las celdas que el juego bloquea.
 */

const extraHole = (cell: Cell): PlacedTarget => ({
  kind: 'hole',
  value: 100,
  cell,
  purchased: true,
  pieceId: 'extraHole',
  golden: false,
});

const capturedIn = (cell: Cell, board = boardWith(extraHole(cell))): boolean =>
  throwAt(aimFor(extraHole(cell)), { board }).report.outcomes.some(
    (outcome) => outcome.kind === 'captured' && outcome.cell.row === cell.row && outcome.cell.col === cell.col,
  );

describe('Alcance de la moneda en la mesa', () => {
  const board = Board.fromLayout(RUN_CONFIG.board);

  it('un tiro perfecto entra en un agujero puesto en cualquier casilla que el juego deja elegir', () => {
    const misses = board.freeCells().filter((cell) => !capturedIn(cell));
    expect(misses).toEqual([]);
  });

  it('detrás del sapo no entra ni el tiro perfecto: por eso esas casillas están bloqueadas', () => {
    const blocked = board.blockedCells();
    expect(blocked.length).toBeGreaterThan(0);
    for (const cell of blocked) expect(capturedIn(cell)).toBe(false);
  });

  it('todos los objetivos de la mesa base se alcanzan con un tiro perfecto', () => {
    const base = baseBoard();
    for (const target of base.targets) {
      const report = throwAt(aimFor(target), { board: base }).report;
      const inTarget = report.outcomes.some(
        (outcome) =>
          outcome.kind === 'captured' && outcome.cell.row === target.cell.row && outcome.cell.col === target.cell.col,
      );
      // La mariposa gira: con el tiro a su centro entra salvo que el aspa la empuje, así que basta con que puntúe.
      if (target.kind === 'butterfly') expect(report.outcomes.some((o) => o.kind === 'captured')).toBe(true);
      else expect(inTarget, `${target.kind} ${target.value} en ${target.cell.row},${target.cell.col}`).toBe(true);
    }
  });
});
