import type { GSSolver } from 'cannon-es';
import {
  Body,
  Box,
  ContactMaterial,
  Cylinder,
  Material,
  Plane,
  Quaternion,
  SAPBroadphase,
  Sphere,
  Vec3,
  World,
  type ContactEquation,
} from 'cannon-es';
import { COINS, type CoinPhysics } from '../../config/coins';
import type { PhysicsTuning, SurfaceTuning, Vec3Like } from '../../config/physics';
import type { BoardSnapshot } from '../../domain/snapshots';
import {
  COIN_TYPES,
  type Cell,
  type CoinOutcome,
  type CoinPart,
  type CoinType,
  type LossReason,
  type TargetKind,
  type ThrowReport,
} from '../../domain/types';
import { EventBus } from '../../shared/EventBus';
import { buildCaptureZones, findCapture, type CaptureZone } from './CaptureZones';
import { cellCenter, isOverTable } from './geometry';
import type { LaunchPlan } from './LaunchModel';

export type SurfaceKind = 'wood' | 'bronze' | 'coin';
export type BodyPart = 'table' | 'wall' | 'toad' | 'bridge' | 'butterfly' | 'seesaw' | 'coin';

/** Eventos que publica la física. Solo describen qué pasó; los puntos los decide el dominio. */
export interface PhysicsEventMap {
  coinLaunched: { readonly throwId: string; readonly coinId: string; readonly coinType: CoinType };
  coinImpact: {
    readonly throwId: string;
    readonly coinId: string;
    readonly surface: SurfaceKind;
    readonly part: BodyPart;
    readonly speed: number;
    readonly position: Vec3Like;
    readonly first: boolean;
  };
  coinSplit: { readonly throwId: string; readonly parentId: string; readonly halves: readonly [string, string] };
  toadTouched: { readonly throwId: string; readonly coinId: string };
  coinCaptured: {
    readonly throwId: string;
    readonly coinId: string;
    readonly cell: Cell;
    readonly targetKind: TargetKind;
    readonly part: CoinPart;
    readonly position: Vec3Like;
  };
  coinLost: {
    readonly throwId: string;
    readonly coinId: string;
    readonly reason: LossReason;
    readonly part: CoinPart;
    readonly position: Vec3Like;
  };
  throwResolved: { readonly report: ThrowReport };
}

export interface CoinView {
  readonly id: string;
  readonly throwId: string;
  readonly coinType: CoinType;
  readonly part: CoinPart;
  readonly position: Vec3Like;
  readonly quaternion: { readonly x: number; readonly y: number; readonly z: number; readonly w: number };
}

export interface MovingPieceView {
  readonly cell: Cell;
  readonly kind: 'butterfly' | 'seesaw';
  /** Butterfly: giro sobre y. Seesaw: apertura de la tapa. */
  readonly angle: number;
}

interface BodyTag {
  readonly surface: SurfaceKind;
  readonly part: BodyPart;
  readonly coinId?: string;
}

interface CoinState {
  readonly id: string;
  readonly throwId: string;
  readonly coinType: CoinType;
  readonly part: CoinPart;
  readonly body: Body;
  readonly physics: CoinPhysics;
  contacted: boolean;
  touchedToad: boolean;
  stillTime: number;
  age: number;
}

interface ThrowState {
  readonly id: string;
  readonly order: string[];
  readonly outcomes: Map<string, CoinOutcome>;
  toadTouched: boolean;
}

interface PendingContact {
  readonly coin: CoinState;
  readonly other: Body;
  readonly tag: BodyTag;
  speed: number;
}

interface MovingPiece {
  readonly cell: Cell;
  readonly kind: 'butterfly' | 'seesaw';
  readonly body: Body;
}

const GROUP_TABLE = 1;
const GROUP_SCENERY = 2;
const GROUP_COIN = 4;
const MASK_COIN_ON_TABLE = GROUP_TABLE | GROUP_SCENERY | GROUP_COIN;
const MASK_COIN_OFF_TABLE = GROUP_SCENERY | GROUP_COIN;
const X_AXIS = new Vec3(1, 0, 0);
const Y_AXIS = new Vec3(0, 1, 0);

