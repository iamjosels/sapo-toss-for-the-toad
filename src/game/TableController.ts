import type { GameUseCases } from '../application';
import type { PhysicsTuning, Vec3Like } from '../config/physics';
import { BARRIOS } from '../config/tables';
import type { RunSnapshot, ThrowResult } from '../domain/snapshots';
import type { Cell, ThrowReport, ThrowTicket } from '../domain/types';
import { cellAt } from '../infrastructure/physics/geometry';
import { planLaunch, pulseValue, type LaunchPlan } from '../infrastructure/physics/LaunchModel';
import type { SapoPhysics } from '../infrastructure/physics/SapoPhysics';
import type { AimPick, SceneRenderer } from '../infrastructure/render/SceneRenderer';

export interface ThrowFinished {
  readonly ticket: ThrowTicket;
  readonly report: ThrowReport;
  readonly result: ThrowResult;
  readonly run: RunSnapshot;
}

export interface AimInfo {
  readonly cell: Cell | null;
  readonly onMouth: boolean;
}

export interface TableControllerListener {
  onRun?(run: RunSnapshot): void;
  /** El jugador apuntó: la celda bajo la retícula (null fuera de la mesa) y si está sobre la boca del sapo. */
  onAim?(aim: AimInfo): void;
  /** El jugador empezó a cargar la barra. */
  onCharge?(): void;
  /** El jugador quiso cargar, pero el lanzamiento está en pausa (por ejemplo, mientras lee el tutorial). */
  onPressBlocked?(): void;
  onThrowStarted?(ticket: ThrowTicket, plan: LaunchPlan): void;
  onThrowFinished?(finished: ThrowFinished): void;
  onError?(error: unknown): void;
}

/**
 * Une la entrada, los casos de uso, la física y el render en la mesa. Apuntar mueve la retícula; mantener
 * presionado carga la barra de pulso; soltar lanza. El informe de la física vuelve al dominio por ResolveThrow.
 */
export class TableController {
  private pick: AimPick | null = null;
  private previewPoint: Vec3Like | null = null;
  private lookAround = false;
  private chargeStart: number | null = null;
  private clock = 0;
  private inFlight: ThrowTicket | null = null;
  private enabled = true;
  /** Se puede apuntar pero no lanzar: el tutorial lo pide mientras el jugador lee. */
  private throwLocked = false;
  /** Ritmo de la barra de pulso del barrio actual. */
  private pulseFrequency: number;
  private readonly listeners = new Set<TableControllerListener>();

  constructor(
    private readonly game: GameUseCases,
    private readonly physics: SapoPhysics,
    private readonly renderer: SceneRenderer,
    private readonly tuning: PhysicsTuning,
  ) {
    physics.events.on('throwResolved', ({ report }) => this.finish(report));
    this.pulseFrequency = tuning.pulse.frequency;
  }

