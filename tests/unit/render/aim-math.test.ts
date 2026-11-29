import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../../../src/config/physics';
import { planLaunch } from '../../../src/infrastructure/physics/LaunchModel';
import {
  aimTone,
  createRibbonBuffers,
  crossedCenter,
  pulseRingRadius,
  tablePath,
  writeRibbon,
} from '../../../src/infrastructure/render/aimMath';

const half = PHYSICS.table.size / 2;
const window = PHYSICS.pulse.perfectWindow;

describe('Línea de tiro: cinta', () => {
  it('cada punto da dos vértices, uno a cada lado, y el avance va de 0 a 1 por distancia', () => {
    const buffers = createRibbonBuffers(8);
    const points = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -0.1 },
      { x: 0, y: 0, z: -0.3 },
    ];
    expect(writeRibbon(points, buffers)).toBe((points.length - 1) * 6);
    expect([...buffers.side.slice(0, 6)]).toEqual([-1, 1, -1, 1, -1, 1]);
    expect(buffers.progress[0]).toBe(0);
    expect(buffers.progress[2]).toBeCloseTo(1 / 3);
    expect(buffers.progress[4]).toBeCloseTo(1);
    expect(buffers.distance[4]).toBeCloseTo(0.3);
  });

  it('los extremos usan su propio punto como vecino: la dirección nunca queda indefinida', () => {
    const buffers = createRibbonBuffers(4);
    writeRibbon(
      [
        { x: 0.1, y: 0, z: 0 },
        { x: 0.2, y: 0, z: 0 },
      ],
      buffers,
    );
    expect([...buffers.previous.slice(0, 3)]).toEqual([...buffers.position.slice(0, 3)]);
    expect([...buffers.next.slice(6, 9)]).toEqual([...buffers.position.slice(6, 9)]);
  });

  it('con menos de dos puntos no dibuja nada y nunca escribe más puntos que su capacidad', () => {
    const buffers = createRibbonBuffers(3);
    expect(writeRibbon([{ x: 0, y: 0, z: 0 }], buffers)).toBe(0);
    const many = Array.from({ length: 10 }, (_, i) => ({ x: 0, y: 0, z: -i * 0.01 }));
    expect(writeRibbon(many, buffers)).toBe(2 * 6);
  });
});

describe('Línea de tiro: camino sobre la mesa', () => {
  const origin = PHYSICS.launch.origin;

  it('entra por el borde delantero de la mesa y termina donde cae la moneda, sobre el tablero', () => {
    const plan = planLaunch({ x: -0.12, y: 0, z: -0.24 }, 0, PHYSICS);
    const path = tablePath(origin, plan.target, half, 0);
    const first = path[0];
    const last = path.at(-1);
    expect(first?.z).toBeCloseTo(half);
    expect(last?.x).toBeCloseTo(plan.target.x);
    expect(last?.z).toBeCloseTo(plan.target.z);
    expect(path.every((point) => point.y === 0)).toBe(true);
  });

  it('mientras se carga, la punta sigue la desviación del pulso: a la derecha y corto', () => {
    const aim = { x: 0, y: 0, z: -0.2 };
    const clean = tablePath(origin, planLaunch(aim, 0, PHYSICS).target, half, 0).at(-1);
    const off = tablePath(origin, planLaunch(aim, 0.9, PHYSICS).target, half, 0).at(-1);
    expect(off?.x ?? 0).toBeGreaterThan(clean?.x ?? 0);
    expect(off?.z ?? 0).toBeGreaterThan(clean?.z ?? 0);
  });

  it('un tiro corto a la primera fila conserva un largo mínimo y no desaparece', () => {
    const landing = { x: 0.12, y: 0, z: half + 0.005 };
    const path = tablePath(origin, landing, half, 0);
    expect(path.length).toBeGreaterThan(1);
    const first = path[0];
    const last = path.at(-1);
    const length = Math.hypot((last?.x ?? 0) - (first?.x ?? 0), (last?.z ?? 0) - (first?.z ?? 0));
    expect(length).toBeCloseTo(0.08, 3);
  });
});

describe('Línea de tiro: anillo de pulso y tono', () => {
  it('el anillo abraza la retícula en la ventana perfecta y se abre al alejarse del centro', () => {
    expect(pulseRingRadius(0, window, 0.03, 0.07)).toBe(0.03);
    expect(pulseRingRadius(window, window, 0.03, 0.07)).toBe(0.03);
    expect(pulseRingRadius(-1, window, 0.03, 0.07)).toBeCloseTo(0.1);
    const radii = [0.1, 0.3, 0.6, 0.9].map((pulse) => pulseRingRadius(pulse, window, 0.03, 0.07));
    expect(radii).toEqual([...radii].sort((a, b) => a - b));
    expect(pulseRingRadius(0.4, window, 0.03, 0.07)).toBe(pulseRingRadius(-0.4, window, 0.03, 0.07));
  });

  it('el tono pasa de amarillo a crema, naranja y magenta según cuánto se aleja la barra', () => {
    expect(aimTone(null, window)).toBe('close');
    expect(aimTone(0, window)).toBe('perfect');
    expect(aimTone(0.2, window)).toBe('close');
    expect(aimTone(-0.5, window)).toBe('wide');
    expect(aimTone(0.95, window)).toBe('far');
  });
});

describe('Línea de tiro: destello al centrar', () => {
  it('se enciende al caer en la ventana perfecta o al cruzar el centro entre dos cuadros', () => {
    expect(crossedCenter(null, 0.01, window)).toBe(true);
    // A 30 fps la barra puede saltar de un lado al otro del centro sin caer adentro.
    expect(crossedCenter(-0.2, 0.15, window)).toBe(true);
    expect(crossedCenter(0.3, 0.2, window)).toBe(false);
    expect(crossedCenter(null, 0.4, window)).toBe(false);
  });
});
