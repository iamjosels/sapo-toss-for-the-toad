import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../../src/config/physics';
import type { PlacedTarget } from '../../src/domain/types';
import { buildCaptureZones, findCapture } from '../../src/infrastructure/physics/CaptureZones';
import { cellCenter } from '../../src/infrastructure/physics/geometry';
import { planLaunch } from '../../src/infrastructure/physics/LaunchModel';
import {
  REST_Y,
  aimFor,
  baseBoard,
  boardWith,
  createPhysics,
  eventsOf,
  surfacePoint,
  throwAt,
} from '../support/physics';

const seesawPiece: PlacedTarget = {
  kind: 'seesaw',
  value: 250,
  cell: { row: 3, col: 1 },
  purchased: true,
  pieceId: 'seesaw',
  golden: false,
};
const extraHole: PlacedTarget = {
  kind: 'hole',
  value: 100,
  cell: { row: 3, col: 3 },
  purchased: true,
  pieceId: 'extraHole',
  golden: false,
};

describe('Física · capturas con pulso perfecto', () => {
  const targets = baseBoard().targets;

  it.each(
    targets.map((target) => [`${target.kind} ${target.value} en (${target.cell.row},${target.cell.col})`, target]),
  )('apuntar al centro captura en esa celda: %s', (_label, target) => {
    const run = throwAt(aimFor(target as PlacedTarget));
    expect(run.report.outcomes).toEqual([{ kind: 'captured', cell: (target as PlacedTarget).cell, part: 'whole' }]);
  });

  it('una pieza detrás del sapo queda tapada: el tiro bajo choca con el sapo', () => {
    const hidden: PlacedTarget = { ...extraHole, cell: { row: 0, col: 2 } };
    const run = throwAt(aimFor(hidden), { board: boardWith(hidden) });
    expect(eventsOf(run, 'coinImpact')[0]?.part).toBe('toad');
  });

  it('la pieza "agujero extra" captura en la celda donde se colocó', () => {
    const run = throwAt(aimFor(extraHole), { board: boardWith(extraHole) });
    expect(run.report.outcomes).toEqual([{ kind: 'captured', cell: extraHole.cell, part: 'whole' }]);
  });

  it('la boca del sapo da "¡SAPO!" sin tocar el cuerpo', () => {
    const toad = baseBoard().targets.find((target) => target.kind === 'toad') as PlacedTarget;
    const run = throwAt(aimFor(toad));
    expect(eventsOf(run, 'coinCaptured')[0]?.targetKind).toBe('toad');
    expect(run.report.toadTouched).toBe(false);
  });
});

