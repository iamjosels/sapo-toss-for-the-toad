import { describe, expect, it } from 'vitest';
import { BOARD_LAYOUT } from '../../../src/config';
import { Bag } from '../../../src/domain/Bag';
import { Board } from '../../../src/domain/Board';
import type { DomainError } from '../../../src/domain/errors';
import { isDomainError } from '../../../src/domain/errors';

const expectCode = (fn: () => unknown, code: string): void => {
  try {
    fn();
  } catch (error) {
    expect(isDomainError(error)).toBe(true);
    expect((error as DomainError).code).toBe(code);
    return;
  }
  throw new Error(`Se esperaba DomainError(${code})`);
};

describe('Bag', () => {
  it('empieza con el cobre seleccionado y cuenta el total', () => {
    const bag = new Bag({ copper: 10, lead: 2 });
    expect(bag.total).toBe(12);
    expect(bag.selectedType).toBe('copper');
    expect(bag.count('lead')).toBe(2);
  });

  it('take saca la ficha seleccionada y falla con la bolsa vacía', () => {
    const bag = new Bag({ copper: 1 });
    expect(bag.take()).toBe('copper');
    expect(bag.total).toBe(0);
    expectCode(() => bag.take(), 'EMPTY_BAG');
  });

  it('select falla si no hay fichas de ese tipo', () => {
    expectCode(() => new Bag({ copper: 3 }).select('split'), 'COIN_TYPE_NOT_IN_BAG');
  });

  it('cycle rota solo entre los tipos disponibles, en ambos sentidos', () => {
    const bag = new Bag({ copper: 1, bouncy: 1, split: 1 });
    expect(bag.cycle()).toBe('bouncy');
    expect(bag.cycle()).toBe('split');
    expect(bag.cycle()).toBe('copper');
    expect(bag.cycle(-1)).toBe('split');
  });

  it('cycle con la bolsa vacía no cambia nada', () => {
    const bag = new Bag({ copper: 1 });
    bag.take();
    expect(bag.cycle()).toBe('copper');
  });

  it('al acabarse la ficha especial vuelve al cobre', () => {
    const bag = new Bag({ copper: 2, lead: 1 });
    bag.select('lead');
    expect(bag.take()).toBe('lead');
    expect(bag.selectedType).toBe('copper');
  });

  it('sin cobre, la selección cae en el primer tipo disponible', () => {
    const bag = new Bag({ copper: 1, bouncy: 2 });
    bag.take();
    expect(bag.selectedType).toBe('bouncy');
  });

  it('spend solo paga con cobre y falla sin fondos suficientes', () => {
    const bag = new Bag({ copper: 3, lead: 5 });
    bag.spend(2);
    expect(bag.copper).toBe(1);
    expectCode(() => bag.spend(2), 'INSUFFICIENT_FUNDS');
    expect(bag.copper).toBe(1);
  });

  it('rechaza cantidades inválidas', () => {
    expectCode(() => new Bag({ copper: -1 }), 'INVALID_CONFIG');
    expectCode(() => new Bag({ copper: 1 }).add('copper', 1.5), 'INVALID_CONFIG');
    expectCode(() => new Bag({ copper: 1 }).spend(-1), 'INVALID_CONFIG');
  });

  it('snapshot es una copia', () => {
    const bag = new Bag({ copper: 2 });
    const copy = bag.snapshot() as Record<string, number>;
    copy.copper = 99;
    expect(bag.copper).toBe(2);
  });
});

describe('Board', () => {
  const board = (): Board => Board.fromLayout(BOARD_LAYOUT);

  it('carga el tablero base: 8 agujeros, sapo, puente y mariposa', () => {
    const targets = board().snapshot();
    expect(targets.filter((target) => target.kind === 'hole')).toHaveLength(8);
    expect(targets.find((target) => target.kind === 'toad')?.cell).toEqual({ row: 1, col: 2 });
    expect(targets.find((target) => target.kind === 'bridge')?.value).toBe(400);
    expect(targets.find((target) => target.kind === 'butterfly')?.value).toBe(300);
  });

  it('los agujeros valen más cuanto más lejos están del jugador', () => {
    const holes = board()
      .snapshot()
      .filter((target) => target.kind === 'hole');
    const values = holes.map((hole) => hole.value);
    expect(new Set(values).size).toBe(8);
    expect(Math.min(...values)).toBe(50);
    expect(Math.max(...values)).toBe(300);
    for (const a of holes) {
      for (const b of holes) {
        if (a.cell.row < b.cell.row) expect(a.value).toBeGreaterThan(b.value);
      }
    }
  });

  it('coloca una pieza en una celda libre', () => {
    const b = board();
    const placed = b.place({ row: 3, col: 1 }, { kind: 'seesaw', value: 250 }, 'seesaw');
    expect(placed).toMatchObject({ kind: 'seesaw', purchased: true, pieceId: 'seesaw' });
    expect(b.targetAt({ row: 3, col: 1 })?.kind).toBe('seesaw');
    expect(b.isFree({ row: 3, col: 1 })).toBe(false);
  });

  it('no permite colocar en una celda ocupada ni fuera de la grilla', () => {
    const b = board();
    expectCode(() => b.place({ row: 2, col: 2 }, { kind: 'hole', value: 100 }, 'extraHole'), 'CELL_OCCUPIED');
    expectCode(() => b.place({ row: 5, col: 0 }, { kind: 'hole', value: 100 }, 'extraHole'), 'OUT_OF_BOUNDS');
    expectCode(() => b.validatePlacement({ row: -1, col: 0 }), 'OUT_OF_BOUNDS');
    expectCode(() => b.validatePlacement({ row: 1.5, col: 0 }), 'OUT_OF_BOUNDS');
  });

  it('lista las celdas libres: vacías y alcanzables', () => {
    const b = board();
    // La celda detrás del sapo está vacía pero no cuenta: ninguna moneda llega ahí.
    expect(b.blockedCells()).toEqual([{ row: 0, col: 2 }]);
    expect(b.freeCells()).toHaveLength(25 - BOARD_LAYOUT.targets.length - 1);
    b.place({ row: 3, col: 1 }, { kind: 'hole', value: 100 }, 'extraHole');
    expect(b.freeCells()).toHaveLength(25 - BOARD_LAYOUT.targets.length - 2);
  });

  it('no permite colocar piezas detrás del sapo', () => {
    const b = board();
    expect(b.isFree({ row: 0, col: 2 })).toBe(false);
    expectCode(() => b.place({ row: 0, col: 2 }, { kind: 'hole', value: 100 }, 'extraHole'), 'CELL_BLOCKED');
    expect(b.freeCells()).not.toContainEqual({ row: 0, col: 2 });
  });

  it('una mesa base con un objetivo detrás del sapo no es válida', () => {
    expectCode(
      () =>
        Board.fromLayout({
          ...BOARD_LAYOUT,
          targets: [...BOARD_LAYOUT.targets, { cell: { row: 0, col: 2 }, kind: 'hole', value: 100 }],
        }),
      'CELL_BLOCKED',
    );
  });
});
