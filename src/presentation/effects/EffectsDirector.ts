import { BARRIOS, CHARMS } from '../../config';
import { BRAVA_MUSIC, PARTY } from '../../config/brava';
import type { MusicStyle } from '../../config/tables';
import { JUICE } from '../../config/juice';
import type { PhysicsTuning, Vec3Like } from '../../config/physics';
import type { Cell, CoinPart, CoinType, TargetKind } from '../../domain/types';
import { cellCenter } from '../../infrastructure/physics/geometry';
import type { DomainEventBusMap } from '../../infrastructure/events/EventBusPublisher';
import type { PhysicsEventMap } from '../../infrastructure/physics/SapoPhysics';
import type { EventBus } from '../../shared/EventBus';
import { Tweener } from '../../shared/Tween';
import { clinkPitch, colorForValue, sapoSchedule, type SapoCue } from './juiceMath';

/** Lo que el director necesita de la escena 3D. La implementa el adaptador de render. */
export interface SceneEffects {
  shake(amplitude: number, duration: number): void;
  setZoom(amount: number): void;
  squashCoin(id: string, amount: number, seconds: number): void;
  coinTransform(id: string): {
    position: Vec3Like;
    quaternion: { x: number; y: number; z: number; w: number };
    coinType: CoinType;
    part: CoinPart;
  } | null;
  project(point: Vec3Like): { x: number; y: number; visible: boolean };
  /** Papel picado sobre la mesa: solo en los festejos de la Noche brava. */
  confetti(center: Vec3Like, count: number): void;
  readonly toad: {
    squash(amount: number, seconds?: number): void;
    openWide(seconds?: number): void;
    wobble(seconds?: number): void;
    peekPlate(seconds?: number): void;
  } | null;
  readonly effects: {
    capture(coinType: CoinType, part: CoinPart, from: Vec3Like, to: Vec3Like, duration: number): void;
    fadeOut(
      part: CoinPart,
      position: Vec3Like,
      quaternion: { x: number; y: number; z: number; w: number },
      duration: number,
    ): void;
    dust(position: Vec3Like, intensity: number): void;
    coinRain(center: Vec3Like, count: number): void;
  };
}

export type FloatKind = 'points' | 'sapo' | 'tip' | 'lost' | 'charm';

/** Lo que el director necesita del HUD. */
export interface HudEffects {
  float(text: string, x: number, y: number, kind: FloatKind, color?: string): void;
  flyCoins(count: number, from: { x: number; y: number }): void;
  setBanner(text: string | null, kind?: 'warning' | 'sapo' | 'info' | 'poster'): void;
  flashPulse(): void;
  bumpMultiplier(): void;
}

export interface AudioCues {
  clink(pitch: number, velocity?: number): void;
  wood(speed: number): void;
  bronze(speed: number): void;
  swoosh(): void;
  lost(): void;
  tick(step: number): void;
  buy(): void;
  bossClank(): void;
  sapo(): void;
  drum(): void;
  setIntensity(intensity: 0 | 1): void;
  setStyle(style: MusicStyle): void;
}

export interface JuiceSettings {
  /** 1 = sacudida completa, 0.3 = reducida, 0 = sin sacudida. El hit-stop y los números se mantienen. */
  shake: number;
  flashes: boolean;
}

export interface EffectsDirectorDeps {
  readonly scene: SceneEffects;
  readonly hud: HudEffects;
  readonly audio: AudioCues;
  readonly physicsEvents: EventBus<PhysicsEventMap>;
  readonly domainEvents: EventBus<DomainEventBusMap>;
  readonly physics: PhysicsTuning;
  readonly hitStop: (seconds: number) => void;
  readonly settings: () => JuiceSettings;
  readonly toadCell: () => Cell | null;
}

/**
 * Escucha los eventos de la física y del dominio y dispara el juice: squash, polvo, monedas que caen,
 * números flotantes, sonido y el evento "¡SAPO!" completo. Nunca toca reglas: solo reacciona.
 */
export class EffectsDirector {
  private readonly tweens = new Tweener();
  private readonly capturedKinds = new Map<string, TargetKind>();
  private lastSapoAt = Number.NEGATIVE_INFINITY;
  /** La noche que se juega es la brava: cambia la música y los festejos llevan confeti. */
  private brava = false;

  constructor(private readonly deps: EffectsDirectorDeps) {
    this.listenPhysics();
    this.listenDomain();
  }

  /** Avanza los efectos programados. Llamar en cada cuadro de render. */
  update(dt: number): void {
    this.tweens.update(dt);
  }

  private listenPhysics(): void {
    const { physicsEvents, scene, audio, hud } = this.deps;
    physicsEvents.on('coinLaunched', () => {
      audio.swoosh();
      hud.flashPulse();
    });
    physicsEvents.on('coinImpact', (event) => {
      if (event.part === 'coin') return;
      if (event.first) scene.squashCoin(event.coinId, JUICE.impactSquashAmount, JUICE.impactSquash);
      if (event.speed < 0.25) return;
      if (event.surface === 'bronze') audio.bronze(event.speed);
      else audio.wood(event.speed);
      if (event.part === 'table' && event.speed >= JUICE.dustMinSpeed)
        scene.effects.dust(event.position, event.speed / 4);
    });
    physicsEvents.on('toadTouched', () => scene.toad?.wobble(JUICE.touchWobble));
    physicsEvents.on('coinSplit', () => audio.clink(1600, 0.4));
    physicsEvents.on('coinCaptured', (event) => {
      this.capturedKinds.set(event.coinId, event.targetKind);
      const view = scene.coinTransform(event.coinId);
      const coinType = view?.coinType ?? 'copper';
      const center = cellCenter(event.cell, this.deps.physics);
      const to =
        event.targetKind === 'toad'
          ? {
              x: center.x + this.deps.physics.toad.mouth.x,
              y: this.deps.physics.toad.mouth.y - 0.01,
              z: center.z + this.deps.physics.toad.mouth.z - 0.02,
            }
          : { x: event.position.x * 0.4 + center.x * 0.6, y: -0.02, z: event.position.z * 0.4 + center.z * 0.6 };
      scene.effects.capture(coinType, event.part, event.position, to, JUICE.holeDrop);
    });
    physicsEvents.on('coinLost', (event) => {
      if (event.reason === 'offTable') {
        audio.lost();
        return;
      }
      const view = scene.coinTransform(event.coinId);
      if (view) scene.effects.fadeOut(event.part, view.position, view.quaternion, JUICE.lostFade);
      audio.lost();
      const point = scene.project(event.position);
      hud.float('×', point.x, point.y, 'lost');
    });
  }

