import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { PHYSICS, type Vec3Like } from '../../src/config/physics';
import type { BoardSnapshot } from '../../src/domain/snapshots';
import type { Cell, PlacedTarget, TargetKind } from '../../src/domain/types';
import { cellCenter } from '../../src/infrastructure/physics/geometry';
import { aimFor, baseBoard, throwAt } from '../support/physics';
import { HIT_CURVE_OFFSETS, SHORT_PER_LATERAL, type HitCurve, type HitCurveFile } from './model';

/**
 * Mide con la física real cuánto perdona cada objetivo: lanza la moneda al punto ideal corrido de costado
 * (y un poco corta, como hace la barra de pulso) y anota si entró. El resultado es una curva de acierto por
 * desplazamiento que la simulación de partidas combina con la habilidad del jugador.
 */

const OUT = new URL('../../docs/balance/hit-curves.json', import.meta.url);

/** Desplaza el punto apuntado como lo hace la barra: de costado y hacia el jugador. */
const shifted = (aim: Vec3Like, lateral: number): Vec3Like => {
  const origin = PHYSICS.launch.origin;
  const dx = aim.x - origin.x;
  const dz = aim.z - origin.z;
  const length = Math.hypot(dx, dz) || 1;
  const forward = { x: dx / length, z: dz / length };
  const right = { x: -forward.z, z: forward.x };
  const short = Math.abs(lateral) * SHORT_PER_LATERAL;
  return {
    x: aim.x + right.x * lateral - forward.x * short,
    y: aim.y,
    z: aim.z + right.z * lateral - forward.z * short,
  };
};

const distanceTo = (aim: Vec3Like): number =>
  Math.hypot(aim.x - PHYSICS.launch.origin.x, aim.z - PHYSICS.launch.origin.z);

/** Fases para las piezas que se mueven: el jugador no controla en qué momento cae la moneda. */
const phasesFor = (kind: TargetKind): number[] => {
  // Un cuarto de vuelta de la mariposa (aspas simétricas) y un ciclo completo del balancín, en pasos de 1/240 s.
  const steps = (seconds: number): number[] => [0, 1, 2, 3, 4, 5].map((i) => Math.round((i * seconds * 240) / 6));
  if (kind === 'butterfly') return steps(Math.PI / 2 / PHYSICS.butterfly.angularSpeed);
  if (kind === 'seesaw') return steps(PHYSICS.seesaw.period);
  return [0];
};

const measure = (target: PlacedTarget, board: BoardSnapshot): HitCurve => {
  const aim = aimFor(target);
  const hits: number[] = [];
  const phases = phasesFor(target.kind);
  for (const lateral of HIT_CURVE_OFFSETS) {
    let captured = 0;
    for (const waitSteps of phases) {
      const run = throwAt(shifted(aim, lateral), { board, waitSteps });
      const inTarget = run.report.outcomes.some(
        (outcome) =>
          outcome.kind === 'captured' && outcome.cell.row === target.cell.row && outcome.cell.col === target.cell.col,
      );
      if (inTarget) captured += 1;
    }
    hits.push(captured / phases.length);
  }
  return { kind: target.kind, cell: target.cell, value: target.value, distance: distanceTo(aim), hits };
};

const purchased = (kind: 'hole' | 'seesaw', cell: Cell, value: number): PlacedTarget => ({
  kind,
  value,
  cell,
  purchased: true,
  pieceId: kind === 'hole' ? 'extraHole' : 'seesaw',
  golden: false,
});

it('mide las curvas de acierto de cada objetivo', () => {
  const base = baseBoard();
  const curves: HitCurve[] = base.targets.map((target) => measure(target, base));

  // Piezas compradas en cada celda libre: un agujero extra y un balancín.
  const occupied = new Set(base.targets.map((t) => `${t.cell.row},${t.cell.col}`));
  for (let row = 0; row < base.rows; row++) {
    for (let col = 0; col < base.cols; col++) {
      if (occupied.has(`${row},${col}`)) continue;
      for (const [kind, value] of [
        ['hole', 100],
        ['seesaw', 250],
      ] as const) {
        const piece = purchased(kind, { row, col }, value);
        curves.push(measure(piece, { ...base, targets: [...base.targets, piece] }));
      }
    }
  }

  const file: HitCurveFile = {
    generatedAt: new Date().toISOString(),
    offsets: [...HIT_CURVE_OFFSETS],
    shortPerLateral: SHORT_PER_LATERAL,
    curves: curves.map((curve) => ({ ...curve, center: cellCenter(curve.cell, PHYSICS) })),
  };
  mkdirSync(new URL('.', OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(file, null, 1)}\n`);
});
