import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  RingGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import type { PhysicsTuning } from '../../../config/physics';
import type { BoardSnapshot } from '../../../domain/snapshots';
import type { Cell } from '../../../domain/types';
import { cellCenter } from '../../physics/geometry';
import type { Materials } from '../materials';
import { ToadModel } from './ToadModel';
import type { ToadSkin } from '../../../domain/types';

interface MovingTarget {
  readonly cell: Cell;
  readonly kind: 'butterfly' | 'seesaw';
  readonly pivot: Group;
}

/**
 * Objetivos de la mesa construidos a partir del tablero del dominio: agujeros con aro de bronce, el puente,
 * la mariposa, el balancín y el sapo. Las piezas compradas aparecen en su celda con la misma regla.
 */
export class TargetModels {
  readonly group = new Group();
  private moving: MovingTarget[] = [];
  private toadModel: ToadModel | null = null;
  /** El sapo se crea una sola vez y se reubica: reconstruir el tablero no crea geometrías nuevas. */
  private readonly toadInstance: ToadModel;
  private readonly holeGeometry: CircleGeometry;
  private readonly rimGeometry: RingGeometry;
  private readonly geometry: Record<
    'slot' | 'post' | 'beam' | 'cap' | 'blade' | 'ring' | 'plank' | 'hinge',
    BufferGeometry
  >;

  constructor(
    private readonly materials: Materials,
    private readonly physics: PhysicsTuning,
  ) {
    this.group.name = 'targets';
    const r = physics.holeVisualRadius;
    this.holeGeometry = new CircleGeometry(r, 20);
    this.rimGeometry = new RingGeometry(r, r * 1.28, 20);
    this.toadInstance = new ToadModel(materials, physics);
    const { postHalfExtents: post, beamHalfExtents: beam } = physics.bridge;
    const { halfWidth, halfDepth } = physics.capture.bridge;
    const { innerRadius, outerRadius, bladeHalfThickness, bladeHalfHeight } = physics.butterfly;
    const { halfExtents } = physics.seesaw;
    this.geometry = {
      slot: new PlaneGeometry(halfWidth * 2.3, halfDepth * 2),
      post: new BoxGeometry(post.x * 2, post.y * 2, post.z * 2),
      beam: new BoxGeometry(beam.x * 2, beam.y * 2, beam.z * 2),
      cap: new BoxGeometry(beam.x * 2 + 0.006, 0.004, beam.z * 2 + 0.004),
      blade: new BoxGeometry(outerRadius - innerRadius, bladeHalfHeight * 2, bladeHalfThickness * 2),
      ring: new TorusGeometry(innerRadius, 0.003, 4, 20),
      plank: new BoxGeometry(halfExtents.x * 2, halfExtents.y * 2, halfExtents.z * 2),
      hinge: new CylinderGeometry(0.005, 0.005, halfExtents.x * 2 + 0.01, 8),
    };
  }

  /** Piel del sapo: el mismo sapo pasa de una mesa a la otra, así que la piel se conserva. */
  setToadSkin(skin: ToadSkin, animate = false): void {
    this.toadInstance.setSkin(skin, animate);
  }

  /** Gorro de fiesta del sapo (Noche brava). */
  setPartyHat(on: boolean): void {
    this.toadInstance.setPartyHat(on);
  }

  get toad(): ToadModel | null {
    return this.toadModel;
  }

  build(board: BoardSnapshot): void {
    this.group.clear();
    this.moving = [];
    this.toadModel = null;
    for (const target of board.targets) {
      const center = cellCenter(target.cell, this.physics);
      switch (target.kind) {
        case 'hole':
          this.group.add(this.hole(center.x, center.z, 1, target.golden));
          break;
        case 'toad': {
          const toad = this.toadInstance;
          toad.group.position.set(center.x, 0, center.z);
          toad.setMouthClosed(false);
          this.group.add(toad.group);
          this.toadModel = toad;
          break;
        }
        case 'bridge':
          this.group.add(this.bridge(center.x, center.z));
          break;
        case 'butterfly': {
          this.group.add(this.hole(center.x, center.z, 0.8));
          const pivot = this.butterfly();
          pivot.position.set(center.x, this.physics.butterfly.height, center.z);
          this.group.add(pivot);
          this.moving.push({ cell: target.cell, kind: 'butterfly', pivot });
          break;
        }
        case 'seesaw': {
          this.group.add(this.hole(center.x, center.z));
          const pivot = this.seesaw();
          const { halfExtents } = this.physics.seesaw;
          pivot.position.set(center.x, halfExtents.y, center.z - halfExtents.z);
          this.group.add(pivot);
          this.moving.push({ cell: target.cell, kind: 'seesaw', pivot });
          break;
        }
      }
    }
  }

