import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  Object3D,
  Points,
  PointsMaterial,
  Quaternion,
  RingGeometry,
  type BufferGeometry as Geometry,
  type Material,
} from 'three';
import type { PhysicsTuning, Vec3Like } from '../../../config/physics';
import { COIN_LOOK, PALETTE } from '../../../config/scene';
import type { CoinPart, CoinType } from '../../../domain/types';
import { mulberry32 } from '../../../shared/rng';
import type { Tweener } from '../../../shared/Tween';
import type { Materials } from '../materials';

interface Ghost {
  readonly mesh: Mesh;
  busy: boolean;
}

interface Puff {
  readonly points: Points;
  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  life: number;
  busy: boolean;
}

interface RainCoin {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  angle: number;
  alive: boolean;
}

const PUFF_PARTICLES = 10;

/**
 * Efectos de la mesa que no son física: la moneda que cae en el agujero, la que se apaga al perderse, el
 * polvo de madera, los destellos en los aros y la lluvia de monedas del "¡SAPO!". Todo se recicla.
 */
export class EffectsLayer {
  readonly group = new Group();
  private readonly ghosts: Ghost[] = [];
  private readonly puffs: Puff[] = [];
  private readonly rings: Mesh[] = [];
  private readonly rain: InstancedMesh;
  private readonly rainCoins: RainCoin[] = [];
  private readonly wholeGeometry: Geometry;
  private readonly halfGeometry: Geometry;
  private readonly greyMaterial: MeshPhongMaterial;
  private readonly random = mulberry32(77);
  private readonly dummy = new Object3D();
  /** Destellos de los aros al capturar; se apagan con la opción "sin destellos". */
  flashes = true;

