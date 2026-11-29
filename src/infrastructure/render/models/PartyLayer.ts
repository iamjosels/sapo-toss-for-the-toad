import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SpotLight,
  type Texture,
} from 'three';
import type { PartyTuning } from '../../../config/brava';
import type { PhysicsTuning, Vec3Like } from '../../../config/physics';
import { mulberry32 } from '../../../shared/rng';
import { fireworkTexture, papelPicadoTexture } from '../textures';

/** Una guirnalda de papel picado: de dónde a dónde cuelga, cuánto se comba y cada cuánto va una banderita. */
interface Garland {
  readonly from: Vec3Like;
  readonly to: Vec3Like;
  readonly sag: number;
  readonly spacing: number;
}

/**
 * Dos guirnaldas en dos planos. Una cruza el ventanal pegada a la pared, por debajo del letrero de neón para no
 * taparlo. La otra cuelga del techo cerca de la cámara: solo asoman las puntas arriba de la pantalla, entre los
 * paneles del HUD, como un marco de fiesta.
 */
const GARLANDS: readonly Garland[] = [
  { from: { x: -2.6, y: -0.21, z: -1.42 }, to: { x: 2.6, y: -0.21, z: -1.42 }, sag: 0.08, spacing: 0.1 },
  { from: { x: -2.0, y: 0.23, z: -0.85 }, to: { x: 2.0, y: 0.23, z: -0.85 }, sag: 0.05, spacing: 0.08 },
];

/** Zona del ventanal donde revientan los cohetes (detrás del vidrio). */
const SKY = { x: 0.85, yMin: -0.42, yMax: -0.12, z: -1.535 };
const FIREWORKS = 3;
const FIREWORK_SECONDS = 1.15;
const CONFETTI = 180;

interface Firework {
  readonly mesh: Mesh;
  life: number;
  active: boolean;
}

interface Paper {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  angle: number;
  phase: number;
  /** Segundos sobre la mesa antes de desaparecer. */
  rest: number;
  alive: boolean;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * La fiesta de la Noche brava sobre la escena de siempre. No toca la mesa, las piezas ni las monedas: agrega
 * reflectores de colores que barren la mesa, papel picado que se mece, foquitos de feria que corren por el borde,
 * cohetes en el ventanal y el confeti de los festejos. Todo existe desde el arranque y se prende o apaga: los
 * reflectores quedan con intensidad cero para no cambiar la cantidad de luces (eso recompilaría los shaders y daría
 * un tirón al entrar a la fiesta).
 */
export class PartyLayer {
  readonly group = new Group();
  /** Sin destellos: los foquitos quedan fijos, no hay cohetes y los reflectores bajan a la mitad. */
  flashes = true;
  private active = false;
  private readonly spots: SpotLight[] = [];
  private readonly flags: InstancedMesh;
  private readonly flagBase: { x: number; y: number; z: number; phase: number }[] = [];
  private readonly strings: LineSegments;
  private readonly bulbs: InstancedMesh;
  private readonly bulbColors: Color[] = [];
  private readonly fireworks: Firework[] = [];
  private readonly confetti: InstancedMesh;
  private readonly papers: Paper[] = [];
  private readonly textures: Texture[] = [];
  private readonly dummy = new Object3D();
  private readonly color = new Color();
  private readonly random = mulberry32(919);
  private nextFirework = 0.6;
  private time = 0;

  constructor(
    private readonly tuning: PartyTuning,
    physics: PhysicsTuning,
  ) {
    this.group.name = 'party';
    this.group.visible = false;

    for (const spot of tuning.spots) {
      const light = new SpotLight(new Color(spot.color), 0, 4, 0.2, 0.45, 1.2);
      light.castShadow = false;
      this.spots.push(light);
      // La luz vive fuera del grupo para que ocultar la fiesta no cambie la cantidad de luces de la escena.
    }

    // Papel picado.
    const flagGeometry = new PlaneGeometry(0.064, 0.08);
    flagGeometry.translate(0, -0.04, 0);
    const flagMaterial = new MeshBasicMaterial({
      map: this.keep(papelPicadoTexture()),
      side: DoubleSide,
      alphaTest: 0.5,
      transparent: false,
    });
    const points: number[] = [];
    for (const garland of GARLANDS) {
      const length = Math.hypot(garland.to.x - garland.from.x, garland.to.z - garland.from.z);
      const count = Math.floor(length / garland.spacing);
      let previous: Vec3Like | null = null;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = garland.from.x + (garland.to.x - garland.from.x) * t;
        const z = garland.from.z + (garland.to.z - garland.from.z) * t;
        const y = garland.from.y + (garland.to.y - garland.from.y) * t - garland.sag * 4 * t * (1 - t);
        if (previous) points.push(previous.x, previous.y, previous.z, x, y, z);
        previous = { x, y, z };
        if (i > 0 && i < count) this.flagBase.push({ x, y, z, phase: this.random() * Math.PI * 2 });
      }
    }
    this.flags = new InstancedMesh(flagGeometry, flagMaterial, this.flagBase.length);
    this.flagBase.forEach((_, i) => {
      this.flags.setColorAt(i, new Color(tuning.flagColors[i % tuning.flagColors.length]));
    });
    this.flags.frustumCulled = false;
    this.group.add(this.flags);
    const stringGeometry = new BufferGeometry();
    stringGeometry.setAttribute('position', new Float32BufferAttribute(points, 3));
    this.strings = new LineSegments(stringGeometry, new LineBasicMaterial({ color: new Color('#1A1010') }));
    this.group.add(this.strings);