describe('Física · reglas de la mesa', () => {
  const toad = baseBoard().targets.find((target) => target.kind === 'toad') as PlacedTarget;

  it('con la boca cerrada, la moneda rebota en la placa y no entra', () => {
    const run = throwAt(aimFor(toad), { mouthClosed: true });
    const toadCaptures = eventsOf(run, 'coinCaptured').filter((event) => event.targetKind === 'toad');
    expect(toadCaptures).toEqual([]);
    expect(run.report.toadTouched).toBe(true);
    expect(eventsOf(run, 'coinImpact')[0]?.part).toBe('toad');
  });

  it('una moneda muy rápida pasa por encima del agujero', () => {
    // Tiro rasante: el centro de la moneda pasa a 1 cm de la superficie, sobre el agujero, a 4.5 m/s.
    const hole = { row: 4, col: 3 };
    const center = cellCenter(hole, PHYSICS);
    const { physics, events } = createPhysics({ board: boardWith() });
    physics.launch('t1', 'copper', {
      origin: { x: center.x, y: 0.012, z: center.z - 0.08 },
      aim: center,
      target: center,
      velocity: { x: 0, y: 0, z: 4.5 },
      angularVelocity: { x: 0, y: 0, z: 0 },
      tilt: 0,
      flightTime: 0,
      apexY: 0,
    });
    physics.runUntilIdle();
    expect(events.filter((event) => event.type === 'coinCaptured')).toEqual([]);
    const resolved = events.find((event) => event.type === 'throwResolved');
    expect(resolved?.payload).toEqual({
      report: { throwId: 't1', outcomes: [{ kind: 'lost', reason: 'offTable', part: 'whole' }], toadTouched: false },
    });
  });

  it('la misma moneda, lenta, cae en el agujero', () => {
    const center = cellCenter({ row: 4, col: 3 }, PHYSICS);
    const { physics, events } = createPhysics({ board: boardWith() });
    physics.launch('t1', 'copper', {
      origin: { x: center.x, y: 0.012, z: center.z - 0.04 },
      aim: center,
      target: center,
      velocity: { x: 0, y: 0, z: 1.2 },
      angularVelocity: { x: 0, y: 0, z: 0 },
      tilt: 0,
      flightTime: 0,
      apexY: 0,
    });
    physics.runUntilIdle();
    expect(events.find((event) => event.type === 'coinCaptured')?.payload).toMatchObject({ cell: { row: 4, col: 3 } });
  });

  it('fuera de la mesa se pierde por caída', () => {
    const run = throwAt({ x: 0, y: REST_Y, z: 0.36 });
    expect(run.report.outcomes).toEqual([{ kind: 'lost', reason: 'offTable', part: 'whole' }]);
  });

  it('en la madera, la moneda se queda quieta y se pierde', () => {
    const run = throwAt(surfacePoint({ row: 3, col: 1 }));
    expect(run.report.outcomes).toEqual([{ kind: 'lost', reason: 'settled', part: 'whole' }]);
    expect(run.bounceHeight).toBeLessThan(0.08);
  });

  it('un tiro que no termina se corta por tiempo', () => {
    const tuning = { ...PHYSICS, resolve: { ...PHYSICS.resolve, settleTime: 999, timeout: 1.5 } };
    const run = throwAt(surfacePoint({ row: 3, col: 1 }), { tuning });
    expect(run.report.outcomes).toEqual([{ kind: 'lost', reason: 'timeout', part: 'whole' }]);
  });

  it('caer justo fuera del radio de captura no cuenta', () => {
    const run = throwAt(surfacePoint({ row: 0, col: 1 }, PHYSICS.capture.hole.radius + 0.004));
    expect(run.report.outcomes[0]?.kind).toBe('lost');
  });

  it('la viga del puente desvía los tiros que caen detrás de ella', () => {
    const run = throwAt(surfacePoint({ row: 2, col: 2 }, 0, -0.015));
    expect(eventsOf(run, 'coinImpact')[0]?.part).toBe('bridge');
    expect(eventsOf(run, 'coinCaptured').some((event) => event.targetKind === 'bridge')).toBe(false);
  });

  it('caer delante del puente, fuera de la abertura, no cuenta', () => {
    const run = throwAt(surfacePoint({ row: 2, col: 2 }, 0, 0.04));
    expect(run.report.outcomes).toEqual([{ kind: 'lost', reason: 'settled', part: 'whole' }]);
  });

  it('las aspas de la mariposa desvían los tiros que caen cerca del centro', () => {
    const run = throwAt(surfacePoint({ row: 3, col: 2 }, 0.04));
    expect(eventsOf(run, 'coinImpact')[0]?.part).toBe('butterfly');
  });

  it('el balancín abierto deja entrar la moneda y cerrado la rechaza', () => {
    const board = boardWith(seesawPiece);
    const aim = aimFor(seesawPiece);
    const flight = planLaunch(aim, 0, PHYSICS).flightTime;
    const stepsFor = (arrival: number) => Math.round((arrival - flight) / PHYSICS.fixedDt);

    const open = throwAt(aim, { board, waitSteps: stepsFor(PHYSICS.seesaw.period / 2) });
    expect(open.report.outcomes).toEqual([{ kind: 'captured', cell: seesawPiece.cell, part: 'whole' }]);
    expect(eventsOf(open, 'coinImpact')).toEqual([]);

    const closed = throwAt(aim, { board, waitSteps: stepsFor(PHYSICS.seesaw.period) });
    expect(eventsOf(closed, 'coinImpact')[0]?.part).toBe('seesaw');
  });

  it('rozar el cuerpo del sapo marca toadTouched', () => {
    const toadCenter = cellCenter({ row: 1, col: 2 }, PHYSICS);
    const run = throwAt({ x: 0, y: 0.13, z: toadCenter.z });
    expect(run.report.toadTouched).toBe(true);
    expect(eventsOf(run, 'toadTouched')).toHaveLength(1);
  });
});

describe('Física · fichas', () => {
  const wood = surfacePoint({ row: 3, col: 1 });

  it('la saltarina rebota mucho más alto que el cobre', () => {
    const copper = throwAt(wood);
    const bouncy = throwAt(wood, { coinType: 'bouncy' });
    expect(bouncy.bounceHeight).toBeGreaterThan(0.15);
    expect(bouncy.bounceHeight).toBeGreaterThan(copper.bounceHeight * 3);
  });

  it('el plomo se clava: rebota y se desliza menos que el cobre', () => {
    const copper = throwAt(wood);
    const lead = throwAt(wood, { coinType: 'lead' });
    expect(lead.bounceHeight).toBeLessThan(copper.bounceHeight);
    expect(lead.slide).toBeLessThan(copper.slide);
  });

  it('la partida se divide en dos mitades al primer contacto y el informe trae las dos', () => {
    const run = throwAt(wood, { coinType: 'split' });
    expect(eventsOf(run, 'coinSplit')).toEqual([{ throwId: 't1', parentId: 't1', halves: ['t1a', 't1b'] }]);
    expect(run.report.outcomes).toHaveLength(2);
    expect(run.report.outcomes.every((outcome) => outcome.part === 'half')).toBe(true);
  });

  it('una ficha partida capturada entera cuenta como una sola moneda', () => {
    const target = baseBoard().targets.find((t) => t.kind === 'hole') as PlacedTarget;
    const run = throwAt(aimFor(target), { coinType: 'split' });
    expect(run.report.outcomes).toEqual([{ kind: 'captured', cell: target.cell, part: 'whole' }]);
    expect(eventsOf(run, 'coinSplit')).toEqual([]);
  });
});

