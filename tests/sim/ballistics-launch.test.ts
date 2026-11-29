import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../../src/config/physics';
import { positionAt, sampleTrajectory, solveBallistic } from '../../src/infrastructure/physics/ballistics';
import { apexFor, clampAim, deviationFor, planLaunch, pulseValue } from '../../src/infrastructure/physics/LaunchModel';
import { cellAt, cellCenter, isOverTable } from '../../src/infrastructure/physics/geometry';
import { createPhysics, emptyBoard } from '../support/physics';

const distanceToSegment = (
  p: { x: number; y: number; z: number },
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number => {
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ap = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const lengthSq = ab.x ** 2 + ab.y ** 2 + ab.z ** 2;
  const t = Math.max(0, Math.min(1, (ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / lengthSq));
  return Math.hypot(ap.x - ab.x * t, ap.y - ab.y * t, ap.z - ab.z * t);
};

/** Error mínimo entre la trayectoria simulada por cannon-es y el objetivo, sin rebotes. */
const simulatedMiss = (target: { x: number; y: number; z: number }, fixedDt: number): number => {
  const { physics } = createPhysics({ board: emptyBoard() });
  const origin = PHYSICS.launch.origin;
  const solution = solveBallistic(origin, target, target.y + 0.4, PHYSICS.gravity, fixedDt);
  physics.launch('t1', 'copper', {
    origin,
    aim: target,
    target,
    velocity: solution.velocity,
    angularVelocity: { x: 0, y: 0, z: 0 },
    tilt: 0,
    flightTime: solution.flightTime,
    apexY: solution.apexY,
  });
  let previous = origin;
  let best = Number.POSITIVE_INFINITY;
  const steps = Math.ceil(solution.flightTime / PHYSICS.fixedDt) + 4;
  for (let i = 0; i < steps; i++) {
    physics.step();
    const current = physics.coinViews()[0]?.position;
    if (!current) break;
    best = Math.min(best, distanceToSegment(target, previous, current));
    previous = current;
  }
  return best;
};

describe('Solver balístico', () => {
  it('la parábola continua pasa exactamente por el objetivo', () => {
    const origin = { x: 0, y: 0.3, z: 0.95 };
    const target = { x: -0.12, y: 0.0025, z: -0.244 };
    const solution = solveBallistic(origin, target, 0.8, PHYSICS.gravity);
    const end = positionAt(origin, solution.velocity, PHYSICS.gravity, solution.flightTime);
    expect(Math.hypot(end.x - target.x, end.y - target.y, end.z - target.z)).toBeLessThan(1e-9);
    expect(solution.apexY).toBe(0.8);
  });

  it.each([
    ['agujero lejano', { x: -0.122, y: 0.25, z: -0.244 }],
    ['centro de la mesa', { x: 0, y: 0.2, z: 0 }],
    ['esquina cercana', { x: 0.244, y: 0.15, z: 0.244 }],
  ])('en cannon-es la moneda pasa a menos de 1 mm del objetivo: %s', (_label, target) => {
    expect(simulatedMiss(target, PHYSICS.fixedDt)).toBeLessThan(0.001);
  });

  it('sin la corrección de medio paso, el integrador se desvía más de 1 mm', () => {
    expect(simulatedMiss({ x: -0.122, y: 0.25, z: -0.244 }, 0)).toBeGreaterThan(0.001);
  });

  it('valida la gravedad y un origen igual al objetivo', () => {
    expect(() => solveBallistic({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 1, 9.8)).toThrow(RangeError);
    expect(() => solveBallistic({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0, -9.8)).toThrow(RangeError);
  });

  it('sampleTrajectory devuelve puntos desde el origen', () => {
    const points = sampleTrajectory({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, -10, 1, 5);
    expect(points).toHaveLength(5);
    expect(points[0]).toEqual({ x: 0, y: 1, z: 0 });
    expect(points[4]).toEqual({ x: 1, y: -4, z: 0 });
  });
});

describe('Barra de pulso y desviación', () => {
  it('el pulso oscila entre −1 y 1 con la frecuencia configurada', () => {
    const quarter = 1 / (4 * PHYSICS.pulse.frequency);
    expect(pulseValue(0, PHYSICS)).toBeCloseTo(0);
    expect(pulseValue(quarter, PHYSICS)).toBeCloseTo(1);
    expect(pulseValue(3 * quarter, PHYSICS)).toBeCloseTo(-1);
  });

  it('dentro de la ventana perfecta no hay desviación', () => {
    expect(deviationFor(0, PHYSICS)).toEqual({ lateral: 0, short: 0 });
    expect(deviationFor(PHYSICS.pulse.perfectWindow, PHYSICS)).toEqual({ lateral: 0, short: 0 });
  });

  it('en los extremos la desviación es la máxima, con el signo del lado de la barra', () => {
    expect(deviationFor(1, PHYSICS)).toEqual({ lateral: PHYSICS.pulse.maxLateral, short: PHYSICS.pulse.maxShort });
    expect(deviationFor(-1, PHYSICS).lateral).toBeCloseTo(-PHYSICS.pulse.maxLateral);
    expect(deviationFor(5, PHYSICS)).toEqual(deviationFor(1, PHYSICS));
  });

  it('la desviación crece de forma monótona hacia los extremos', () => {
    const values = [0.1, 0.3, 0.5, 0.7, 0.9, 1].map((p) => deviationFor(p, PHYSICS).lateral);
    for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThan(values[i - 1] as number);
  });
});

describe('Plan de lanzamiento', () => {
  it('con pulso perfecto, el objetivo es el punto apuntado', () => {
    const aim = { x: 0.1, y: 0.0025, z: -0.1 };
    const plan = planLaunch(aim, 0, PHYSICS);
    expect(plan.target).toEqual(aim);
    expect(plan.origin).toEqual(PHYSICS.launch.origin);
    expect(plan.angularVelocity.y).toBe(PHYSICS.launch.spin);
  });

  it('soltar a la derecha manda la moneda a la derecha y corta', () => {
    const aim = { x: 0, y: 0.0025, z: -0.2 };
    const plan = planLaunch(aim, 1, PHYSICS);
    const distance = PHYSICS.launch.origin.z - aim.z;
    expect(plan.target.x).toBeCloseTo((PHYSICS.pulse.maxLateral * distance) / PHYSICS.pulse.referenceDistance, 5);
    expect(plan.target.z).toBeGreaterThan(aim.z);
  });

  it('el mismo mal pulso desvía más a los objetivos lejanos (error angular)', () => {
    const near = deviationFor(0.8, PHYSICS, 0.7).lateral;
    const far = deviationFor(0.8, PHYSICS, 1.2).lateral;
    expect(far / near).toBeCloseTo(1.2 / 0.7, 5);
  });

  it('la retícula se limita a la mesa más un margen', () => {
    const limit = PHYSICS.table.size / 2 + PHYSICS.launch.aimMargin;
    expect(clampAim({ x: 5, y: 0, z: -5 }, PHYSICS)).toEqual({ x: limit, y: 0, z: -limit });
  });

  it('el ápice sube con la distancia: caídas empinadas que pasan sobre el sapo', () => {
    const origin = PHYSICS.launch.origin;
    expect(apexFor(origin, { x: 0, y: 0, z: -0.25 }, PHYSICS)).toBeGreaterThan(
      apexFor(origin, { x: 0, y: 0, z: 0.25 }, PHYSICS),
    );
  });
});

describe('Geometría de la grilla', () => {
  it('convierte celdas en posiciones y posiciones en celdas', () => {
    expect(cellCenter({ row: 2, col: 2 }, PHYSICS)).toEqual({ x: 0, y: 0, z: 0 });
    const far = cellCenter({ row: 0, col: 1 }, PHYSICS);
    expect(far.z).toBeLessThan(0);
    expect(cellAt(far.x, far.z, PHYSICS)).toEqual({ row: 0, col: 1 });
    expect(cellAt(0.4, 0, PHYSICS)).toBeNull();
    expect(isOverTable(0.3, 0.3, PHYSICS)).toBe(true);
    expect(isOverTable(0.31, 0, PHYSICS)).toBe(false);
  });
});