const tagOf = (body: Body): BodyTag | undefined => (body as Body & { tag?: BodyTag }).tag;
const setTag = (body: Body, tag: BodyTag): Body => {
  (body as Body & { tag?: BodyTag }).tag = tag;
  return body;
};
const toVec3 = (v: Vec3Like): Vec3 => new Vec3(v.x, v.y, v.z);
const plain = (v: Vec3): Vec3Like => ({ x: v.x, y: v.y, z: v.z });

/**
 * Simulación de la mesa de sapo con cannon-es, a escala real y con paso fijo. Se puede ejecutar en Node
 * sin navegador. No sabe nada de puntajes: informa capturas, pérdidas y contactos.
 */
export class SapoPhysics {
  readonly events = new EventBus<PhysicsEventMap>();
  private readonly world: World;
  private readonly surfaceMaterials: Record<SurfaceKind, Material>;
  private readonly coinMaterials: Record<CoinType, Material>;
  private readonly coins = new Map<string, CoinState>();
  private readonly throws = new Map<string, ThrowState>();
  private readonly pendingContacts: PendingContact[] = [];
  private targetBodies: Body[] = [];
  private movingPieces: MovingPiece[] = [];
  private zones: CaptureZone[] = [];
  private mouthPlate: Body | null = null;
  private mouthClosed = false;
  private time = 0;

  constructor(private readonly tuning: PhysicsTuning) {
    this.world = new World({ gravity: new Vec3(0, tuning.gravity, 0) });
    this.world.broadphase = new SAPBroadphase(this.world);
    (this.world.solver as GSSolver).iterations = tuning.solverIterations;
    this.world.allowSleep = false;
    // Sin reducción de fricción a propósito: cannon-es estima la fricción con la gravedad y no con el golpe.
    // Al sumar los puntos de contacto de una moneda plana se aproxima la fricción de impacto real
    // (la moneda cae y se queda a unos 2 cm). Con la reducción activada, las monedas patinan 30 cm.

    this.surfaceMaterials = { wood: new Material('wood'), bronze: new Material('bronze'), coin: new Material('coin') };
    this.coinMaterials = Object.fromEntries(COIN_TYPES.map((type) => [type, new Material(`coin-${type}`)])) as Record<
      CoinType,
      Material
    >;
    this.createContactMaterials();
    this.createTable();
  }

  // ---------------------------------------------------------------- configuración de la mesa

  /** Reconstruye objetivos y piezas a partir del tablero del dominio. Llamar solo sin monedas en juego. */
  setBoard(board: BoardSnapshot): void {
    for (const body of this.targetBodies) this.world.removeBody(body);
    this.targetBodies = [];
    this.movingPieces = [];
    if (this.mouthPlate) this.world.removeBody(this.mouthPlate);
    this.mouthPlate = null;

    for (const target of board.targets) {
      const center = cellCenter(target.cell, this.tuning);
      switch (target.kind) {
        case 'toad':
          this.createToad(center);
          break;
        case 'bridge':
          this.createBridge(center);
          break;
        case 'butterfly':
          this.movingPieces.push({ cell: target.cell, kind: 'butterfly', body: this.createButterfly(center) });
          break;
        case 'seesaw':
          this.movingPieces.push({ cell: target.cell, kind: 'seesaw', body: this.createSeesaw(center) });
          break;
        case 'hole':
          break;
      }
    }
    this.zones = buildCaptureZones(board, this.tuning);
    this.applyMouth();
    this.updateMovingPieces();
  }

  /** Con Don Cerrojo, una placa tapa la boca y el sensor deja de contar. */
  setMouthClosed(closed: boolean): void {
    this.mouthClosed = closed;
    this.applyMouth();
  }

  get isMouthClosed(): boolean {
    return this.mouthClosed;
  }

  // ---------------------------------------------------------------- lanzamientos

