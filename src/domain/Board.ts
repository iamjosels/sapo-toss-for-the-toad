import type { BoardLayout } from './config';
import { DomainError } from './errors';
import { cellKey, type Cell, type PieceId, type PlacedTarget, type Target, type TargetKind } from './types';

/**
 * Grilla de la mesa. Cada celda está vacía o tiene un objetivo. Las piezas solo van en celdas vacías y que la
 * moneda pueda alcanzar: detrás del sapo (misma columna, más al fondo) su cuerpo tapa cualquier tiro, así que esas
 * celdas no admiten piezas. La simulación con la física real lo respalda (`tests/sim/reachability.test.ts`).
 */
export class Board {
  private readonly targets = new Map<string, PlacedTarget>();

  private constructor(
    readonly rows: number,
    readonly cols: number,
  ) {}

  static fromLayout(layout: BoardLayout): Board {
    const board = new Board(layout.rows, layout.cols);
    for (const definition of layout.targets) {
      board.validateInsideAndEmpty(definition.cell);
      board.targets.set(cellKey(definition.cell), {
        kind: definition.kind,
        value: definition.value,
        cell: { ...definition.cell },
        purchased: false,
        pieceId: null,
        golden: false,
      });
    }
    const hidden = layout.targets.find((definition) => board.isBehindToad(definition.cell));
    if (hidden) {
      throw new DomainError('CELL_BLOCKED', `La celda ${cellKey(hidden.cell)} queda detrás del sapo: no se alcanza`);
    }
    return board;
  }

  isInside(cell: Cell): boolean {
    return (
      Number.isInteger(cell.row) &&
      Number.isInteger(cell.col) &&
      cell.row >= 0 &&
      cell.col >= 0 &&
      cell.row < this.rows &&
      cell.col < this.cols
    );
  }

  targetAt(cell: Cell): PlacedTarget | undefined {
    return this.targets.get(cellKey(cell));
  }

  isFree(cell: Cell): boolean {
    return this.isInside(cell) && !this.targets.has(cellKey(cell)) && !this.isBehindToad(cell);
  }

  /** Celdas en la columna del sapo y más al fondo que él: su cuerpo tapa el tiro. */
  isBehindToad(cell: Cell): boolean {
    for (const target of this.targets.values()) {
      if (target.kind === 'toad' && cell.col === target.cell.col && cell.row < target.cell.row) return true;
    }
    return false;
  }

  /** Celdas vacías que no admiten piezas porque la moneda no llega. */
  blockedCells(): Cell[] {
    const cells: Cell[] = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell = { row, col };
        if (!this.targets.has(cellKey(cell)) && this.isBehindToad(cell)) cells.push(cell);
      }
    }
    return cells;
  }

  /**
   * Lanza `OUT_OF_BOUNDS`, `CELL_OCCUPIED` o `CELL_BLOCKED` si la celda no admite una pieza. No modifica nada.
   */
  validatePlacement(cell: Cell): void {
    this.validateInsideAndEmpty(cell);
    if (this.isBehindToad(cell)) {
      throw new DomainError('CELL_BLOCKED', 'Detrás del sapo no llega ninguna moneda: elige otra casilla');
    }
  }

  private validateInsideAndEmpty(cell: Cell): void {
    if (!this.isInside(cell)) {
      throw new DomainError('OUT_OF_BOUNDS', `La celda ${cellKey(cell)} está fuera de la mesa`);
    }
    if (this.targets.has(cellKey(cell))) {
      throw new DomainError('CELL_OCCUPIED', `La celda ${cellKey(cell)} ya está ocupada`);
    }
  }

  place(cell: Cell, target: Target, pieceId: PieceId): PlacedTarget {
    this.validatePlacement(cell);
    const placed: PlacedTarget = {
      kind: target.kind,
      value: target.value,
      cell: { ...cell },
      purchased: true,
      pieceId,
      golden: false,
    };
    this.targets.set(cellKey(cell), placed);
    return placed;
  }

  /**
   * Lanza `NOT_UPGRADABLE` si en la celda no hay un objetivo de los tipos permitidos o si ya fue mejorado.
   * No modifica nada.
   */
  validateUpgrade(cell: Cell, kinds: readonly TargetKind[]): PlacedTarget {
    if (!this.isInside(cell)) {
      throw new DomainError('OUT_OF_BOUNDS', `La celda ${cellKey(cell)} está fuera de la mesa`);
    }
    const target = this.targets.get(cellKey(cell));
    if (!target || !kinds.includes(target.kind)) {
      throw new DomainError('NOT_UPGRADABLE', 'El aro dorado solo va sobre un agujero');
    }
    if (target.golden) throw new DomainError('NOT_UPGRADABLE', 'Ese agujero ya tiene aro dorado');
    return target;
  }

  /** Multiplica el valor de un objetivo existente y lo marca como mejorado. */
  upgrade(cell: Cell, factor: number, kinds: readonly TargetKind[]): PlacedTarget {
    const target = this.validateUpgrade(cell, kinds);
    const upgraded: PlacedTarget = { ...target, value: Math.round(target.value * factor), golden: true };
    this.targets.set(cellKey(cell), upgraded);
    return upgraded;
  }

  /** Celdas cuyo objetivo admite la mejora. */
  upgradableCells(kinds: readonly TargetKind[]): Cell[] {
    return [...this.targets.values()]
      .filter((target) => kinds.includes(target.kind) && !target.golden)
      .map((target) => ({ ...target.cell }));
  }

  /** Celdas donde se puede colocar una pieza: vacías y alcanzables. */
  freeCells(): Cell[] {
    const cells: Cell[] = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this.isFree({ row, col })) cells.push({ row, col });
      }
    }
    return cells;
  }

  /** Objetivos ordenados por fila y columna. */
  snapshot(): PlacedTarget[] {
    return [...this.targets.values()]
      .sort((a, b) => a.cell.row - b.cell.row || a.cell.col - b.cell.col)
      .map((target) => ({ ...target, cell: { ...target.cell } }));
  }
}
