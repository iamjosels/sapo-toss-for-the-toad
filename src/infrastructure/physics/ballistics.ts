import type { Vec3Like } from '../../config/physics';

export interface BallisticSolution {
  readonly velocity: Vec3Like;
  /** Tiempo de vuelo continuo desde el origen hasta el objetivo. */
  readonly flightTime: number;
  readonly apexY: number;
}

/**
 * Velocidad inicial para que un proyectil sin rozamiento salga de `origin`, suba hasta `apexY` y pase
 * exactamente por `target`. `gravity` es negativa (m/s²).
 *
 * Si se indica `fixedDt`, se corrige la velocidad para el integrador de cannon-es (Euler semi-implícito):
 * sus posiciones discretas quedan sobre la parábola exacta si la velocidad inicial se adelanta medio paso
 * de gravedad. Así el error de llegada queda por debajo de un milímetro.
 */
export const solveBallistic = (
  origin: Vec3Like,
  target: Vec3Like,
  apexY: number,
  gravity: number,
  fixedDt = 0,
): BallisticSolution => {
  if (!(gravity < 0)) throw new RangeError('La gravedad debe ser negativa');
  const g = -gravity;
  const apex = Math.max(apexY, origin.y, target.y);
  const rise = apex - origin.y;
  const fall = apex - target.y;
  const timeUp = Math.sqrt((2 * rise) / g);
  const timeDown = Math.sqrt((2 * fall) / g);
  const flightTime = timeUp + timeDown;
  if (flightTime <= 0) throw new RangeError('El origen y el objetivo coinciden');
  const vy = g * timeUp;
  return {
    velocity: {
      x: (target.x - origin.x) / flightTime,
      y: vy + (g * fixedDt) / 2,
      z: (target.z - origin.z) / flightTime,
    },
    flightTime,
    apexY: apex,
  };
};

/** Posición en el tiempo `t` de la parábola continua. */
export const positionAt = (origin: Vec3Like, velocity: Vec3Like, gravity: number, t: number): Vec3Like => ({
  x: origin.x + velocity.x * t,
  y: origin.y + velocity.y * t + 0.5 * gravity * t * t,
  z: origin.z + velocity.z * t,
});

/** Puntos de la trayectoria entre 0 y `duration`, para dibujar la línea de ayuda. */
export const sampleTrajectory = (
  origin: Vec3Like,
  velocity: Vec3Like,
  gravity: number,
  duration: number,
  samples: number,
): Vec3Like[] => {
  const count = Math.max(2, Math.floor(samples));
  return Array.from({ length: count }, (_, i) => positionAt(origin, velocity, gravity, (duration * i) / (count - 1)));
};