  private listenDomain(): void {
    const { domainEvents, scene, audio, hud } = this.deps;
    domainEvents.on('CoinCaptured', (event) => {
      if (event.targetKind === 'toad') return;
      audio.clink(clinkPitch(event.points / Math.max(1, event.multiplier)));
      const point = this.cellScreen(event.cell, 0.02);
      hud.float(
        `+${event.points}`,
        point.x,
        point.y,
        'points',
        colorForValue(event.points / Math.max(1, event.multiplier)),
      );
      scene.toad?.squash(0.95, 0.12);
    });
    domainEvents.on('ToadSapo', (event) => this.sapo(event.points));
    domainEvents.on('MultiplierChanged', () => hud.bumpMultiplier());
    domainEvents.on('TipGranted', (event) => {
      const toad = this.deps.toadCell();
      const from = toad ? this.cellScreen(toad, 0) : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      hud.flyCoins(event.amount, from);
    });
    domainEvents.on('CharmTriggered', (event) => {
      const name = CHARMS[event.charmId].name;
      const text = event.charmId === 'holyCard' ? `${name}: la moneda vuelve` : `${name}: +1 al multiplicador`;
      hud.float(text, window.innerWidth / 2, window.innerHeight * 0.32, 'charm');
      audio.clink(1320, 0.5);
    });
    domainEvents.on('MouthWillClose', () => {
      this.tweens.after(0.25, () => {
        scene.toad?.peekPlate(JUICE.bossWarning.peek);
        audio.bossClank();
      });
    });
    domainEvents.on('TableWon', () => {
      // Si la mesa se ganó con un "¡SAPO!", el afiche espera a que termine la celebración.
      const sapoJustHappened = this.tweens.time - this.lastSapoAt < 0.05;
      const delay = sapoJustHappened ? JUICE.sapo.zoomHold + 0.1 : JUICE.tableWon.posterDelay;
      this.tweens.after(delay, () => {
        hud.setBanner('¡MESA GANADA!', 'poster');
        audio.drum();
        if (this.brava) this.deps.scene.confetti({ x: 0, y: 0, z: -0.05 }, PARTY.confetti.tableWon);
      });
    });
    domainEvents.on('TableStarted', (event) => {
      const barrio = BARRIOS[event.barrio - 1];
      this.brava = event.stakes === 'brava';
      const style = this.brava ? BRAVA_MUSIC[barrio?.mood ?? 0] : barrio?.music;
      if (style) audio.setStyle(style);
      audio.setIntensity(event.bossId ? 1 : 0);
    });
    domainEvents.on('RunLost', () => hud.setBanner('SE ACABÓ LA BOLSA', 'warning'));
    domainEvents.on('OfferPurchased', () => audio.buy());
  }

  /** El momento estrella, capa por capa según la figura 9 del volumen 2. */
  private sapo(points: number): void {
    this.lastSapoAt = this.tweens.time;
    const { scene, audio, hud } = this.deps;
    const settings = this.deps.settings();
    const sapo = JUICE.sapo;
    const toadCell = this.deps.toadCell();
    const toadCenter = toadCell ? cellCenter(toadCell, this.deps.physics) : { x: 0, y: 0, z: 0 };
    const run: Record<SapoCue, () => void> = {
      hitStop: () => this.deps.hitStop(sapo.hitStop),
      shake: () => {
        if (settings.shake > 0) scene.shake(sapo.shakeAmplitude * settings.shake, sapo.shakeDuration);
      },
      fanfare: () => audio.sapo(),
      text: () => {
        const point = toadCell
          ? this.cellScreen(toadCell, 0.16)
          : { x: window.innerWidth / 2, y: window.innerHeight / 3 };
        hud.float(`¡SAPO! +${points}`, point.x, point.y, 'sapo');
      },
      squash: () => scene.toad?.squash(sapo.squash, 0.1),
      zoomIn: () => scene.setZoom(sapo.zoom),
      rain: () => {
        scene.effects.coinRain({ x: toadCenter.x, y: 0, z: toadCenter.z + 0.1 }, sapo.rainCount);
        if (this.brava) scene.confetti({ x: toadCenter.x, y: 0, z: toadCenter.z + 0.12 }, PARTY.confetti.sapo);
      },
      stretch: () => scene.toad?.openWide(sapo.total - sapo.stretchDelay),
      multiplier: () => hud.bumpMultiplier(),
      zoomOut: () => scene.setZoom(0),
      end: () => undefined,
    };
    for (const { at, cue } of sapoSchedule(sapo)) {
      if (at === 0) run[cue]();
      else this.tweens.after(at, run[cue]);
    }
  }

  private cellScreen(cell: Cell, height: number): { x: number; y: number } {
    const center = cellCenter(cell, this.deps.physics);
    const point = this.deps.scene.project({ x: center.x, y: height, z: center.z });
    return { x: point.x, y: point.y };
  }
}