    // Foquitos de feria sobre las tres paredes de la mesa, en un solo recorrido: izquierda, fondo y derecha.
    const { size, wallHeight, wallThickness } = physics.table;
    const half = size / 2;
    const edge = half + wallThickness / 2;
    const y = wallHeight + 0.007;
    const path: Vec3Like[] = [];
    for (let z = half - 0.02; z > -half; z -= tuning.bulbSpacing) path.push({ x: -edge, y, z });
    for (let x = -half + 0.01; x < half; x += tuning.bulbSpacing) path.push({ x, y, z: -edge });
    for (let z = -half + 0.02; z < half; z += tuning.bulbSpacing) path.push({ x: edge, y, z });
    this.bulbs = new InstancedMesh(new SphereGeometry(0.0058, 8, 6), new MeshBasicMaterial(), path.length);
    path.forEach((point, i) => {
      this.dummy.position.set(point.x, point.y, point.z);
      this.dummy.updateMatrix();
      this.bulbs.setMatrixAt(i, this.dummy.matrix);
      const color = new Color(tuning.bulbColors[i % tuning.bulbColors.length]);
      this.bulbColors.push(color);
      this.bulbs.setColorAt(i, color);
    });
    this.group.add(this.bulbs);

    // Cohetes detrás del vidrio del ventanal.
    const burst = this.keep(fireworkTexture());
    for (let i = 0; i < FIREWORKS; i++) {
      const mesh = new Mesh(
        new PlaneGeometry(1, 1),
        new MeshBasicMaterial({
          map: burst,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          opacity: 0,
        }),
      );
      mesh.visible = false;
      this.fireworks.push({ mesh, life: 0, active: false });
      this.group.add(mesh);
    }