  launch(throwId: string, coinType: CoinType, plan: LaunchPlan): string {
    if (this.throws.has(throwId)) throw new Error(`El lanzamiento ${throwId} ya está en juego`);
    const throwState: ThrowState = { id: throwId, order: [], outcomes: new Map(), toadTouched: false };
    this.throws.set(throwId, throwState);
    const tilt = new Quaternion().setFromAxisAngle(X_AXIS, -plan.tilt);
    const spin = tilt.vmult(toVec3(plan.angularVelocity));
    const coin = this.createCoin(
      throwId,
      throwId,
      coinType,
      'whole',
      toVec3(plan.origin),
      toVec3(plan.velocity),
      spin,
      tilt,
    );
    throwState.order.push(coin.id);
    this.events.emit('coinLaunched', { throwId, coinId: coin.id, coinType });
    return coin.id;
  }

  /** Avanza exactamente un paso fijo. */
  step(): void {
    this.updateMovingPieces();
    this.world.step(this.tuning.fixedDt);
    this.time += this.tuning.fixedDt;
    this.processContacts();
    this.checkCoins();
  }

  /** Avanza hasta que se resuelvan todos los lanzamientos o pase `maxSeconds`. Útil en pruebas. */
  runUntilIdle(maxSeconds = 12): number {
    let steps = 0;
    const limit = Math.ceil(maxSeconds / this.tuning.fixedDt);
    while (this.throws.size > 0 && steps < limit) {
      this.step();
      steps += 1;
    }
    return steps;
  }

  /** Quita todas las monedas sin resolverlas (por ejemplo, al reiniciar la partida). */
  clearCoins(): void {
    for (const coin of this.coins.values()) this.world.removeBody(coin.body);
    this.coins.clear();
    this.throws.clear();
    this.pendingContacts.length = 0;
  }

  // ---------------------------------------------------------------- lectura

  get elapsed(): number {
    return this.time;
  }

  get activeThrows(): number {
    return this.throws.size;
  }

  get activeCoins(): number {
    return this.coins.size;
  }

  coinViews(): CoinView[] {
    return [...this.coins.values()].map((coin) => ({
      id: coin.id,
      throwId: coin.throwId,
      coinType: coin.coinType,
      part: coin.part,
      position: plain(coin.body.position),
      quaternion: {
        x: coin.body.quaternion.x,
        y: coin.body.quaternion.y,
        z: coin.body.quaternion.z,
        w: coin.body.quaternion.w,
      },
    }));
  }

  movingPieceViews(): MovingPieceView[] {
    return this.movingPieces.map((piece) => ({
      cell: piece.cell,
      kind: piece.kind,
      angle: piece.kind === 'butterfly' ? this.butterflyAngle(this.time) : this.seesawAngle(this.time),
    }));
  }

  /** Apertura de la tapa del balancín en un instante: 0 cerrada, `maxAngle` abierta. */
  seesawAngle(time: number): number {
    const { maxAngle, period } = this.tuning.seesaw;
    return maxAngle * (0.5 - 0.5 * Math.cos((2 * Math.PI * time) / period));
  }

  butterflyAngle(time: number): number {
    return this.tuning.butterfly.angularSpeed * time;
  }

  captureZones(): readonly CaptureZone[] {
    return this.zones;
  }

  // ---------------------------------------------------------------- construcción

  private createContactMaterials(): void {
    const surfaces: [SurfaceKind, SurfaceTuning][] = [
      ['wood', this.tuning.surfaces.wood],
      ['bronze', this.tuning.surfaces.bronze],
      ['coin', this.tuning.surfaces.coin],
    ];
    for (const type of COIN_TYPES) {
      const physics = COINS[type].physics;
      for (const [kind, surface] of surfaces) {
        this.world.addContactMaterial(
          new ContactMaterial(this.coinMaterials[type], this.surfaceMaterials[kind], {
            friction: Math.sqrt(physics.friction * surface.friction),
            restitution: Math.min(0.95, physics.restitution * surface.restitutionScale),
          }),
        );
      }
      for (const other of COIN_TYPES) {
        const otherPhysics = COINS[other].physics;
        this.world.addContactMaterial(
          new ContactMaterial(this.coinMaterials[type], this.coinMaterials[other], {
            friction: Math.sqrt(physics.friction * otherPhysics.friction),
            restitution: Math.min(0.95, Math.sqrt(physics.restitution * otherPhysics.restitution)),
          }),
        );
      }
    }
  }

