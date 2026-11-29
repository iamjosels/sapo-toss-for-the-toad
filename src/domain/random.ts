/**
 * Lo mínimo que el dominio necesita de una fuente aleatoria. El puerto de la aplicación la extiende,
 * así el dominio no depende de capas externas.
 */
export interface RandomSource {
  /** Número en [0, 1). */
  next(): number;
}

export const pickIndex = (rng: RandomSource, length: number): number => {
  if (length <= 0) throw new RangeError('pickIndex() sobre una lista vacía');
  return Math.min(length - 1, Math.floor(rng.next() * length));
};

export const shuffleWith = <T>(rng: RandomSource, items: readonly T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = pickIndex(rng, i + 1);
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
};

/** Mezcla una semilla con una sal (por ejemplo, el número de visita a La Cantina). Entero de 32 bits sin signo. */
export const deriveSeed = (seed: number, salt: number): number => {
  let h = (seed ^ Math.imul(salt + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
};
