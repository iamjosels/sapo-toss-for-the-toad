import type { Cell, TargetKind } from '../../src/domain/types';

/**
 * Modelo de habilidad para el balance. Un jugador suelta la barra de pulso con un error de tiempo que sigue
 * una normal de media 0 y desviación σ. La barra convierte ese error en un desplazamiento de la moneda, y la
 * curva medida con la física dice con qué probabilidad entra con ese desplazamiento.
 */

/** Desplazamientos laterales medidos, en metros. La barra también deja la moneda corta en proporción. */
export const HIT_CURVE_OFFSETS: readonly number[] = Array.from({ length: 41 }, (_, i) => (i - 20) * 0.004);
export const SHORT_PER_LATERAL = 0.7;

export interface HitCurve {
  readonly kind: TargetKind;
  readonly cell: Cell;
  readonly value: number;
  /** Distancia horizontal desde el lanzador hasta el punto ideal, en metros. */
  readonly distance: number;
  /** Fracción de lanzamientos que entraron para cada desplazamiento de `HIT_CURVE_OFFSETS`. */
  readonly hits: readonly number[];
}

export interface HitCurveFile {
  readonly generatedAt: string;
  readonly offsets: readonly number[];
  readonly shortPerLateral: number;
  readonly curves: readonly (HitCurve & { readonly center: { x: number; y: number; z: number } })[];
}

export interface PulseFeel {
  readonly frequency: number;
  readonly perfectWindow: number;
  readonly exponent: number;
  readonly maxLateral: number;
  readonly referenceDistance: number;
}

export interface Skill {
  readonly id: string;
  readonly label: string;
  /** Desviación estándar del error al soltar, en segundos. */
  readonly sigma: number;
}

export const SKILLS: readonly Skill[] = [
  { id: 'novato', label: 'Novato', sigma: 0.075 },
  { id: 'promedio', label: 'Promedio', sigma: 0.05 },
  { id: 'experto', label: 'Experto', sigma: 0.028 },
];

/** Desplazamiento lateral con signo que produce la barra al soltar con un error de `error` segundos. */
export const lateralFor = (error: number, feel: PulseFeel, distance: number): number => {
  const pulse = Math.sin(2 * Math.PI * feel.frequency * error);
  const offCenter = Math.min(1, Math.abs(pulse));
  if (offCenter <= feel.perfectWindow) return 0;
  const amount = ((offCenter - feel.perfectWindow) / (1 - feel.perfectWindow)) ** feel.exponent;
  return Math.sign(pulse) * amount * feel.maxLateral * (distance / feel.referenceDistance);
};

/** Interpola la curva medida. Fuera del rango medido la moneda no entra. */
export const hitAt = (curve: HitCurve, lateral: number): number => {
  const first = HIT_CURVE_OFFSETS[0] as number;
  const step = (HIT_CURVE_OFFSETS[1] as number) - first;
  const position = (lateral - first) / step;
  if (position < 0 || position > HIT_CURVE_OFFSETS.length - 1) return 0;
  const i = Math.floor(position);
  const t = position - i;
  const a = curve.hits[i] ?? 0;
  const b = curve.hits[Math.min(i + 1, curve.hits.length - 1)] ?? 0;
  return a + (b - a) * t;
};

/** Probabilidad de acierto: integra la curva contra el error de tiempo del jugador. */
export const hitProbability = (curve: HitCurve, feel: PulseFeel, skill: Skill): number => {
  const samples = 161;
  const span = 4 * skill.sigma;
  let total = 0;
  let weight = 0;
  for (let i = 0; i < samples; i++) {
    const error = -span + (2 * span * i) / (samples - 1);
    const w = Math.exp(-0.5 * (error / skill.sigma) ** 2);
    total += w * hitAt(curve, lateralFor(error, feel, curve.distance));
    weight += w;
  }
  return total / weight;
};