  private staticBody(surface: SurfaceKind, part: BodyPart, group = GROUP_SCENERY): Body {
    const body = new Body({ mass: 0, type: Body.STATIC, material: this.surfaceMaterials[surface] });
    body.collisionFilterGroup = group;
    body.collisionFilterMask = GROUP_COIN;
    return setTag(body, { surface, part });
  }

  private createTable(): void {
    const { size, wallHeight, wallThickness } = this.tuning.table;
    const half = size / 2;
    const surface = this.staticBody('wood', 'table', GROUP_TABLE);
    surface.addShape(new Plane());
    surface.quaternion.setFromAxisAngle(X_AXIS, -Math.PI / 2);
    this.world.addBody(surface);

    const walls = this.staticBody('wood', 'wall');
    const sideHalf = new Vec3(wallThickness / 2, wallHeight / 2, half + wallThickness);
    walls.addShape(new Box(sideHalf), new Vec3(-half - wallThickness / 2, wallHeight / 2, 0));
    walls.addShape(new Box(sideHalf), new Vec3(half + wallThickness / 2, wallHeight / 2, 0));
    walls.addShape(
      new Box(new Vec3(half, wallHeight / 2, wallThickness / 2)),
      new Vec3(0, wallHeight / 2, -half - wallThickness / 2),
    );
    this.world.addBody(walls);
  }

  private addTargetBody(body: Body): Body {
    this.world.addBody(body);
    this.targetBodies.push(body);
    return body;
  }

  private createToad(center: Vec3Like): void {
    const { body, head, eyes } = this.tuning.toad;
    const toad = this.staticBody('bronze', 'toad');
    toad.position.set(center.x, center.y, center.z);
    toad.addShape(new Sphere(body.radius), toVec3(body.center));
    toad.addShape(new Sphere(head.radius), toVec3(head.center));
    toad.addShape(new Sphere(eyes.radius), toVec3(eyes.center));
    toad.addShape(new Sphere(eyes.radius), new Vec3(-eyes.center.x, eyes.center.y, eyes.center.z));
    this.addTargetBody(toad);

    const plate = this.staticBody('bronze', 'toad');
    plate.position.set(center.x, center.y, center.z);
    plate.addShape(new Box(toVec3(this.tuning.toad.bar.halfExtents)), toVec3(this.tuning.toad.bar.center));
    this.mouthPlate = plate;
  }

  private createBridge(center: Vec3Like): void {
    const { postHalfExtents, postOffsetX, beamHalfExtents } = this.tuning.bridge;
    const bridge = this.staticBody('bronze', 'bridge');
    bridge.position.set(center.x, center.y, center.z);
    const post = new Box(toVec3(postHalfExtents));
    bridge.addShape(post, new Vec3(-postOffsetX, postHalfExtents.y, 0));
    bridge.addShape(post, new Vec3(postOffsetX, postHalfExtents.y, 0));
    bridge.addShape(new Box(toVec3(beamHalfExtents)), new Vec3(0, postHalfExtents.y * 2 + beamHalfExtents.y, 0));
    this.addTargetBody(bridge);
  }

  private kinematicBody(part: BodyPart): Body {
    const body = new Body({ mass: 0, type: Body.KINEMATIC, material: this.surfaceMaterials.bronze });
    body.collisionFilterGroup = GROUP_SCENERY;
    body.collisionFilterMask = GROUP_COIN;
    return setTag(body, { surface: 'bronze', part });
  }

