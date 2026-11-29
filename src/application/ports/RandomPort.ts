import type { RandomSource } from '../../domain/random';

/** Fuente de aleatoriedad inyectable. En pruebas se usa con semilla fija para reproducir partidas. */
export interface RandomPort extends RandomSource {
  /** Número en [0, 1). */
  next(): number;
  /** Entero en [min, max], ambos incluidos. */
  int(min: number, max: number): number;
  /** Número en [min, max). */
  range(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  readonly seed: number;
}

/** Crea fuentes con semilla. Así cada visita a La Cantina es reproducible por sí sola. */
export interface RandomFactoryPort {
  create(seed: number): RandomPort;
}
