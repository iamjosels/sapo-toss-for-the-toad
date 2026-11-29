export interface LoopCallbacks {
  /** Paso fijo de simulación (física y lógica). */
  fixedUpdate(dt: number): void;
  /** Render a la tasa del monitor. `alpha` es la fracción del siguiente paso fijo, para interpolar. */
  render(alpha: number, frameDt: number): void;
}

export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(id: number): void;
}

export interface LoopOptions {
  fixedDt: number;
  maxSubSteps: number;
  maxFrameDt: number;
}

export const DEFAULT_LOOP_OPTIONS: LoopOptions = { fixedDt: 1 / 240, maxSubSteps: 16, maxFrameDt: 0.1 };

const browserScheduler: FrameScheduler = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
};

/**
 * Game loop de paso fijo con acumulador. La simulación se puede pausar (menús)
 * o congelar unos milisegundos (hit-stop) sin detener el render ni la interfaz.
 */
export class GameLoop {
  private accumulator = 0;
  private lastTimeMs: number | null = null;
  private frameId: number | null = null;
  private simulationPaused = false;
  private hitStopRemaining = 0;
  private timeScale = 1;
  private stepCount = 0;

  constructor(
    private readonly callbacks: LoopCallbacks,
    private readonly options: LoopOptions = DEFAULT_LOOP_OPTIONS,
    private readonly scheduler: FrameScheduler = browserScheduler,
  ) {}

  start(): void {
    if (this.frameId !== null) return;
    this.lastTimeMs = null;
    const frame = (timeMs: number) => {
      this.tick(timeMs);
      this.frameId = this.scheduler.request(frame);
    };
    this.frameId = this.scheduler.request(frame);
  }

  stop(): void {
    if (this.frameId !== null) this.scheduler.cancel(this.frameId);
    this.frameId = null;
  }

  /** Avanza un fotograma. Es público para poder probar el loop sin navegador. */
  tick(timeMs: number): number {
    const frameDt = this.lastTimeMs === null ? 0 : Math.min((timeMs - this.lastTimeMs) / 1000, this.options.maxFrameDt);
    this.lastTimeMs = timeMs;
    let steps = 0;

    if (this.hitStopRemaining > 0) {
      this.hitStopRemaining = Math.max(0, this.hitStopRemaining - frameDt);
    } else if (!this.simulationPaused) {
      this.accumulator += frameDt * this.timeScale;
      while (this.accumulator >= this.options.fixedDt && steps < this.options.maxSubSteps) {
        this.callbacks.fixedUpdate(this.options.fixedDt);
        this.accumulator -= this.options.fixedDt;
        steps++;
      }
      // Si no alcanzó, se descarta el tiempo sobrante para no entrar en espiral.
      if (steps === this.options.maxSubSteps) this.accumulator = 0;
    }

    this.stepCount += steps;
    this.callbacks.render(this.accumulator / this.options.fixedDt, frameDt);
    return steps;
  }

  setSimulationPaused(paused: boolean): void {
    this.simulationPaused = paused;
    if (paused) this.accumulator = 0;
  }

  get isSimulationPaused(): boolean {
    return this.simulationPaused;
  }

  /** Congela la simulación durante `seconds` (hit-stop). El render sigue. */
  hitStop(seconds: number): void {
    this.hitStopRemaining = Math.max(this.hitStopRemaining, seconds);
  }

  setTimeScale(scale: number): void {
    this.timeScale = Math.max(0, scale);
  }

  get totalSteps(): number {
    return this.stepCount;
  }
}
