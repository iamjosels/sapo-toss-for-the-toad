import {
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
  type MeshPhongMaterial,
} from 'three';
import { partyHatTexture } from '../textures';
import type { PhysicsTuning } from '../../../config/physics';
import type { Materials } from '../materials';
import type { ToadSkin } from '../../../domain/types';

/** Cómo se ve cada piel del sapo: color, brillo y el tono de las partes hundidas. */
const TOAD_LOOKS: { readonly [K in ToadSkin]: { color: string; specular: string; shininess: number; deep: string } } = {
  bronze: { color: '#C98A45', specular: '#F0C98A', shininess: 48, deep: '#6E4219' },
  patina: { color: '#4E9A7C', specular: '#B8E6CF', shininess: 26, deep: '#24573F' },
  gold: { color: '#F2C230', specular: '#FFF4C2', shininess: 90, deep: '#A87A10' },
};

export type ToadExpression = 'idle' | 'happy' | 'angry';

/** Cuánto tarda el sapo en cambiar de piel: lo justo para que se vea el cambio sin que parezca una carga. */
const SKIN_FADE_SECONDS = 0.35;

interface SkinLook {
  readonly color: Color;
  readonly specular: Color;
  readonly shininess: number;
  readonly deep: Color;
}

const lookOf = (skin: ToadSkin): SkinLook => {
  const look = TOAD_LOOKS[skin];
  return {
    color: new Color(look.color),
    specular: new Color(look.specular),
    shininess: look.shininess,
    deep: new Color(look.deep),
  };
};

/**
 * Sapo de bronce. Su silueta sigue la hoja de expresiones del volumen 2: cuerpo ancho, cabeza con la boca
 * abierta de aro amarillo y ojos arriba. Puede respirar, parpadear, aplastarse, estirarse y cerrar la boca.
 * Las partes que chocan coinciden con las esferas de la física.
 */
export class ToadModel {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly mouthGroup = new Group();
  private readonly pupils: Mesh[] = [];
  private readonly pupilBase: { x: number; y: number; z: number }[] = [];
  private lookTarget: { x: number; y: number } = { x: 0, y: 0 };
  private look: { x: number; y: number } = { x: 0, y: 0 };
  private wobbleLeft = 0;
  private peekLeft = 0;
  private mouthClosed = false;
  private readonly brows: Mesh[] = [];
  private readonly plate: Group = new Group();
  private time = 0;
  private nextBlink = 2.5;
  private blinkLeft = 0;
  private squashAmount = 1;
  private squashTarget = 1;
  private squashTimer = 0;
  private mouthScale = 1;
  private mouthTarget = 1;
  private wideTimer = 0;
  private blinkSeed = 37;
  private expression: ToadExpression = 'idle';

  /** Materiales propios del sapo: se pueden cambiar (sapo de oro) sin tocar los bronces de la mesa. */
  private readonly skin: MeshPhongMaterial;
  private readonly skinDeep: MeshPhongMaterial;
  private skinName: ToadSkin = 'bronze';
  private skinFrom: SkinLook = lookOf('bronze');
  private skinTo: SkinLook = lookOf('bronze');
  private skinT = 1;