  private createButterfly(center: Vec3Like): Body {
    const { blades, innerRadius, outerRadius, bladeHalfThickness, bladeHalfHeight, height } = this.tuning.butterfly;
    const butterfly = this.kinematicBody('butterfly');
    butterfly.position.set(center.x, height, center.z);
    const halfLength = (outerRadius - innerRadius) / 2;
    const mid = innerRadius + halfLength;
    for (let i = 0; i < blades; i++) {
      const angle = (i / blades) * Math.PI * 2;
      const orientation = new Quaternion().setFromAxisAngle(Y_AXIS, angle);
      const offset = orientation.vmult(new Vec3(mid, 0, 0));
      butterfly.addShape(new Box(new Vec3(halfLength, bladeHalfHeight, bladeHalfThickness)), offset, orientation);
    }
    return this.addTargetBody(butterfly);
  }

  /** Tapa con bisagra en el borde trasero del agujero. Al abrirse, levanta el borde que mira al jugador. */
  private createSeesaw(center: Vec3Like): Body {
    const { halfExtents } = this.tuning.seesaw;
    const seesaw = this.kinematicBody('seesaw');
    seesaw.position.set(center.x, halfExtents.y, center.z - halfExtents.z);
    seesaw.addShape(new Box(toVec3(halfExtents)), new Vec3(0, 0, halfExtents.z));
    return this.addTargetBody(seesaw);
  }

  private applyMouth(): void {
    const plate = this.mouthPlate;
    if (!plate) return;
    const inWorld = this.world.bodies.includes(plate);
    if (this.mouthClosed && !inWorld) this.world.addBody(plate);
    if (!this.mouthClosed && inWorld) this.world.removeBody(plate);
  }

  private updateMovingPieces(): void {
    const t = this.time;
    for (const piece of this.movingPieces) {
      if (piece.kind === 'butterfly') {
        piece.body.quaternion.setFromAxisAngle(Y_AXIS, this.butterflyAngle(t));
        piece.body.angularVelocity.set(0, this.tuning.butterfly.angularSpeed, 0);
      } else {
        const { maxAngle, period } = this.tuning.seesaw;
        const omega = (2 * Math.PI) / period;
        const rate = maxAngle * 0.5 * omega * Math.sin(omega * t);
        piece.body.quaternion.setFromAxisAngle(X_AXIS, -this.seesawAngle(t));
        piece.body.angularVelocity.set(-rate, 0, 0);
      }
    }
  }

  private createCoin(
    id: string,
    throwId: string,
    coinType: CoinType,
    part: CoinPart,
    position: Vec3,
    velocity: Vec3,
    angularVelocity: Vec3,
    quaternion: Quaternion,
  ): CoinState {
    const { radius, thickness, mass, segments, halfRadiusFactor } = this.tuning.coin;
    const physics = COINS[coinType].physics;
    const isHalf = part === 'half';
    const body = new Body({
      mass: mass * physics.massFactor * (isHalf ? 0.5 : 1),
      material: this.coinMaterials[coinType],
      shape: new Cylinder(
        radius * (isHalf ? halfRadiusFactor : 1),
        radius * (isHalf ? halfRadiusFactor : 1),
        thickness,
        segments,
      ),
    });
    body.collisionFilterGroup = GROUP_COIN;
    body.collisionFilterMask = MASK_COIN_ON_TABLE;
    body.position.copy(position);
    body.velocity.copy(velocity);
    body.angularVelocity.copy(angularVelocity);
    body.quaternion.copy(quaternion);
    // En el aire no hay amortiguación: así el solver balístico es exacto. Se activa al primer contacto.
    body.linearDamping = 0;
    body.angularDamping = 0;
    setTag(body, { surface: 'coin', part: 'coin', coinId: id });

    const coin: CoinState = {
      id,
      throwId,
      coinType,
      part,
      body,
      physics,
      contacted: false,
      touchedToad: false,
      stillTime: 0,
      age: 0,
    };
    body.addEventListener('collide', (event: { body: Body; contact: ContactEquation }) => {
      const tag = tagOf(event.body);
      if (!tag) return;
      const speed = Math.abs(event.contact.getImpactVelocityAlongNormal());
      // cannon-es emite un evento por cada punto de contacto; se agrupa por cuerpo y se guarda el más fuerte.
      const existing = this.pendingContacts.find((pending) => pending.coin === coin && pending.other === event.body);
      if (existing) existing.speed = Math.max(existing.speed, speed);
      else this.pendingContacts.push({ coin, other: event.body, tag, speed });
    });
    this.world.addBody(body);
    this.coins.set(id, coin);
    return coin;
  }

