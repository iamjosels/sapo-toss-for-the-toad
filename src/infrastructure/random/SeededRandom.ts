import type { RandomPort } from '../../application/ports/RandomPort';
import { mulberry32 } from '../../shared/rng';

export class SeededRandom implements RandomPort {
  private readonly source: () => number;

  constructor(readonly seed: number) {
    this.source = mulberry32(seed);
  }

  next(): number {
    return this.source();
  }

  int(min: number, max: number): number {
    if (max < min) throw new RangeError(`int(${min}, ${max}): max debe ser >= min`);
    return min + Math.floor(this.source() * (max - min + 1));
  }

  range(min: number, max: number): number {
    return min + this.source() * (max - min);
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('pick() sobre una lista vacía');
    return items[Math.floor(this.source() * items.length)] as T;
  }

  shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.source() * (i + 1));
      [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
    }
    return copy;
  }
}