  listen(listener: TableControllerListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Prepara física y render para la mesa actual (tablero, luz del barrio y boca del sapo). */
  enterTable(run: RunSnapshot): void {
    this.physics.clearCoins();
    this.renderer.clearCoins();
    this.physics.setBoard(run.board);
    this.renderer.setBoard(run.board);
    const barrio = BARRIOS[run.table.barrio - 1];
    this.renderer.setMood(barrio?.mood ?? 0, run.table.number, run.table.kind === 'boss', run.stakes === 'brava');
    this.pulseFrequency = barrio?.pulseFrequency ?? this.tuning.pulse.frequency;
    this.applyMouth(run);
    this.inFlight = null;
    this.chargeStart = null;
    this.emit((l) => l.onRun?.(run));
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.chargeStart = null;
  }

  get charging(): boolean {
    return this.chargeStart !== null;
  }

  get busy(): boolean {
    return this.inFlight !== null;
  }

  /** Valor actual de la barra de pulso (−1 a 1), o null si no se está cargando. */
  get pulse(): number | null {
    if (this.chargeStart === null) return null;
    // Empieza en un extremo: soltar de inmediato no regala un tiro perfecto.
    return -Math.cos(2 * Math.PI * this.pulseFrequency * (this.clock - this.chargeStart));
  }

  aimAt(x: number, y: number): void {
    const next = this.renderer.pickAim(x, y);
    // Mientras se carga, salir de la mesa (hacia el cielo) no borra el último punto: el tiro no se pierde.
    if (next || this.chargeStart === null) this.pick = next;
    const pick = this.pick;
    if (!pick || !this.enabled) return;
    const aim: AimInfo = { cell: cellAt(pick.point.x, pick.point.z, this.tuning), onMouth: pick.onMouth };
    this.emit((l) => l.onAim?.(aim));
  }

  /**
   * Vista previa de la mira (Tu mesa): la línea de tiro apunta sola a un punto y carga en bucle, para ver el tema
   * elegido en vivo. null la apaga.
   */
  setPreviewAim(point: Vec3Like | null): void {
    this.previewPoint = point;
  }

  /** Fuera de la partida (título, Tu mesa), el sapo igual sigue el cursor con los ojos. */
  setLookAround(enabled: boolean): void {
    this.lookAround = enabled;
  }

  /** Deja apuntar pero no cargar ni lanzar con el mouse o el teclado. El gancho de pruebas no se ve afectado. */
  setThrowLock(locked: boolean): void {
    this.throwLocked = locked;
    if (locked) this.chargeStart = null;
  }

  press(): void {
    // Sin un punto donde apuntar (el cielo, o Espacio sin haber movido el mouse) no se carga: antes la barra corría
    // y al soltar no salía nada.
    if (!this.canThrow() || !this.pick) return;
    if (this.throwLocked) {
      this.emit((l) => l.onPressBlocked?.());
      return;
    }
    this.chargeStart = this.clock;
    this.emit((l) => l.onCharge?.());
  }

  cancel(): void {
    this.chargeStart = null;
  }

  release(): void {
    const pulse = this.pulse;
    this.chargeStart = null;
    if (pulse === null || !this.pick || this.throwLocked || !this.canThrow()) return;
    this.throwAt(this.pick.point, pulse);
  }

  cycleCoin(direction: 1 | -1): void {
    if (this.inFlight) return;
    try {
      const run = this.game.selectCoin.execute({ direction });
      this.emit((l) => l.onRun?.(run));
    } catch (error) {
      this.emit((l) => l.onError?.(error));
    }
  }

  /** Lanza hacia un punto con un valor de pulso dado. Lo usa la entrada y el gancho de pruebas. */
  throwAt(point: Vec3Like, pulse: number): LaunchPlan | null {
    if (!this.canThrow()) return null;
    try {
      const plan = planLaunch(point, pulse, this.tuning);
      const { ticket } = this.game.beginThrow.execute();
      this.inFlight = ticket;
      this.physics.setMouthClosed(ticket.mouthClosed);
      this.renderer.setMouthClosed(ticket.mouthClosed);
      this.physics.launch(ticket.id, ticket.coinType, plan);
      this.emit((l) => l.onThrowStarted?.(ticket, plan));
      return plan;
    } catch (error) {
      this.emit((l) => l.onError?.(error));
      return null;
    }
  }

  /** Paso fijo de la simulación. */
  fixedUpdate(dt: number): void {
    this.clock += dt;
    this.physics.step();
  }

  /** Un cuadro de render: retícula, trayectoria y objetos sincronizados con la física. */
  frame(): void {
    this.renderer.syncPhysics(this.physics.coinViews(), this.physics.movingPieceViews());
    // El sapo sigue la retícula con los ojos (y el cursor en el título).
    this.renderer.toadLookAt((this.enabled || this.lookAround) && this.pick ? this.pick.point : null);
    if (this.previewPoint) {
      // Carga en bucle, más lenta que en la mesa, para que el anillo se lea con calma.
      const previewPulse = Math.sin(2 * Math.PI * 0.45 * this.clock);
      const plan = planLaunch(this.previewPoint, previewPulse, this.tuning);
      this.renderer.setAim({
        point: plan.aim,
        origin: plan.origin,
        landing: plan.target,
        pulse: previewPulse,
        onMouth: false,
      });
      return;
    }
    const pulse = this.pulse;
    if (!this.pick || !this.enabled || this.inFlight) {
      this.renderer.setAim(null);
      return;
    }
    // Mientras solo se apunta, el camino va limpio a la retícula; al cargar, lleva la desviación del pulso actual.
    const plan = planLaunch(this.pick.point, pulse ?? 0, this.tuning);
    this.renderer.setAim({
      // La retícula va donde apunta de verdad el tiro: fuera de la mesa, pegada a su borde.
      point: plan.aim,
      origin: plan.origin,
      landing: plan.target,
      pulse,
      onMouth: this.pick.onMouth,
    });
  }

  private canThrow(): boolean {
    if (!this.enabled || this.inFlight) return false;
    const run = this.game.getRun.execute();
    return run !== null && run.phase === 'playing' && run.bag.total > 0;
  }

  private finish(report: ThrowReport): void {
    const ticket = this.inFlight;
    if (!ticket || report.throwId !== ticket.id) return;
    this.inFlight = null;
    try {
      const { result, run } = this.game.resolveThrow.execute(report);
      this.applyMouth(run);
      this.emit((l) => l.onThrowFinished?.({ ticket, report, result, run }));
      this.emit((l) => l.onRun?.(run));
    } catch (error) {
      this.emit((l) => l.onError?.(error));
    }
  }

  private applyMouth(run: RunSnapshot): void {
    // La boca se ve cerrada cuando el próximo lanzamiento la tendrá cerrada.
    const closed = run.phase === 'playing' && (run.table.boss?.mouthClosedNext ?? false);
    this.renderer.setMouthClosed(closed);
  }

  private emit(fn: (listener: TableControllerListener) => void): void {
    for (const listener of this.listeners) fn(listener);
  }
}

export { pulseValue };