  constructor(
    private readonly materials: Materials,
    private readonly physics: PhysicsTuning,
    private readonly tweens: Tweener,
  ) {
    this.group.name = 'effects';
    const { radius, thickness } = physics.coin;
    this.wholeGeometry = new CylinderGeometry(radius, radius, thickness, 14);
    const half = new CylinderGeometry(radius, radius, thickness, 8, 1, false, 0, Math.PI);
    half.translate(0, 0, -(4 * radius) / (3 * Math.PI));
    this.halfGeometry = half;
    this.greyMaterial = new MeshPhongMaterial({ color: new Color('#6E6A64'), transparent: true, shininess: 10 });

    const rainMaterial = this.materials.coins.copper;
    this.rain = new InstancedMesh(this.wholeGeometry, [rainMaterial.side, rainMaterial.face, rainMaterial.face], 40);
    this.rain.count = 0;
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
    for (let i = 0; i < 40; i++) {
      this.rainCoins.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, angle: 0, alive: false });
    }
  }

  /** La moneda cae en el agujero (o entra en la boca) y se encoge. */
  capture(coinType: CoinType, part: CoinPart, from: Vec3Like, to: Vec3Like, duration: number): void {
    const ghost = this.ghost(part);
    const looks = this.materials.coins[coinType];
    ghost.mesh.material = [looks.side, looks.face, looks.face];
    ghost.mesh.position.set(from.x, from.y, from.z);
    ghost.mesh.scale.setScalar(1);
    ghost.mesh.visible = true;
    this.tweens.tween({
      from: 0,
      to: 1,
      duration,
      easing: 'inQuad',
      onUpdate: (t) => {
        ghost.mesh.position.set(
          from.x + (to.x - from.x) * t,
          from.y + (to.y - from.y) * t,
          from.z + (to.z - from.z) * t,
        );
        ghost.mesh.scale.setScalar(1 - 0.7 * t);
      },
      onComplete: () => {
        ghost.mesh.visible = false;
        ghost.busy = false;
      },
    });
    if (this.flashes) this.ring(to, COIN_LOOK[coinType].face);
  }

  /** La moneda perdida se vuelve gris y se desvanece donde quedó. */
  fadeOut(
    part: CoinPart,
    position: Vec3Like,
    quaternion: { x: number; y: number; z: number; w: number },
    duration: number,
  ): void {
    const ghost = this.ghost(part);
    const material = this.greyMaterial.clone();
    ghost.mesh.material = material;
    ghost.mesh.position.set(position.x, Math.max(position.y, this.physics.coin.thickness / 2), position.z);
    ghost.mesh.quaternion.copy(new Quaternion(quaternion.x, quaternion.y, quaternion.z, quaternion.w));
    ghost.mesh.scale.setScalar(1);
    ghost.mesh.visible = true;
    this.tweens.tween({
      from: 1,
      to: 0,
      duration,
      easing: 'inCubic',
      onUpdate: (opacity) => {
        material.opacity = opacity;
      },
      onComplete: () => {
        ghost.mesh.visible = false;
        ghost.busy = false;
        ghost.mesh.quaternion.identity();
        material.dispose();
      },
    });
  }

  /** Nube de polvo de madera en un golpe; más intensa cuanto más fuerte. */
  dust(position: Vec3Like, intensity: number): void {
    const puff = this.puffs.find((p) => !p.busy) ?? this.createPuff();
    puff.busy = true;
    puff.life = 0;
    const strength = Math.min(1, intensity);
    for (let i = 0; i < PUFF_PARTICLES; i++) {
      const angle = this.random() * Math.PI * 2;
      const speed = (0.08 + this.random() * 0.12) * (0.5 + strength);
      puff.positions.set([position.x, 0.004, position.z], i * 3);
      puff.velocities.set(
        [Math.cos(angle) * speed, 0.05 + this.random() * 0.12 * strength, Math.sin(angle) * speed],
        i * 3,
      );
    }
    (puff.points.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    puff.points.visible = true;
    (puff.points.material as PointsMaterial).opacity = 0.75;
  }

  /** Lluvia de monedas doradas sobre la mesa, alrededor de un punto. */
  coinRain(center: Vec3Like, count: number): void {
    const total = Math.min(count, this.rainCoins.length);
    for (let i = 0; i < total; i++) {
      const coin = this.rainCoins[i] as RainCoin;
      coin.alive = true;
      coin.x = center.x + (this.random() - 0.5) * 0.6;
      coin.z = center.z + (this.random() - 0.5) * 0.45;
      coin.y = 0.5 + this.random() * 0.35;
      coin.vx = (this.random() - 0.5) * 0.4;
      coin.vz = (this.random() - 0.5) * 0.3;
      coin.vy = -0.2 - this.random() * 0.6;
      coin.spin = 6 + this.random() * 10;
      coin.angle = this.random() * Math.PI;
    }
    this.rain.count = total;
  }

  update(dt: number): void {
    for (const puff of this.puffs) {
      if (!puff.busy) continue;
      puff.life += dt;
      const p = puff.positions;
      for (let i = 0; i < PUFF_PARTICLES; i++) {
        p[i * 3] = (p[i * 3] as number) + (puff.velocities[i * 3] as number) * dt;
        p[i * 3 + 1] = Math.max(0.002, (p[i * 3 + 1] as number) + (puff.velocities[i * 3 + 1] as number) * dt);
        p[i * 3 + 2] = (p[i * 3 + 2] as number) + (puff.velocities[i * 3 + 2] as number) * dt;
        puff.velocities[i * 3 + 1] = (puff.velocities[i * 3 + 1] as number) - 0.4 * dt;
      }
      (puff.points.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
      (puff.points.material as PointsMaterial).opacity = Math.max(0, 0.75 * (1 - puff.life / 0.35));
      if (puff.life >= 0.35) {
        puff.busy = false;
        puff.points.visible = false;
      }
    }

    if (this.rain.count > 0) {
      let alive = 0;
      for (let i = 0; i < this.rain.count; i++) {
        const coin = this.rainCoins[i] as RainCoin;
        if (!coin.alive) {
          this.dummy.scale.setScalar(0);
        } else {
          coin.vy -= 9.82 * 0.55 * dt;
          coin.x += coin.vx * dt;
          coin.y += coin.vy * dt;
          coin.z += coin.vz * dt;
          coin.angle += coin.spin * dt;
          if (coin.y < -0.02) coin.alive = false;
          alive += coin.alive ? 1 : 0;
          this.dummy.position.set(coin.x, coin.y, coin.z);
          this.dummy.rotation.set(coin.angle, coin.angle * 0.4, 0);
          this.dummy.scale.setScalar(coin.alive ? 1 : 0);
        }
        this.dummy.updateMatrix();
        this.rain.setMatrixAt(i, this.dummy.matrix);
      }
      this.rain.instanceMatrix.needsUpdate = true;
      if (alive === 0) this.rain.count = 0;
    }
  }

  clear(): void {
    this.rain.count = 0;
    for (const coin of this.rainCoins) coin.alive = false;
    for (const ghost of this.ghosts) {
      ghost.mesh.visible = false;
      ghost.busy = false;
    }
  }

  private ghost(part: CoinPart): Ghost {
    const geometry = part === 'half' ? this.halfGeometry : this.wholeGeometry;
    const free = this.ghosts.find((g) => !g.busy && g.mesh.geometry === geometry);
    if (free) {
      free.busy = true;
      return free;
    }
    const mesh = new Mesh(geometry, this.materials.coins.copper.face as Material);
    mesh.visible = false;
    this.group.add(mesh);
    const ghost = { mesh, busy: true };
    this.ghosts.push(ghost);
    return ghost;
  }

  private ring(at: Vec3Like, color: string): void {
    const ring =
      this.rings.find((r) => !r.visible) ??
      (() => {
        const mesh = new Mesh(
          new RingGeometry(0.02, 0.026, 24),
          new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }),
        );
        mesh.rotation.x = -Math.PI / 2;
        this.group.add(mesh);
        this.rings.push(mesh);
        return mesh;
      })();
    const material = ring.material as MeshBasicMaterial;
    material.color.set(color);
    ring.position.set(at.x, Math.max(0.003, at.y > 0.05 ? at.y : 0.003), at.z);
    ring.rotation.x = at.y > 0.05 ? 0 : -Math.PI / 2;
    ring.visible = true;
    this.tweens.tween({
      from: 0,
      to: 1,
      duration: 0.35,
      easing: 'outCubic',
      onUpdate: (t) => {
        ring.scale.setScalar(1 + t * 1.6);
        material.opacity = 1 - t;
      },
      onComplete: () => {
        ring.visible = false;
      },
    });
  }

  private createPuff(): Puff {
    const positions = new Float32Array(PUFF_PARTICLES * 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const points = new Points(
      geometry,
      new PointsMaterial({
        color: new Color(PALETTE.woodLight).lerp(new Color(PALETTE.cream), 0.35),
        size: 0.008,
        transparent: true,
        depthWrite: false,
      }),
    );
    points.frustumCulled = false;
    points.visible = false;
    this.group.add(points);
    const puff: Puff = { points, positions, velocities: new Float32Array(PUFF_PARTICLES * 3), life: 0, busy: false };
    this.puffs.push(puff);
    return puff;
  }
}