  constructor(materials: Materials, physics: PhysicsTuning) {
    this.group.name = 'toad';
    this.group.add(this.body);
    this.skin = materials.bronze.clone();
    this.skinDeep = materials.bronzeDeep.clone();
    const blob = new IcosahedronGeometry(1, 2);
    const part = (rx: number, ry: number, rz: number, x: number, y: number, z: number, material = this.skin) => {
      const mesh = new Mesh(blob, material);
      mesh.scale.set(rx, ry, rz);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.body.add(mesh);
      return mesh;
    };

    // Patas traseras y delanteras.
    for (const side of [-1, 1]) {
      part(0.026, 0.02, 0.036, side * 0.05, 0.014, -0.02, this.skinDeep);
      part(0.013, 0.007, 0.018, side * 0.032, 0.006, 0.042, this.skinDeep);
    }
    // Cuerpo y cabeza.
    part(0.058, 0.042, 0.052, 0, 0.034, -0.006);
    part(0.043, 0.033, 0.036, 0, 0.09, 0.004);

    // Ojos con pupila y brillo; las cejas aparecen solo cuando está enojado.
    const { eyes } = physics.toad;
    const pupilGeometry = new SphereGeometry(eyes.radius * 0.55, 8, 6);
    const sparkleGeometry = new SphereGeometry(eyes.radius * 0.2, 6, 4);
    const browGeometry = new BoxGeometry(0.02, 0.004, 0.006);
    for (const side of [-1, 1]) {
      const x = side * eyes.center.x;
      part(eyes.radius * 1.15, eyes.radius * 1.15, eyes.radius * 1.15, x, eyes.center.y, eyes.center.z);
      const pupil = new Mesh(pupilGeometry, materials.pupil);
      pupil.position.set(x, eyes.center.y + 0.001, eyes.center.z + eyes.radius * 0.85);
      this.body.add(pupil);
      this.pupils.push(pupil);
      this.pupilBase.push({ x: pupil.position.x, y: pupil.position.y, z: pupil.position.z });
      const sparkle = new Mesh(sparkleGeometry, materials.sparkle);
      sparkle.position.set(x + 0.003, eyes.center.y + 0.004, eyes.center.z + eyes.radius * 1.25);
      this.body.add(sparkle);
      const brow = new Mesh(browGeometry, materials.bronzeDeep);
      brow.position.set(x, eyes.center.y + eyes.radius * 1.25, eyes.center.z + 0.006);
      brow.rotation.z = side * 0.35;
      brow.visible = false;
      this.body.add(brow);
      this.brows.push(brow);
    }

    // Boca: cavidad oscura con aro amarillo, en el mismo lugar que el sensor de la física.
    const { mouth, bar } = physics.toad;
    const cavity = new Mesh(new CircleGeometry(1, 18), materials.mouth);
    cavity.scale.set(0.024, 0.016, 1);
    const rim = new Mesh(new TorusGeometry(1, 0.12, 4, 18), materials.mouthRim);
    rim.scale.set(0.024, 0.016, 0.024);
    this.mouthGroup.add(cavity, rim);
    this.mouthGroup.position.set(mouth.x, mouth.y, 0.041);
    this.body.add(this.mouthGroup);

    // Placa de Don Cerrojo, del mismo tamaño que la de la física.
    const plateMesh = new Mesh(
      new BoxGeometry(bar.halfExtents.x * 2, bar.halfExtents.y * 1.1, bar.halfExtents.z * 2),
      materials.metal,
    );
    plateMesh.castShadow = true;
    const bolt = new Mesh(new SphereGeometry(0.005, 6, 4), materials.holeRim);
    bolt.position.z = bar.halfExtents.z + 0.001;
    this.plate.add(plateMesh, bolt);
    this.plate.position.set(bar.center.x, bar.center.y, bar.center.z);
    this.plateZ = bar.center.z;
    this.plate.visible = false;
    this.body.add(this.plate);

    // Gorro de fiesta de la Noche brava, ladeado sobre la cabeza. No toca la física: la boca y la placa son las
    // mismas.
    const hat = new Mesh(
      new ConeGeometry(0.017, 0.046, 14, 1, true),
      new MeshLambertMaterial({ map: partyHatTexture(), side: DoubleSide }),
    );
    hat.position.y = 0.023;
    const pompom = new Mesh(new SphereGeometry(0.0062, 8, 6), new MeshLambertMaterial({ color: new Color('#FFE14D') }));
    pompom.position.y = 0.047;
    const band = new Mesh(
      new TorusGeometry(0.0165, 0.0022, 4, 16),
      new MeshLambertMaterial({ color: new Color('#FF2E88') }),
    );
    band.rotation.x = Math.PI / 2;
    this.hat.add(hat, pompom, band);
    this.hat.position.set(0.006, 0.114, -0.012);
    this.hat.rotation.set(-0.18, 0, -0.32);
    this.hat.traverse((child) => {
      child.castShadow = true;
    });
    this.hat.visible = false;
    this.body.add(this.hat);
  }

  private plateZ = 0;
  private readonly hat = new Group();

  /** Gorro de fiesta: solo en la Noche brava. */
  setPartyHat(on: boolean): void {
    this.hat.visible = on;
  }

  get partyHat(): boolean {
    return this.hat.visible;
  }

  /** Mira hacia un punto del mundo (la retícula). null vuelve a mirar al frente. */
  lookAt(point: { x: number; y: number; z: number } | null): void {
    if (!point) {
      this.lookTarget = { x: 0, y: 0 };
      return;
    }
    const origin = this.group.position;
    const dx = point.x - origin.x;
    const dz = point.z - origin.z;
    const dy = point.y - 0.12;
    const length = Math.hypot(dx, dy, dz) || 1;
    this.lookTarget = { x: dx / length, y: dy / length };
  }

  /** Tiembla cuando una moneda lo roza sin entrar. */
  wobble(seconds = 0.25): void {
    this.wobbleLeft = seconds;
  }

  /** Don Cerrojo asoma la placa un instante antes de cerrar la boca. */
  peekPlate(seconds = 0.45): void {
    if (this.mouthClosed) return;
    this.peekLeft = seconds;
    this.plate.visible = true;
  }

  /**
   * Bronce de siempre, pátina verde u oro (objetos de Tu mesa). Con `animate`, el color pasa de una piel a la otra
   * en un instante en vez de saltar.
   */
  setSkin(skin: ToadSkin, animate = false): void {
    if (skin === this.skinName && this.skinT >= 1) return;
    this.skinName = skin;
    this.skinFrom = {
      color: this.skin.color.clone(),
      specular: this.skin.specular.clone(),
      shininess: this.skin.shininess,
      deep: this.skinDeep.color.clone(),
    };
    this.skinTo = lookOf(skin);
    this.skinT = animate ? 0 : 1;
    this.applySkin(this.skinT);
  }

