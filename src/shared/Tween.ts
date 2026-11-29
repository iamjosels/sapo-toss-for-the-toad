import { Easing, type EasingName } from './easing';

export interface TweenOptions {
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly easing?: EasingName;
  readonly delay?: number;
  readonly onUpdate: (value: number, progress: number) => void;
  readonly onComplete?: () => void;
}

interface ActiveTween {
  readonly id: number;
  readonly options: TweenOptions;
  elapsed: number;
  done: boolean;
}

interface ScheduledCall {
  readonly id: number;
  at: number;
  readonly fn: () => void;
}

/**
 * Tweens y llamadas programadas que avanzan con el tiempo del juego (no con relojes del navegador): así se
 * pueden pausar, probar sin DOM y sincronizar con el hit-stop. Es puro: no conoce Three.js ni el DOM.
 */
export class Tweener {
  private tweens: ActiveTween[] = [];
  private calls: ScheduledCall[] = [];
  private nextId = 1;
  private clock = 0;

  get time(): number {
    return this.clock;
  }

  get active(): number {
    return this.tweens.length + this.calls.length;
  }

  /** Anima un valor de `from` a `to`. Devuelve un id para cancelarlo. */
  tween(options: TweenOptions): number {
    if (!(options.duration >= 0)) throw new RangeError('La duración debe ser >= 0');
    const id = this.nextId++;
    this.tweens.push({ id, options, elapsed: -(options.delay ?? 0), done: false });
    if (options.duration === 0 && (options.delay ?? 0) === 0)
      this.finish(this.tweens[this.tweens.length - 1] as ActiveTween);
    return id;
  }

  /** Ejecuta `fn` dentro de `seconds` segundos de juego. */
  after(seconds: number, fn: () => void): number {
    const id = this.nextId++;
    this.calls.push({ id, at: this.clock + Math.max(0, seconds), fn });
    return id;
  }

  /** Programa una secuencia de pasos relativos al instante actual. */
  timeline(steps: readonly { at: number; run: () => void }[]): number[] {
    return steps.map((step) => this.after(step.at, step.run));
  }

  cancel(id: number): void {
    this.tweens = this.tweens.filter((tween) => tween.id !== id);
    this.calls = this.calls.filter((call) => call.id !== id);
  }

  clear(): void {
    this.tweens = [];
    this.calls = [];
  }

  update(dt: number): void {
    this.clock += dt;
    for (const tween of this.tweens) {
      if (tween.done) continue;
      tween.elapsed += dt;
      if (tween.elapsed < 0) continue;
      const { duration, from, to, easing = 'linear', onUpdate } = tween.options;
      const progress = duration === 0 ? 1 : Math.min(1, tween.elapsed / duration);
      onUpdate(from + (to - from) * Easing[easing](progress), progress);
      if (progress >= 1) this.finish(tween);
    }
    this.tweens = this.tweens.filter((tween) => !tween.done);
    const due = this.calls.filter((call) => call.at <= this.clock).sort((a, b) => a.at - b.at || a.id - b.id);
    if (due.length > 0) {
      this.calls = this.calls.filter((call) => call.at > this.clock);
      for (const call of due) call.fn();
    }
  }

  /**
   * Termina todo de inmediato, en orden: cada tween salta a su valor final y cada llamada programada se
   * ejecuta, incluidas las que se programen mientras tanto. Sirve para que un clic salte una animación.
   */
  flush(): void {
    for (let guard = 0; guard < 1000 && (this.tweens.length > 0 || this.calls.length > 0); guard++) {
      const nextCall = this.calls.reduce<ScheduledCall | null>(
        (soonest, call) =>
          !soonest || call.at < soonest.at || (call.at === soonest.at && call.id < soonest.id) ? call : soonest,
        null,
      );
      const pendingTweens = this.tweens.filter((tween) => !tween.done);
      const tweenEnd = (tween: ActiveTween) => this.clock - tween.elapsed + tween.options.duration;
      const nextTween = pendingTweens.reduce<ActiveTween | null>(
        (soonest, tween) => (!soonest || tweenEnd(tween) < tweenEnd(soonest) ? tween : soonest),
        null,
      );
      if (nextTween && (!nextCall || tweenEnd(nextTween) <= nextCall.at)) {
        this.clock = Math.max(this.clock, tweenEnd(nextTween));
        this.finish(nextTween);
        this.tweens = this.tweens.filter((tween) => !tween.done);
        continue;
      }
      if (nextCall) {
        this.clock = Math.max(this.clock, nextCall.at);
        this.calls = this.calls.filter((call) => call.id !== nextCall.id);
        nextCall.fn();
      }
    }
  }

  private finish(tween: ActiveTween): void {
    if (tween.done) return;
    tween.done = true;
    tween.options.onUpdate(tween.options.to, 1);
    tween.options.onComplete?.();
  }
}
