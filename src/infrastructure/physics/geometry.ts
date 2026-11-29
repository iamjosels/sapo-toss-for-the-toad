import type { PhysicsTuning, Vec3Like } from '../../config/physics';
import type { Cell } from '../../domain/types';

/** Lado de una celda de la grilla, en metros. */
export const cellSize = (tuning: PhysicsTuning): number => tuning.table.size / tuning.table.cols;

/** Centro de una celda sobre la superficie (y = 0). La fila 0 queda en −z, lejos del jugador. */
export const cellCenter = (cell: Cell, tuning: PhysicsTuning): Vec3Like => {
  const size = cellSize(tuning);
  return {
    x: (cell.col - (tuning.table.cols - 1) / 2) * size,
    y: 0,
    z: (cell.row - (tuning.table.rows - 1) / 2) * size,
  };
};

/** Celda que contiene un punto de la superficie, o null si cae fuera de la mesa. */
export const cellAt = (x: number, z: number, tuning: PhysicsTuning): Cell | null => {
  const size = cellSize(tuning);
  const half = tuning.table.size / 2;
  if (Math.abs(x) >= half || Math.abs(z) >= half) return null;
  return { row: Math.floor((z + half) / size), col: Math.floor((x + half) / size) };
};

export const isOverTable = (x: number, z: number, tuning: PhysicsTuning): boolean => {
  const half = tuning.table.size / 2;
  return Math.abs(x) < half && Math.abs(z) < half;
};

export const addVec = (a: Vec3Like, b: Vec3Like): Vec3Like => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
