import { JUICE, VALUE_COLORS } from '../../config/juice';

export type SapoCue =
  | 'hitStop'
  | 'shake'
  | 'text'
  | 'squash'
  | 'rain'
  | 'stretch'
  | 'multiplier'
  | 'zoomIn'
  | 'zoomOut'
  | 'fanfare'
  | 'end';

export interface ScheduledCue {
  readonly at: number;
  readonly cue: SapoCue;
}

/**
 * Calendario del evento "¡SAPO!" (figura 9 del volumen 2): qué capa entra y cuándo, en segundos desde que la
 * moneda entra en la boca. Es puro para poder probar el orden y la duración total.
 */
export const sapoSchedule = (sapo = JUICE.sapo): ScheduledCue[] =>
  [
    { at: 0, cue: 'hitStop' as const },
    { at: 0, cue: 'shake' as const },
    { at: 0, cue: 'fanfare' as const },
    { at: sapo.textDelay, cue: 'text' as const },
    { at: sapo.squashDelay, cue: 'squash' as const },
    { at: sapo.squashDelay, cue: 'zoomIn' as const },
    { at: sapo.rainDelay, cue: 'rain' as const },
    { at: sapo.stretchDelay, cue: 'stretch' as const },
    { at: sapo.multiplierDelay, cue: 'multiplier' as const },
    { at: sapo.zoomHold, cue: 'zoomOut' as const },
    { at: sapo.total, cue: 'end' as const },
  ].sort((a, b) => a.at - b.at);

export { shakeOffset } from '../../shared/shake';

export const colorForValue = (value: number): string => {
  let color: string = VALUE_COLORS[0].color;
  for (const band of VALUE_COLORS) if (value >= band.min) color = band.color;
  return color;
};

/** Tono del "clink" según el valor del agujero: los más valiosos suenan más agudos. Devuelve Hz. */
export const clinkPitch = (value: number): number => {
  const steps = Math.round(Math.min(value, 500) / 50);
  return 880 * 2 ** (steps / 12);
};

/** Duración de la cuenta del puntaje: más puntos, más larga, entre el mínimo y el máximo. */
export const countDuration = (points: number, range = JUICE.scoreCount): number =>
  Math.min(range.max, range.min + (range.max - range.min) * Math.min(1, points / 1000));