describe('Física · eventos, determinismo y rendimiento', () => {
  it('cada lanzamiento empieza con coinLaunched y termina con throwResolved', () => {
    const run = throwAt(surfacePoint({ row: 3, col: 1 }));
    expect(run.events[0]?.type).toBe('coinLaunched');
    expect(run.events.at(-1)?.type).toBe('throwResolved');
  });

  it('un golpe produce un solo evento de impacto por cuerpo aunque haya varios puntos de contacto', () => {
    const run = throwAt(surfacePoint({ row: 3, col: 1 }));
    const firsts = eventsOf(run, 'coinImpact').filter((event) => event.first);
    expect(firsts).toHaveLength(1);
    expect(firsts[0]?.speed).toBeGreaterThan(2);
  });

  it('con los mismos datos, el mismo resultado', () => {
    const aim = { x: 0.03, y: 0.13, z: cellCenter({ row: 1, col: 2 }, PHYSICS).z + 0.01 };
    const a = throwAt(aim, { coinType: 'split' });
    const b = throwAt(aim, { coinType: 'split' });
    expect(a.report).toEqual(b.report);
    expect(a.events).toEqual(b.events);
  });

  it('no acepta dos lanzamientos con el mismo id y clearCoins limpia todo', () => {
    const { physics } = createPhysics();
    const plan = planLaunch(surfacePoint({ row: 3, col: 1 }), 0, PHYSICS);
    physics.launch('t1', 'copper', plan);
    expect(() => physics.launch('t1', 'copper', plan)).toThrow();
    physics.clearCoins();
    expect(physics.activeCoins).toBe(0);
    expect(physics.activeThrows).toBe(0);
  });

  it('reconstruir el tablero no duplica cuerpos ni zonas', () => {
    const { physics } = createPhysics();
    physics.setBoard(boardWith(extraHole));
    physics.setBoard(boardWith(extraHole));
    expect(physics.captureZones()).toHaveLength(baseBoard().targets.length + 1);
    expect(physics.movingPieceViews()).toEqual([expect.objectContaining({ kind: 'butterfly' })]);
  });

  it('las zonas de captura ignoran monedas altas o rápidas', () => {
    const zones = buildCaptureZones(baseBoard(), PHYSICS);
    const hole = cellCenter({ row: 0, col: 1 }, PHYSICS);
    const context = { mouthClosed: false, seesawAngle: () => 0 };
    expect(findCapture(zones, { ...hole, y: 0.01 }, { x: 0, y: -1, z: -1 }, context, PHYSICS)?.cell).toEqual({
      row: 0,
      col: 1,
    });
    expect(findCapture(zones, { ...hole, y: 0.05 }, { x: 0, y: -1, z: -1 }, context, PHYSICS)).toBeNull();
    expect(findCapture(zones, { ...hole, y: 0.01 }, { x: 0, y: 0, z: -5 }, context, PHYSICS)).toBeNull();
  });

  it('10 monedas activas a la vez cuestan menos de 2 ms por fotograma (4 pasos)', () => {
    const tuning = { ...PHYSICS, resolve: { ...PHYSICS.resolve, settleTime: 999 } };
    const { physics } = createPhysics({ tuning });
    // Celdas libres y alcanzables (la (0,2) queda tapada por el sapo).
    const cells = [
      [0, 0],
      [0, 4],
      [1, 1],
      [1, 3],
      [2, 1],
      [2, 3],
      [3, 0],
      [3, 3],
      [3, 4],
      [4, 0],
    ] as const;
    cells.forEach(([row, col], i) => {
      // Cada moneda sale de una mano distinta, alineada con su celda, para que las trayectorias no se crucen.
      const target = surfacePoint({ row, col });
      const origin = { ...tuning.launch.origin, x: target.x + (i % 2 === 0 ? -0.02 : 0.02) };
      physics.launch(`t${i}`, 'copper', planLaunch(target, 0, { ...tuning, launch: { ...tuning.launch, origin } }));
    });
    for (let i = 0; i < 170; i++) physics.step();
    expect(physics.activeCoins).toBe(10);
    const frames = 120;
    const start = performance.now();
    for (let frame = 0; frame < frames; frame++) for (let s = 0; s < 4; s++) physics.step();
    const perFrame = (performance.now() - start) / frames;
    expect(physics.activeCoins).toBe(10);
    // 2 ms por cuadro en una PC de desarrollo. Los runners de CI comparten CPU y son 2 a 3 veces más lentos:
    // ahí el umbral solo detecta regresiones grandes, no mide el rendimiento real.
    const budgetMs = process.env.CI ? 8 : 2;
    expect(perFrame).toBeLessThan(budgetMs);
  });
});
