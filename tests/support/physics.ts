import { RUN_CONFIG } from '../../src/config';
import { PHYSICS, type PhysicsTuning, type Vec3Like } from '../../src/config/physics';
import { Board } from '../../src/domain/Board';
import type { BoardSnapshot } from '../../src/domain/snapshots';
import type { Cell, CoinType, PlacedTarget, ThrowReport } from '../../src/domain/types';
import { cellCenter } from '../../src/infrastructure/physics/geometry';
import { planLaunch, type LaunchPlan } from '../../src/infrastructure/physics/LaunchModel';
import { SapoPhysics, type PhysicsEventMap } from '../../src/infrastructure/physics/SapoPhysics';

export const REST_Y = PHYSICS.coin.thickness / 2;

export const baseBoard = (): BoardSnapshot => {
  const board = Board.fromLayout(RUN_CONFIG.board);
  return { rows: board.rows, cols: board.cols, targets: board.snapshot(), blocked: board.blockedCells() };
};

export const boardWith = (...extra: PlacedTarget[]): BoardSnapshot => {
  const base = baseBoard();
  return { ...base, targets: [...base.targets, ...extra] };
};

export const emptyBoard = (): BoardSnapshot => ({ rows: 5, cols: 5, targets: [], blocked: [] });

/** Punto al que hay que apuntar para cada tipo de objetivo con un tiro limpio. */
export const aimFor = (target: PlacedTarget, tuning: PhysicsTuning = PHYSICS): Vec3Like => {
  const center = cellCenter(target.cell, tuning);
  if (target.kind === 'toad') {
    return { x: center.x + tuning.toad.mouth.x, y: tuning.toad.mouth.y, z: center.z + tuning.toad.mouth.z };
  }
  // El puente se entra pasando justo bajo la viga.
  if (target.kind === 'bridge') return { x: center.x, y: REST_Y, z: center.z + 0.008 };
  return { x: center.x, y: REST_Y, z: center.z };
};

export const surfacePoint = (cell: Cell, dx = 0, dz = 0, tuning: PhysicsTuning = PHYSICS): Vec3Like => {
  const center = cellCenter(cell, tuning);
  return { x: center.x + dx, y: REST_Y, z: center.z + dz };
};

type Recorded = { [K in keyof PhysicsEventMap]: { type: K; payload: PhysicsEventMap[K] } }[keyof PhysicsEventMap];

export interface ThrowRun {
  readonly physics: SapoPhysics;
  readonly report: ThrowReport;
  readonly events: Recorded[];
  readonly plan: LaunchPlan;
  /** Altura máxima del centro de la moneda después del primer contacto. */
  readonly bounceHeight: number;
  /** Distancia horizontal recorrida desde el primer contacto hasta resolverse. */
  readonly slide: number;
}

export interface ThrowOptions {
  readonly coinType?: CoinType;
  readonly pulse?: number;
  readonly mouthClosed?: boolean;
  readonly board?: BoardSnapshot;
  readonly tuning?: PhysicsTuning;
  /** Pasos a simular antes de lanzar (para sincronizar piezas que se mueven). */
  readonly waitSteps?: number;
  readonly plan?: LaunchPlan;
}

const EVENT_TYPES: (keyof PhysicsEventMap)[] = [
  'coinLaunched',
  'coinImpact',
  'coinSplit',
  'toadTouched',
  'coinCaptured',
  'coinLost',
  'throwResolved',
];

export const createPhysics = (options: ThrowOptions = {}): { physics: SapoPhysics; events: Recorded[] } => {
  const physics = new SapoPhysics(options.tuning ?? PHYSICS);
  physics.setBoard(options.board ?? baseBoard());
  physics.setMouthClosed(options.mouthClosed ?? false);
  const events: Recorded[] = [];
  for (const type of EVENT_TYPES) {
    physics.events.on(type, (payload) => events.push({ type, payload } as Recorded));
  }
  return { physics, events };
};

/** Lanza una moneda a `aim` y simula hasta que se resuelve. */
export const throwAt = (aim: Vec3Like, options: ThrowOptions = {}): ThrowRun => {
  const tuning = options.tuning ?? PHYSICS;
  const { physics, events } = createPhysics(options);
  for (let i = 0; i < (options.waitSteps ?? 0); i++) physics.step();
  const plan = options.plan ?? planLaunch(aim, options.pulse ?? 0, tuning);
  physics.launch('t1', options.coinType ?? 'copper', plan);

  let contactAt: Vec3Like | null = null;
  let last: Vec3Like | null = null;
  let bounceHeight = 0;
  physics.events.on('coinImpact', (event) => {
    contactAt ??= event.position;
  });
  let steps = 0;
  while (physics.activeThrows > 0 && steps < 20 * 240) {
    physics.step();
    steps += 1;
    const views = physics.coinViews();
    if (views.length > 0) last = views[0]?.position ?? last;
    if (contactAt) for (const view of views) bounceHeight = Math.max(bounceHeight, view.position.y);
  }
  const resolved = events.find((event) => event.type === 'throwResolved');
  if (!resolved || resolved.type !== 'throwResolved') throw new Error('El lanzamiento no se resolvió');
  const start = contactAt as Vec3Like | null;
  const end = last as Vec3Like | null;
  const slide = start && end ? Math.hypot(end.x - start.x, end.z - start.z) : 0;
  return { physics, report: resolved.payload.report, events, plan, bounceHeight, slide };
};

export const eventsOf = <K extends keyof PhysicsEventMap>(run: { events: Recorded[] }, type: K): PhysicsEventMap[K][] =>
  run.events.filter((event) => event.type === type).map((event) => event.payload as PhysicsEventMap[K]);