  /** Mueve las piezas con el mismo ángulo que la física para que lo que se ve sea lo que choca. */
  updateMoving(pieces: readonly { cell: Cell; kind: 'butterfly' | 'seesaw'; angle: number }[]): void {
    for (const piece of pieces) {
      const model = this.moving.find((m) => m.cell.row === piece.cell.row && m.cell.col === piece.cell.col);
      if (!model) continue;
      if (model.kind === 'butterfly') model.pivot.rotation.y = piece.angle;
      else model.pivot.rotation.x = -piece.angle;
    }
  }

  private hole(x: number, z: number, scale = 1, golden = false): Group {
    const group = new Group();
    const disc = new Mesh(this.holeGeometry, this.materials.hole);
    const rim = new Mesh(this.rimGeometry, golden ? this.materials.goldRim : this.materials.holeRim);
    for (const mesh of [disc, rim]) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.receiveShadow = true;
      mesh.scale.setScalar(scale);
    }
    disc.position.y = 0.0006;
    rim.position.y = 0.0009;
    group.add(disc, rim);
    group.position.set(x, 0, z);
    return group;
  }

  private bridge(x: number, z: number): Group {
    const { postHalfExtents: post, postOffsetX, beamHalfExtents: beam } = this.physics.bridge;
    const group = new Group();
    const slot = new Mesh(this.geometry.slot, this.materials.hole);
    slot.rotation.x = -Math.PI / 2;
    slot.position.y = 0.0006;
    group.add(slot);
    for (const side of [-1, 1]) {
      const mesh = new Mesh(this.geometry.post, this.materials.patina);
      mesh.position.set(side * postOffsetX, post.y, 0);
      mesh.castShadow = true;
      group.add(mesh);
    }
    const beamMesh = new Mesh(this.geometry.beam, this.materials.patina);
    beamMesh.position.y = post.y * 2 + beam.y;
    beamMesh.castShadow = true;
    group.add(beamMesh);
    const cap = new Mesh(this.geometry.cap, this.materials.holeRim);
    cap.position.y = post.y * 2 + beam.y * 2 + 0.002;
    group.add(cap);
    group.position.set(x, 0, z);
    return group;
  }

  private butterfly(): Group {
    const { blades, innerRadius, outerRadius } = this.physics.butterfly;
    const pivot = new Group();
    const length = outerRadius - innerRadius;
    const blade = this.geometry.blade;
    for (let i = 0; i < blades; i++) {
      const arm = new Group();
      arm.rotation.y = (i / blades) * Math.PI * 2;
      const mesh = new Mesh(blade, i % 2 === 0 ? this.materials.bronze : this.materials.patina);
      mesh.position.x = innerRadius + length / 2;
      mesh.castShadow = true;
      arm.add(mesh);
      pivot.add(arm);
    }
    const ring = new Mesh(this.geometry.ring, this.materials.holeRim);
    ring.rotation.x = Math.PI / 2;
    pivot.add(ring);
    return pivot;
  }

  private seesaw(): Group {
    const { halfExtents } = this.physics.seesaw;
    const pivot = new Group();
    const plank = new Mesh(this.geometry.plank, this.materials.bronze);
    plank.position.z = halfExtents.z;
    plank.castShadow = true;
    pivot.add(plank);
    const hinge = new Mesh(this.geometry.hinge, this.materials.metal);
    hinge.rotation.z = Math.PI / 2;
    pivot.add(hinge);
    return pivot;
  }
}
