import type { Object3D } from 'three';
import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Sphere,
  SpotLight,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { PhysicsTuning, Vec3Like } from '../../config/physics';
import { MOODS, PALETTE, type PixelScale, type SceneTuning } from '../../config/scene';
import type { BoardSnapshot } from '../../domain/snapshots';
import { cellCenter } from '../physics/geometry';
import type { CoinView, MovingPieceView } from '../physics/SapoPhysics';
import { AimOverlay, type AimVisual } from './AimOverlay';
import { Materials } from './materials';
import { Backdrop } from './models/Backdrop';
import { CoinModels } from './models/CoinModels';
import { buildTable } from './models/TableModel';
import { TargetModels } from './models/TargetModels';
import type { ToadModel } from './models/ToadModel';
import { fitVerticalFov } from './pixelMath';
import { EffectsLayer } from './models/EffectsLayer';
import { Tweener } from '../../shared/Tween';
import { shakeOffset } from '../../shared/shake';
import { PixelPipeline } from './PixelPipeline';
import { ModelStudio } from './ModelStudio';
import type { AimTheme, CosmeticSlot, TableFinish, ToadSkin } from '../../domain/types';
import { BRAVA_MOODS, PARTY } from '../../config/brava';
import { PartyLayer } from './models/PartyLayer';

/** Cuánto tarda la madera nueva en pintar la mesa de punta a punta. */
const FINISH_SWEEP_SECONDS = 0.6;

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

export interface AimPick {
  readonly point: Vec3Like;
  readonly onMouth: boolean;
}

/**
 * Adaptador de render con Three.js. Dibuja la mesa, el sapo, las piezas, las monedas y el barrio a partir del
 * tablero del dominio y de lo que informa la física. No decide nada del juego.
 */
export class SceneRenderer {
  readonly renderer: WebGLRenderer;
  readonly camera: PerspectiveCamera;
  private readonly scene = new Scene();
  private readonly materials = new Materials();
  private readonly targets: TargetModels;
  private readonly coins: CoinModels;
  private readonly backdrop = new Backdrop();
  private readonly overlay: AimOverlay;
  private readonly pipeline: PixelPipeline;
  private readonly raycaster = new Raycaster();
  private readonly tablePlane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly cameraTarget = new Vector3();
  private readonly rim: DirectionalLight;
  private readonly lamp: SpotLight;
  private readonly sky: HemisphereLight;
  private lampIntensity = 0;
  /** En la mesa del jefe la lámpara late apenas, como un pulso; se apaga con "sin destellos". */
  private tension = false;
  /** Destello extra de la lámpara al cambiar la mesa (0 a 1). */
  private lampBoost = 0;
  private finish: TableFinish = 'classic';
  private finishTween = 0;
  /** Noche brava: la fiesta (luces, papel picado, foquitos, cohetes, gorro) y el ambiente brava del barrio. */
  private readonly party: PartyLayer;
  private brava = false;
  private moodState = { index: 0, variation: 0, boss: false };
  private flashesEnabled = true;
  private readonly tweens = new Tweener();
  readonly effects: EffectsLayer;
  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeAmplitude = 0;
  private time = 0;
  private aim: AimVisual | null = null;
  private zoom = 0;
  private zoomTarget = 0;
  private shift = 0;
  private shiftTarget = 0;
  private cssWidth = 1;
  private cssHeight = 1;
  private studioInstance: ModelStudio | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly physics: PhysicsTuning,
    private readonly tuning: SceneTuning,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.setClearColor(new Color(PALETTE.night));

    const { camera } = tuning;
    this.camera = new PerspectiveCamera(camera.fov, 16 / 9, camera.near, camera.far);
    this.cameraTarget.set(camera.target.x, camera.target.y, camera.target.z);
    this.scene.background = new Color(PALETTE.night);
    this.scene.fog = new Fog(new Color(PALETTE.night), 7, 14);