    // Confeti: papelitos que caen girando y se quedan un rato sobre la mesa.
    this.confetti = new InstancedMesh(
      new PlaneGeometry(0.011, 0.0065),
      new MeshBasicMaterial({ side: DoubleSide }),
      CONFETTI,
    );
    this.confetti.count = 0;
    this.confetti.frustumCulled = false;
    for (let i = 0; i < CONFETTI; i++) {
      this.papers.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, angle: 0, phase: 0, rest: 0, alive: false });
      this.confetti.setColorAt(i, new Color(tuning.confettiColors[i % tuning.confettiColors.length]));
    }
    // El confeti también sirve fuera de la fiesta (queda en la escena aunque el grupo se oculte).
  }

  /** Las luces y el confeti van en la escena; el resto, dentro del grupo que se prende y apaga. */
  attach(scene: Object3D): void {
    for (const spot of this.spots) scene.add(spot, spot.target);
    scene.add(this.group, this.confetti);
  }

  setActive(active: boolean): void {
    this.active = active;
    this.group.visible = active;
    if (!active) {
      for (const spot of this.spots) spot.intensity = 0;
      for (const firework of this.fireworks) {
        firework.active = false;
        firework.mesh.visible = false;
      }
    }
  }

  get isActive(): boolean {
    return this.active;
  }

  /** Lluvia de papelitos sobre un punto de la mesa. */
  burst(center: Vec3Like, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.papers.length && spawned < count; i++) {
      const paper = this.papers[i] as Paper;
      if (paper.alive) continue;
      paper.alive = true;
      paper.x = center.x + (this.random() - 0.5) * 0.5;
      paper.z = center.z + (this.random() - 0.5) * 0.4;
      paper.y = 0.32 + this.random() * 0.3;
      paper.vx = (this.random() - 0.5) * 0.35;
      paper.vz = (this.random() - 0.5) * 0.25;
      paper.vy = 0.15 + this.random() * 0.25;
      paper.spin = 4 + this.random() * 8;
      paper.angle = this.random() * Math.PI * 2;
      paper.phase = this.random() * Math.PI * 2;
      paper.rest = 1.4 + this.random() * 0.8;
      spawned += 1;
    }
    this.confetti.count = CONFETTI;
  }

  /** Papelitos en el aire o sobre la mesa, para las pruebas. */
  get confettiAlive(): number {
    return this.papers.filter((paper) => paper.alive).length;
  }

  clearConfetti(): void {
    for (const paper of this.papers) paper.alive = false;
    this.confetti.count = 0;
  }

  update(dt: number): void {
    this.time += dt;
    this.updateConfetti(dt);
    if (!this.active) return;
    const t = this.time;

    // Reflectores: cada uno da la vuelta a la mesa en sentido contrario, con un lazo en forma de ocho.
    this.spots.forEach((spot, i) => {
      const look = this.tuning.spots[i];
      const angle = ((Math.PI * 2) / this.tuning.sweepSeconds) * t * (i === 0 ? 1 : -1) + i * Math.PI;
      const side = i === 0 ? -1 : 1;
      spot.position.set(side * 0.5, 1.0, 0.3);
      spot.target.position.set(Math.cos(angle) * 0.24, 0, -0.06 + Math.sin(angle * 2) * 0.16);
      spot.target.updateMatrixWorld();
      spot.intensity = (look?.intensity ?? 0) * (this.flashes ? 1 : 0.5);
    });

    // Papel picado: cada banderita se mece desde su hilo.
    this.flagBase.forEach((base, i) => {
      this.dummy.position.set(base.x, base.y, base.z);
      this.dummy.rotation.set(Math.sin(t * 1.7 + base.phase) * 0.28, Math.sin(t * 0.9 + base.phase) * 0.2, 0);
      this.dummy.updateMatrix();
      this.flags.setMatrixAt(i, this.dummy.matrix);
    });
    this.flags.instanceMatrix.needsUpdate = true;

    // Foquitos: tres luces que corren por el borde. Sin destellos, quedan prendidos parejo.
    const count = this.bulbColors.length;
    for (let i = 0; i < count; i++) {
      let level = 0.85;
      if (this.flashes) {
        const head = (t * this.tuning.chaseSpeed * 3 - (i / count) * 3) % 1;
        const wave = head < 0 ? head + 1 : head;
        level = 0.3 + 0.7 * smooth(Math.max(0, 1 - wave * 3.2));
      }
      this.color.copy(this.bulbColors[i] as Color).multiplyScalar(level);
      this.bulbs.setColorAt(i, this.color);
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;

    // Cohetes.
    if (this.flashes) {
      this.nextFirework -= dt;
      if (this.nextFirework <= 0) {
        const [min, max] = this.tuning.fireworkEvery;
        this.nextFirework = min + this.random() * (max - min);
        this.launch();
      }
    }
    for (const firework of this.fireworks) {
      if (!firework.active) continue;
      firework.life += dt / FIREWORK_SECONDS;
      const life = Math.min(1, firework.life);
      const grow = 1 - (1 - life) ** 3;
      firework.mesh.scale.setScalar(0.06 + grow * 0.32);
      (firework.mesh.material as MeshBasicMaterial).opacity = (1 - life) ** 1.5;
      if (life >= 1 || !this.flashes) {
        firework.active = false;
        firework.mesh.visible = false;
      }
    }
  }

  private launch(): void {
    const firework = this.fireworks.find((f) => !f.active);
    if (!firework) return;
    firework.active = true;
    firework.life = 0;
    firework.mesh.visible = true;
    firework.mesh.position.set(
      (this.random() * 2 - 1) * SKY.x,
      SKY.yMin + this.random() * (SKY.yMax - SKY.yMin),
      SKY.z,
    );
    const colors = this.tuning.flagColors;
    (firework.mesh.material as MeshBasicMaterial).color.set(
      colors[Math.floor(this.random() * colors.length)] ?? '#FFFFFF',
    );
  }

  private updateConfetti(dt: number): void {
    if (this.confetti.count === 0) return;
    let alive = 0;
    for (let i = 0; i < this.papers.length; i++) {
      const paper = this.papers[i] as Paper;
      if (paper.alive) {
        if (paper.y > 0.002) {
          // Cae despacio, frenado por el aire y meciéndose de lado.
          paper.vy -= 9.82 * 0.16 * dt;
          paper.vy = Math.max(paper.vy, -0.32);
          paper.vx *= 1 - dt * 1.5;
          paper.vz *= 1 - dt * 1.5;
          paper.phase += dt * 5;
          paper.x += (paper.vx + Math.sin(paper.phase) * 0.05) * dt;
          paper.z += paper.vz * dt;
          paper.y += paper.vy * dt;
          paper.angle += paper.spin * dt;
          if (paper.y <= 0.002) paper.y = 0.002;
        } else {
          paper.rest -= dt;
          if (paper.rest <= 0) paper.alive = false;
        }
      }
      const landed = paper.y <= 0.002;
      this.dummy.position.set(paper.x, paper.y, paper.z);
      if (landed) this.dummy.rotation.set(-Math.PI / 2, 0, paper.angle);
      else this.dummy.rotation.set(paper.angle, paper.angle * 0.7, paper.phase);
      this.dummy.scale.setScalar(paper.alive ? Math.min(1, paper.rest * 2) : 0);
      this.dummy.updateMatrix();
      this.confetti.setMatrixAt(i, this.dummy.matrix);
      alive += paper.alive ? 1 : 0;
    }
    this.confetti.instanceMatrix.needsUpdate = true;
    if (alive === 0) this.confetti.count = 0;
  }

  private keep<T extends Texture>(texture: T): T {
    this.textures.push(texture);
    return texture;
  }
}
