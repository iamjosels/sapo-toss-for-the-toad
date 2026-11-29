import type { PhysicsTuning, Vec3Like } from '../../config/physics';
import { clamp } from '../../shared/math';
import { solveBallistic } from './ballistics';

/** Valor de la barra de pulso en [−1, 1]. Oscila como un seno; 0 es el centro. */
export const pulseValue = (seconds: number, tuning: PhysicsTuning): number =>
  Math.sin(2 * Math.PI * tuning.pulse.frequency * seconds);

/**
 * Cuánto se desvía el lanzamiento según dónde se soltó la barra. Es determinista: la habilidad decide.
 * Soltar a la izquierda del centro manda la moneda a la izquierda, a la derecha la manda a la derecha,
 * y lejos del centro el tiro además se queda corto.
 */
export const deviationFor = (
  pulse: number,
  tuning: PhysicsTuning,
  throwDistance = tuning.pulse.referenceDistance,
): { lateral: number; short: number } => {
  const { perfectWindow, exponent, maxLateral, maxShort, referenceDistance } = tuning.pulse;
  const p = clamp(pulse, -1, 1);
  const offCenter = Math.abs(p);
  if (offCenter <= perfectWindow) return { lateral: 0, short: 0 };
  // Error angular: el mismo mal pulso desvía más cuanto más lejos está el objetivo.
  const scale = throwDistance / referenceDistance;
  const amount = ((offCenter - perfectWindow) / (1 - perfectWindow)) ** exponent * scale;
  return { lateral: Math.sign(p) * amount * maxLateral, short: amount * maxShort };
};

/** Limita la retícula al área de la mesa más un margen. */
export const clampAim = (point: Vec3Like, tuning: PhysicsTuning): Vec3Like => {
  const limit = tuning.table.size / 2 + tuning.launch.aimMargin;
  return { x: clamp(point.x, -limit, limit), y: point.y, z: clamp(point.z, -limit, limit) };
};

export interface LaunchPlan {
  readonly origin: Vec3Like;
  /** Donde apuntó el jugador. */
  readonly aim: Vec3Like;
  /** Donde va de verdad la moneda, con la desviación aplicada. */
  readonly target: Vec3Like;
  readonly velocity: Vec3Like;
  readonly angularVelocity: Vec3Like;
  /** Inclinación inicial de la moneda sobre el eje x, en radianes. */
  readonly tilt: number;
  readonly flightTime: number;
  readonly apexY: number;
}

/** Altura del ápice: más alta cuanto más lejos está el objetivo, para que caiga empinada. */
export const apexFor = (origin: Vec3Like, target: Vec3Like, tuning: PhysicsTuning): number => {
  const distance = Math.hypot(target.x - origin.x, target.z - origin.z);
  return Math.max(origin.y, target.y) + tuning.launch.lobBase + tuning.launch.lobPerMeter * distance;
};

/** Arma el lanzamiento completo a partir del punto apuntado y del valor de la barra al soltar. */
export const planLaunch = (aim: Vec3Like, pulse: number, tuning: PhysicsTuning): LaunchPlan => {
  const origin = tuning.launch.origin;
  const clamped = clampAim(aim, tuning);
  // "Corto" es hacia el jugador, sobre la dirección del tiro proyectada en el plano.
  const dx = clamped.x - origin.x;
  const dz = clamped.z - origin.z;
  const length = Math.hypot(dx, dz) || 1;
  const { lateral, short } = deviationFor(pulse, tuning, length);
  const forward = { x: dx / length, z: dz / length };
  const right = { x: -forward.z, z: forward.x };
  const target = {
    x: clamped.x + right.x * lateral - forward.x * short,
    y: clamped.y,
    z: clamped.z + right.z * lateral - forward.z * short,
  };
  const apexY = apexFor(origin, target, tuning);
  const solution = solveBallistic(origin, target, apexY, tuning.gravity, tuning.fixedDt);
  return {
    origin,
    aim: clamped,
    target,
    velocity: solution.velocity,
    angularVelocity: { x: 0, y: tuning.launch.spin, z: 0 },
    tilt: tuning.launch.tilt,
    flightTime: solution.flightTime,
    apexY: solution.apexY,
  };
};