    this.tablePlane.constant = -physics.coin.thickness / 2;
    this.overlay = new AimOverlay({
      tableHalf: physics.table.size / 2,
      surfaceY: 0,
      perfectWindow: physics.pulse.perfectWindow,
    });
    this.scene.add(buildTable(this.materials, physics, tuning));
    this.targets = new TargetModels(this.materials, physics);
    this.scene.add(this.targets.group);
    this.coins = new CoinModels(this.materials, physics, tuning);
    this.scene.add(this.coins.group);
    this.scene.add(this.backdrop.group);
    this.effects = new EffectsLayer(this.materials, physics, this.tweens);
    this.scene.add(this.effects.group);
    this.party = new PartyLayer(PARTY, physics);
    this.party.attach(this.scene);

    // Lámpara cálida de cantina sobre la mesa, ambiente oscuro, contorno frío y un relleno suave.
    const { lamp, ambient } = tuning.lights;
    const spot = new SpotLight(new Color(lamp.color), lamp.intensity, 4, lamp.angle, 0.55, 1.6);
    this.lamp = spot;
    this.lampIntensity = lamp.intensity;
    spot.position.set(lamp.position.x, lamp.position.y, lamp.position.z);
    spot.target.position.set(0, 0, -0.03);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0004;
    spot.shadow.normalBias = 0.002;
    spot.shadow.camera.near = 0.3;
    spot.shadow.camera.far = 3;
    this.scene.add(spot, spot.target);
    this.sky = new HemisphereLight(new Color(ambient.sky), new Color(ambient.ground), ambient.intensity);
    this.scene.add(this.sky);
    this.rim = new DirectionalLight(new Color(MOODS[0]?.rim ?? PALETTE.cyan), tuning.lights.rimIntensity);
    this.rim.position.set(-0.9, 0.7, -1.2);
    this.scene.add(this.rim);
    const fill = new DirectionalLight(new Color(PALETTE.cream), tuning.lights.fillIntensity);
    fill.position.set(0.4, 0.6, 1.4);
    this.scene.add(fill);