  /** Celebra un cambio de Tu mesa: boca grande y un saltito, como con el "¡SAPO!" pero más corto. */
  celebrate(): void {
    this.openWide(0.45);
    this.squash(1.22, 0.14);
  }

  private applySkin(t: number): void {
    const k = 1 - (1 - t) ** 3;
    this.skin.color.copy(this.skinFrom.color).lerp(this.skinTo.color, k);
    this.skin.specular.copy(this.skinFrom.specular).lerp(this.skinTo.specular, k);
    this.skin.shininess = this.skinFrom.shininess + (this.skinTo.shininess - this.skinFrom.shininess) * k;
    this.skinDeep.color.copy(this.skinFrom.deep).lerp(this.skinTo.deep, k);
  }

  setMouthClosed(closed: boolean): void {
    this.mouthClosed = closed;
    this.peekLeft = 0;
    this.plate.position.z = this.plateZ;
    this.plate.visible = closed;
    this.mouthGroup.visible = !closed;
    this.setExpression(closed ? 'angry' : 'idle');
  }

  setExpression(expression: ToadExpression): void {
    this.expression = expression;
    for (const brow of this.brows) brow.visible = expression === 'angry';
  }

  /** Aplasta (<1) o estira (>1) el sapo y vuelve solo a su forma. */
  squash(amount: number, seconds = 0.18): void {
    this.squashTarget = amount;
    this.squashTimer = seconds;
  }

  /** Boca enorme del "¡SAPO!". */
  openWide(seconds = 0.6): void {
    this.mouthTarget = 1.35;
    this.wideTimer = seconds;
    this.squash(1.15, seconds);
    this.setExpression('happy');
  }

  update(dt: number): void {
    this.time += dt;
    if (this.skinT < 1) {
      this.skinT = Math.min(1, this.skinT + dt / SKIN_FADE_SECONDS);
      this.applySkin(this.skinT);
    }
    // Respiración suave mientras el jugador apunta.
    const breath = 1 + Math.sin(this.time * Math.PI) * 0.012;

    if (this.squashTimer > 0) {
      this.squashTimer -= dt;
      if (this.squashTimer <= 0) this.squashTarget = 1;
    }
    this.squashAmount += (this.squashTarget - this.squashAmount) * Math.min(1, dt * 18);
    const sy = this.squashAmount * breath;
    const sxz = 1 / Math.sqrt(this.squashAmount);
    this.body.scale.set(sxz, sy, sxz);

    if (this.wideTimer > 0) {
      this.wideTimer -= dt;
      if (this.wideTimer <= 0) {
        this.mouthTarget = 1;
        if (this.expression === 'happy') this.setExpression('idle');
      }
    }
    this.mouthScale += (this.mouthTarget - this.mouthScale) * Math.min(1, dt * 14);
    this.mouthGroup.scale.setScalar(this.mouthScale);

    // Los ojos siguen la retícula.
    this.look.x += (this.lookTarget.x - this.look.x) * Math.min(1, dt * 10);
    this.look.y += (this.lookTarget.y - this.look.y) * Math.min(1, dt * 10);
    this.pupils.forEach((pupil, i) => {
      const base = this.pupilBase[i];
      if (!base) return;
      pupil.position.set(base.x + this.look.x * 0.004, base.y + this.look.y * 0.003, base.z);
    });

    // Tiembla al ser rozado.
    if (this.wobbleLeft > 0) {
      this.wobbleLeft = Math.max(0, this.wobbleLeft - dt);
      this.group.rotation.z = Math.sin(this.wobbleLeft * 60) * 0.06 * (this.wobbleLeft / 0.25);
    } else {
      this.group.rotation.z = 0;
    }

    // La placa asoma y se vuelve a esconder.
    if (this.peekLeft > 0) {
      this.peekLeft = Math.max(0, this.peekLeft - dt);
      const t = 1 - this.peekLeft / 0.45;
      this.plate.position.z = this.plateZ + 0.012 * Math.sin(Math.PI * Math.min(1, t));
      if (this.peekLeft === 0 && !this.mouthClosed) {
        this.plate.visible = false;
        this.plate.position.z = this.plateZ;
      }
    }

    // Parpadeo de 100 ms cada 3 a 6 s.
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkLeft = 0.1;
      // Intervalo pseudoaleatorio entre 3 y 6 s, determinista para las capturas de prueba.
      this.blinkSeed = (this.blinkSeed * 9301 + 49297) % 233280;
      this.nextBlink = 3 + (this.blinkSeed / 233280) * 3;
    }
    const blinking = this.blinkLeft > 0;
    if (blinking) this.blinkLeft -= dt;
    for (const pupil of this.pupils) pupil.scale.y = blinking ? 0.12 : this.expression === 'happy' ? 0.55 : 1;
  }
}