  // ---------------------------------------------------------------- después de cada paso

  private processContacts(): void {
    const contacts = this.pendingContacts.splice(0, this.pendingContacts.length);
    const splitQueue: CoinState[] = [];
    for (const { coin, tag, speed } of contacts) {
      if (!this.coins.has(coin.id)) continue;
      const first = !coin.contacted;
      this.events.emit('coinImpact', {
        throwId: coin.throwId,
        coinId: coin.id,
        surface: tag.surface,
        part: tag.part,
        speed,
        position: plain(coin.body.position),
        first,
      });
      if (tag.part === 'toad' && !coin.touchedToad) {
        coin.touchedToad = true;
        const throwState = this.throws.get(coin.throwId);
        if (throwState) throwState.toadTouched = true;
        this.events.emit('toadTouched', { throwId: coin.throwId, coinId: coin.id });
      }
      if (!first) continue;
      coin.contacted = true;
      coin.body.linearDamping = coin.physics.linearDamping;
      coin.body.angularDamping = coin.physics.angularDamping;
      if (coin.physics.firstBounceBoost > 0) {
        // Rebote determinista: no depende de si la moneda cayó plana o de canto.
        const bounce = Math.max(coin.body.velocity.y, coin.physics.restitution * speed);
        coin.body.velocity.y = bounce + coin.physics.firstBounceBoost;
      }
      if (coin.physics.splitsOnFirstContact && coin.part === 'whole') splitQueue.push(coin);
    }
    for (const coin of splitQueue) this.split(coin);
  }

  private split(parent: CoinState): void {
    const throwState = this.throws.get(parent.throwId);
    if (!throwState) return;
    const { splitKick, splitOffset } = this.tuning.coin;
    const v = parent.body.velocity;
    const horizontal = Math.hypot(v.x, v.z);
    const right = horizontal > 1e-4 ? new Vec3(-v.z / horizontal, 0, v.x / horizontal) : new Vec3(1, 0, 0);
    const ids: [string, string] = [`${parent.id}a`, `${parent.id}b`];

    this.world.removeBody(parent.body);
    this.coins.delete(parent.id);
    const index = throwState.order.indexOf(parent.id);
    throwState.order.splice(index, 1, ...ids);

    ids.forEach((id, i) => {
      const sign = i === 0 ? -1 : 1;
      const position = parent.body.position.vadd(right.scale(sign * splitOffset)).vadd(new Vec3(0, 0.004, 0));
      const velocity = v.vadd(right.scale(sign * splitKick));
      const half = this.createCoin(
        id,
        parent.throwId,
        parent.coinType,
        'half',
        position,
        velocity,
        parent.body.angularVelocity.clone(),
        parent.body.quaternion.clone(),
      );
      half.contacted = true;
      half.touchedToad = parent.touchedToad;
      half.body.linearDamping = half.physics.linearDamping;
      half.body.angularDamping = half.physics.angularDamping;
    });
    this.events.emit('coinSplit', { throwId: parent.throwId, parentId: parent.id, halves: ids });
  }