    this.pipeline = new PixelPipeline(this.renderer, tuning);
    this.setMood(0);
  }

  // ---------------------------------------------------------------- estado de la escena

  setBoard(board: BoardSnapshot): void {
    this.targets.build(board);
  }

  /** Estudio de ilustraciones con los mismos modelos y materiales de la mesa. Se crea al primer uso. */
  get studio(): ModelStudio {
    this.studioInstance ??= new ModelStudio(this.renderer, this.materials, this.physics, this.tuning);
    return this.studioInstance;
  }

  get toad(): ToadModel | null {
    return this.targets.toad;
  }

  /** Sapo de bronce o de oro (desbloqueable). */
  /** Piel del sapo (Tu mesa). Con `animate`, el color pasa de una a otra en un instante. */
  setToadSkin(skin: ToadSkin, animate = false): void {
    this.targets.setToadSkin(skin, animate);
  }

  /**
   * Acabado de la mesa (Tu mesa): clásica, nogal o pintada chicha. Con `animate`, la madera nueva entra pintando la
   * mesa en diagonal con un filo de luz; si llega otro cambio a mitad de camino, el anterior se completa al instante.
   */
  setTableFinish(finish: TableFinish, animate = false): void {
    if (finish === this.finish && this.finishTween === 0) return;
    if (this.finishTween !== 0) {
      this.tweens.cancel(this.finishTween);
      this.finishTween = 0;
      this.materials.setTableFinish(this.finish);
    }
    if (finish === this.finish) return;
    this.finish = finish;
    if (!animate) {
      this.materials.setTableFinish(finish);
      return;
    }
    // El recorrido va de la esquina de adelante a la izquierda a la de atrás a la derecha (x - z), cajonera incluida.
    this.materials.startFinishSweep(finish, this.physics.table.size * 0.62);
    this.finishTween = this.tweens.tween({
      from: 0,
      to: 1,
      duration: FINISH_SWEEP_SECONDS,
      easing: 'inOutSine',
      onUpdate: (value) => {
        this.materials.finishSweep = value;
      },
      onComplete: () => {
        this.finishTween = 0;
        this.materials.setTableFinish(finish);
      },
    });
  }

  /** Acabado que tiene (o hacia el que va) la mesa, para pruebas. */
  get tableFinish(): TableFinish {
    return this.finish;
  }

  /** Colores de la línea de tiro (Tu mesa): crema, neón u oro. */
  setAimTheme(theme: AimTheme): void {
    this.overlay.setTheme(theme);
  }

  /**
   * Festejo de un objeto recién puesto en Tu mesa: el sapo abre la boca y salta, la lámpara brilla sobre la mesa
   * recién pintada o la mira late. Sin destellos, la lámpara y la mira no saltan.
   */
  celebrateCosmetic(slot: CosmeticSlot): void {
    const toad = this.targets.toad;
    if (slot === 'toad') toad?.celebrate();
    if (slot === 'table') {
      toad?.squash(0.82, 0.12);
      if (this.flashesEnabled) {
        this.tweens.tween({
          from: 1,
          to: 0,
          duration: 0.7,
          easing: 'outCubic',
          onUpdate: (value) => {
            this.lampBoost = value;
          },
        });
      }
    }
    if (slot === 'aim') this.overlay.pulse();
  }

  setMouthClosed(closed: boolean): void {
    this.targets.toad?.setMouthClosed(closed);
  }

  /**
   * Ambiente del barrio según el color script (`moodIndex`): hora del cielo, horizonte, pared, afiches, neón,
   * lámpara y luz ambiente. `variation` cambia las ventanas de cada mesa (las tres mesas de un barrio comparten el
   * cielo pero no la calle) y `boss` hace latir la lámpara en la mesa del jefe.
   */
  setMood(moodIndex: number, variation = moodIndex, boss = false, brava = this.brava): void {
    this.moodState = { index: moodIndex, variation, boss };
    this.brava = brava;
    this.party.setActive(brava);
    this.targets.setPartyHat(brava);
    const moods = brava ? BRAVA_MOODS : MOODS;
    const mood = moods[Math.min(moods.length - 1, Math.max(0, moodIndex))];
    if (!mood) return;
    this.backdrop.setMood(mood, 7 + variation);
    this.rim.color.set(mood.rim);
    this.lamp.color.set(mood.lamp.color);
    this.lampIntensity = mood.lamp.intensity;
    this.lamp.intensity = mood.lamp.intensity;
    this.sky.color.set(mood.ambient.sky);
    this.sky.groundColor.set(mood.ambient.ground);
    this.sky.intensity = mood.ambient.intensity;
    (this.scene.background as Color).set(mood.fog);
    this.scene.fog?.color.set(mood.fog);
    this.renderer.setClearColor(new Color(mood.fog));
    this.tension = boss;
  }

  /** Prende o apaga la fiesta sobre el barrio que se está viendo (la mesa, o la vista previa del título). */
  setBrava(brava: boolean): void {
    if (brava === this.brava) return;
    const { index, variation, boss } = this.moodState;
    this.setMood(index, variation, boss, brava);
  }

  get isBrava(): boolean {
    return this.brava;
  }

  /** Ambiente (barrio) que se está viendo. */
  get moodIndex(): number {
    return this.moodState.index;
  }

  /** Lo que se ve de la fiesta, para las pruebas. */
  get partyState(): { active: boolean; hat: boolean; confetti: number } {
    return {
      active: this.party.isActive,
      hat: this.targets.toad?.partyHat ?? false,
      confetti: this.party.confettiAlive,
    };
  }

  /** Lluvia de papel picado sobre la mesa (festejos de la Noche brava). */
  confetti(center: Vec3Like, count: number): void {
    this.party.burst(center, count);
  }

  syncPhysics(coins: readonly CoinView[], moving: readonly MovingPieceView[]): void {
    this.coins.sync(coins);
    this.overlay.setTrails(coins);
    this.targets.updateMoving(moving);
  }

  clearCoins(): void {
    this.coins.clear();
    this.effects.clear();
    this.party.clearConfetti();
  }

  /** Sacudida de cámara de baja amplitud que decae (se puede reducir desde Opciones). */
  shake(amplitude: number, duration: number): void {
    this.shakeAmplitude = amplitude;
    this.shakeDuration = duration;
    this.shakeTime = 0;
  }

  squashCoin(id: string, amount: number, seconds: number): void {
    this.coins.squash(id, amount, seconds);
  }

  coinTransform(id: string): ReturnType<CoinModels['transform']> {
    return this.coins.transform(id);
  }

  /** Sin destellos: el neón no parpadea y las capturas no destellan. */
  setFlashes(enabled: boolean): void {
    this.backdrop.flicker = enabled;
    this.effects.flashes = enabled;
    this.flashesEnabled = enabled;
    this.party.flashes = enabled;
    this.overlay.setFlashesEnabled(enabled);
  }

  /** Los ojos del sapo siguen la retícula. */
  toadLookAt(point: Vec3Like | null): void {
    this.targets.toad?.lookAt(point);
  }

  setAim(aim: AimVisual | null): void {
    this.aim = aim;
  }

  /** Estado de la mira (tono, brillo del centrado y escala del anillo), para pruebas end to end. */
  get aimState(): { tone: string | null; lock: number; ring: number; reticle: { x: number; z: number } | null } {
    return this.overlay.state;
  }

  /**
   * Corre la mesa hacia un costado de la pantalla sin mover la cámara (fracción del ancho; positivo a la derecha).
   * Tu mesa la usa para dejarle lugar al panel: la perspectiva no cambia, solo el encuadre, y se desliza suave.
   */
  setFrameShift(fraction: number): void {
    this.shiftTarget = Math.max(-0.5, Math.min(0.5, fraction));
  }

  /** Acercamiento suave hacia el sapo (0 = vista normal, 1 = cerca), para el "¡SAPO!". */
  setZoom(amount: number): void {
    this.zoomTarget = Math.max(0, Math.min(1, amount));
  }

  setPixelScale(scale: PixelScale): void {
    this.pipeline.setPixelScale(scale);
  }

  get pixelScale(): PixelScale {
    return this.pipeline.pixelScale;
  }

  get worldResolution(): { width: number; height: number; factor: number } {
    return this.pipeline.size;
  }

  get coinCount(): number {
    return this.coins.count;
  }

  /** Geometrías y texturas vivas en la GPU: deben quedar estables al reiniciar la partida. */
  get gpuMemory(): { geometries: number; textures: number } {
    const { geometries, textures } = this.renderer.info.memory;
    return { geometries, textures };
  }

  // ---------------------------------------------------------------- tamaño y cámara

  resize(width: number, height: number, pixelRatio: number): void {
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);
    this.renderer.setPixelRatio(Math.min(2, pixelRatio));
    this.renderer.setSize(this.cssWidth, this.cssHeight, false);
    this.overlay.setViewport(this.cssWidth, this.cssHeight, this.renderer.getPixelRatio());
    this.camera.aspect = this.cssWidth / this.cssHeight;
    this.updateCamera();
    this.pipeline.resize();
  }

  private updateCamera(): void {
    const { camera } = this.tuning;
    const base = new Vector3(camera.position.x, camera.position.y, camera.position.z);
    const target = this.cameraTarget;
    const toad = this.targets.toad?.group.position ?? new Vector3();
    // Acercamiento hacia la boca del sapo.
    const closeTarget = new Vector3(toad.x, 0.08, toad.z);
    const closePosition = closeTarget.clone().add(new Vector3(0, 0.22, 0.42));
    const eased = this.zoom * this.zoom * (3 - 2 * this.zoom);
    this.camera.position.lerpVectors(base, closePosition, eased * 0.55);
    const look = target.clone().lerp(closeTarget, eased * 0.7);
    const distance = this.camera.position.distanceTo(new Vector3(0, 0, 0.3));
    this.camera.fov =
      fitVerticalFov(camera.fov, this.camera.aspect, camera.minVisibleWidth, distance) * (1 - eased * 0.2);
    this.camera.lookAt(look);
    this.camera.updateProjectionMatrix();
    // Sin esto, project() usaría la matriz del cuadro anterior hasta el primer render.
    this.camera.updateMatrixWorld();
  }

  // ---------------------------------------------------------------- cuadro

  render(dt: number): void {
    this.time += dt;
    this.tweens.update(dt);
    this.effects.update(dt);
    this.coins.update(dt);
    const shaking = this.shakeTime < this.shakeDuration;
    if (Math.abs(this.zoomTarget - this.zoom) > 1e-4 || shaking) {
      this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 6);
      this.updateCamera();
    }
    if (shaking) {
      this.shakeTime += dt;
      const offset = shakeOffset(this.shakeTime, this.shakeDuration, this.shakeAmplitude);
      this.camera.position.x += offset.x;
      this.camera.position.y += offset.y;
      this.camera.updateMatrixWorld();
    }
    if (Math.abs(this.shiftTarget - this.shift) > 1e-4 || this.shift !== 0) {
      this.shift += (this.shiftTarget - this.shift) * Math.min(1, dt * 7);
      if (Math.abs(this.shift) < 1e-4 && this.shiftTarget === 0) {
        this.shift = 0;
        this.camera.clearViewOffset();
      } else {
        this.camera.setViewOffset(
          this.cssWidth,
          this.cssHeight,
          -this.shift * this.cssWidth,
          0,
          this.cssWidth,
          this.cssHeight,
        );
      }
      this.camera.updateMatrixWorld();
    }
    this.targets.toad?.update(dt);
    this.backdrop.update(this.time);
    this.party.update(dt);
    // Mesa del jefe: la lámpara late ±6 % a ritmo de corazón. En la Noche brava late con la cumbia (unos 114 golpes
    // por minuto). Sin destellos, queda fija.
    const heart = this.tension ? Math.max(0, Math.sin(this.time * 2.4)) ** 6 : 0;
    const dance = this.brava ? Math.max(0, Math.sin(this.time * Math.PI * 1.9)) ** 4 : 0;
    const beat = this.flashesEnabled ? Math.max(heart, dance) : 0;
    this.lamp.intensity = this.lampIntensity * (1 + 0.06 * beat + 0.4 * this.lampBoost);
    this.overlay.set(this.aim, dt);
    this.pipeline.render(this.scene, this.camera, this.aim || this.overlay.hasTrails ? this.overlay.scene : null);
  }

  // ---------------------------------------------------------------- consultas para la interfaz y la entrada

  /** Proyecta un punto del mundo a píxeles CSS del canvas. */
  project(point: Vec3Like): ScreenPoint {
    const v = new Vector3(point.x, point.y, point.z).project(this.camera);
    return {
      x: ((v.x + 1) / 2) * this.cssWidth,
      y: ((1 - v.y) / 2) * this.cssHeight,
      visible: v.z > -1 && v.z < 1,
    };
  }

  /**
   * Punto apuntado bajo el cursor (coordenadas CSS del canvas). Si el rayo pasa por la boca del sapo,
   * se apunta a la boca; si no, al punto de la mesa donde se apoyaría la moneda.
   */
  pickAim(x: number, y: number): AimPick | null {
    const ndc = new Vector2((x / this.cssWidth) * 2 - 1, -(y / this.cssHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const toad = this.targets.toad;
    if (toad) {
      const mouth = new Vector3(
        toad.group.position.x + this.physics.toad.mouth.x,
        this.physics.toad.mouth.y,
        toad.group.position.z + this.physics.toad.mouth.z,
      );
      if (this.raycaster.ray.intersectsSphere(new Sphere(mouth, this.physics.capture.mouth.radius * 1.2))) {
        return { point: { x: mouth.x, y: mouth.y, z: mouth.z }, onMouth: true };
      }
    }
    const hit = this.raycaster.ray.intersectPlane(this.tablePlane, new Vector3());
    return hit ? { point: { x: hit.x, y: hit.y, z: hit.z }, onMouth: false } : null;
  }

  /** Centro de una celda en pantalla (útil para etiquetas de valores y pruebas). */
  projectCell(cell: { row: number; col: number }, height = 0): ScreenPoint {
    const center = cellCenter(cell, this.physics);
    return this.project({ x: center.x, y: height, z: center.z });
  }

  findObject(name: string): Object3D | undefined {
    return this.scene.getObjectByName(name);
  }

  dispose(): void {
    this.pipeline.dispose();
    this.materials.dispose();
    this.renderer.dispose();
  }
}
