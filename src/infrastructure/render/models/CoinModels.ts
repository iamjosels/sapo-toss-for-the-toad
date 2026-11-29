import { CylinderGeometry, Group, Mesh, PlaneGeometry, type BufferGeometry } from 'three';
import type { PhysicsTuning, Vec3Like } from '../../../config/physics';
import type { SceneTuning } from '../../../config/scene';
import type { CoinPart, CoinType } from '../../../domain/types';
import type { CoinView } from '../../physics/SapoPhysics';
import { isOverTable } from '../../physics/geometry';
import type { Materials } from '../materials';
import { shadowOpacity, shadowScale } from '../pixelMath';

interface CoinMesh {
  readonly mesh: Mesh;
  readonly shadow: Mesh;
  readonly coinType: CoinType;
  readonly part: CoinPart;
  /** Aplastamiento al chocar: segundos que quedan y cuánto. */
  squashLeft: number;
  squashAmount: number;
}

/**
 * Monedas que se ven, sincronizadas con la física por id. Cada una lleva una sombra circular que se agranda
 * y aclara con la altura, para leer el vuelo. Las mallas se reciclan para no crear objetos en cada tiro.
 */
export class CoinModels {
  readonly group = new Group();
  private readonly active = new Map<string, CoinMesh>();
  private readonly pool: CoinMesh[] = [];
  private readonly wholeGeometry: BufferGeometry;
  private readonly halfGeometry: BufferGeometry;
  private readonly shadowGeometry: PlaneGeometry;

  constructor(
    private readonly materials: Materials,
    private readonly physics: PhysicsTuning,
    private readonly scene: SceneTuning,
  ) {
    this.group.name = 'coins';
    const { radius, thickness } = physics.coin;
    this.wholeGeometry = new CylinderGeometry(radius, radius, thickness, 16);
    // Media moneda: medio cilindro centrado en su centroide (4r / 3π del borde recto).
    const half = new CylinderGeometry(radius, radius, thickness, 10, 1, false, 0, Math.PI);
    half.translate(0, 0, -(4 * radius) / (3 * Math.PI));
    this.halfGeometry = half;
    this.shadowGeometry = new PlaneGeometry(radius * 2.6, radius * 2.6);
    this.shadowGeometry.rotateX(-Math.PI / 2);
  }

  get count(): number {
    return this.active.size;
  }

  /** Squash de la moneda al golpear (50 ms en el volumen 2). */
  squash(id: string, amount: number, seconds: number): void {
    const coin = this.active.get(id);
    if (!coin) return;
    coin.squashLeft = seconds;
    coin.squashAmount = amount;
  }

  /** Última posición y orientación dibujadas de una moneda (para los efectos de pérdida). */
  transform(id: string): {
    position: Vec3Like;
    quaternion: { x: number; y: number; z: number; w: number };
    coinType: CoinType;
    part: CoinPart;
  } | null {
    const coin = this.active.get(id);
    if (!coin) return null;
    const { position, quaternion } = coin.mesh;
    return {
      position: { x: position.x, y: position.y, z: position.z },
      quaternion: { x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w },
      coinType: coin.coinType,
      part: coin.part,
    };
  }

  /** Avanza los aplastamientos. */
  update(dt: number): void {
    for (const coin of this.active.values()) {
      if (coin.squashLeft <= 0) {
        coin.mesh.scale.set(1, 1, 1);
        continue;
      }
      coin.squashLeft -= dt;
      const s = coin.squashLeft > 0 ? coin.squashAmount : 1;
      coin.mesh.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    }
  }

  sync(views: readonly CoinView[]): void {
    const seen = new Set<string>();
    for (const view of views) {
      seen.add(view.id);
      let coin = this.active.get(view.id);
      if (!coin) {
        coin = this.acquire(view.coinType, view.part);
        this.active.set(view.id, coin);
      }
      coin.mesh.position.set(view.position.x, view.position.y, view.position.z);
      coin.mesh.quaternion.set(view.quaternion.x, view.quaternion.y, view.quaternion.z, view.quaternion.w);
      const over = isOverTable(view.position.x, view.position.z, this.physics);
      const height = view.position.y;
      coin.shadow.visible = over && height > -0.001;
      coin.shadow.position.set(view.position.x, 0.0012, view.position.z);
      coin.shadow.scale.setScalar(shadowScale(height, this.scene.coinShadow.fadeHeight));
      const material = coin.shadow.material as { opacity: number };
      material.opacity = shadowOpacity(height, this.scene.coinShadow.maxOpacity, this.scene.coinShadow.fadeHeight);
    }
    for (const [id, coin] of this.active) {
      if (!seen.has(id)) this.release(id, coin);
    }
  }

  clear(): void {
    for (const [id, coin] of this.active) this.release(id, coin);
  }

  private acquire(coinType: CoinType, part: CoinPart): CoinMesh {
    const index = this.pool.findIndex((coin) => coin.coinType === coinType && coin.part === part);
    if (index >= 0) {
      const coin = this.pool.splice(index, 1)[0] as CoinMesh;
      coin.mesh.visible = true;
      coin.shadow.visible = true;
      coin.squashLeft = 0;
      return coin;
    }
    const looks = this.materials.coins[coinType];
    const mesh = new Mesh(part === 'half' ? this.halfGeometry : this.wholeGeometry, [
      looks.side,
      looks.face,
      looks.face,
    ]);
    mesh.castShadow = true;
    const shadow = new Mesh(this.shadowGeometry, this.materials.coinShadow.clone());
    shadow.renderOrder = 1;
    this.group.add(mesh, shadow);
    return { mesh, shadow, coinType, part, squashLeft: 0, squashAmount: 1 };
  }

  private release(id: string, coin: CoinMesh): void {
    coin.mesh.visible = false;
    coin.shadow.visible = false;
    this.active.delete(id);
    this.pool.push(coin);
  }
}