  private checkCoins(): void {
    const dt = this.tuning.fixedDt;
    const { settleSpeed, settleAngularSpeed, settleTime, timeout } = this.tuning.resolve;
    const context = {
      mouthClosed: this.mouthClosed,
      seesawAngle: () => this.seesawAngle(this.time),
    };
    for (const coin of [...this.coins.values()]) {
      const { body } = coin;
      coin.age += dt;
      const p = body.position;

      const over = isOverTable(p.x, p.z, this.tuning);
      if (!over && body.collisionFilterMask === MASK_COIN_ON_TABLE) body.collisionFilterMask = MASK_COIN_OFF_TABLE;
      if (over && p.y > -0.002 && body.collisionFilterMask === MASK_COIN_OFF_TABLE) {
        body.collisionFilterMask = MASK_COIN_ON_TABLE;
      }
      if (over) this.preventTunneling(coin);

      if (p.y < -this.tuning.table.dropDepth || Math.abs(p.x) > 3 || Math.abs(p.z) > 3) {
        this.resolveLost(coin, 'offTable');
        continue;
      }

      const zone = findCapture(this.zones, p, body.velocity, context, this.tuning);
      if (zone) {
        this.resolveCaptured(coin, zone);
        continue;
      }

      const still = body.velocity.length() < settleSpeed && body.angularVelocity.length() < settleAngularSpeed;
      coin.stillTime = still && coin.contacted ? coin.stillTime + dt : 0;
      if (coin.stillTime >= settleTime) {
        this.resolveLost(coin, 'settled');
        continue;
      }
      if (coin.age >= timeout) this.resolveLost(coin, 'timeout');
    }
  }

  /**
   * Colisión continua contra la superficie. A 4 m/s la moneda baja 1.7 cm por paso y puede hundirse varios
   * milímetros antes de que el solver la vea; el empuje de salida le daba un rebote distinto según el ángulo.
   * Si atravesó el plano, se retrocede por su propia trayectoria hasta el punto de contacto.
   */
  private preventTunneling(coin: CoinState): void {
    const { body, part } = coin;
    const vy = body.velocity.y;
    if (vy >= 0) return;
    const radius = this.tuning.coin.radius * (part === 'half' ? this.tuning.coin.halfRadiusFactor : 1);
    const axis = body.quaternion.vmult(Y_AXIS);
    const reach =
      radius * Math.sqrt(Math.max(0, 1 - axis.y * axis.y)) + (this.tuning.coin.thickness / 2) * Math.abs(axis.y);
    const depth = reach - body.position.y;
    // Se deja una penetración mínima para que el siguiente paso genere el contacto y aplique el rebote.
    const keep = 0.0003;
    if (depth <= keep * 2) return;
    const rewind = Math.min((depth - keep) / -vy, this.tuning.fixedDt);
    body.position.x -= body.velocity.x * rewind;
    body.position.y -= vy * rewind;
    body.position.z -= body.velocity.z * rewind;
  }

  private resolveCaptured(coin: CoinState, zone: CaptureZone): void {
    this.removeCoin(coin);
    this.events.emit('coinCaptured', {
      throwId: coin.throwId,
      coinId: coin.id,
      cell: { ...zone.cell },
      targetKind: zone.targetKind,
      part: coin.part,
      position: plain(coin.body.position),
    });
    this.recordOutcome(coin, { kind: 'captured', cell: { ...zone.cell }, part: coin.part });
  }

  private resolveLost(coin: CoinState, reason: LossReason): void {
    this.removeCoin(coin);
    this.events.emit('coinLost', {
      throwId: coin.throwId,
      coinId: coin.id,
      reason,
      part: coin.part,
      position: plain(coin.body.position),
    });
    this.recordOutcome(coin, { kind: 'lost', reason, part: coin.part });
  }

  private removeCoin(coin: CoinState): void {
    this.world.removeBody(coin.body);
    this.coins.delete(coin.id);
  }

  private recordOutcome(coin: CoinState, outcome: CoinOutcome): void {
    const throwState = this.throws.get(coin.throwId);
    if (!throwState) return;
    throwState.outcomes.set(coin.id, outcome);
    if (throwState.order.every((id) => throwState.outcomes.has(id))) {
      this.throws.delete(throwState.id);
      const report: ThrowReport = {
        throwId: throwState.id,
        outcomes: throwState.order.map((id) => throwState.outcomes.get(id) as CoinOutcome),
        toadTouched: throwState.toadTouched,
      };
      this.events.emit('throwResolved', { report });
    }
  }
}
