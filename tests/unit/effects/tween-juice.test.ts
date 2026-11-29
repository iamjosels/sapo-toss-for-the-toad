import { describe, expect, it, vi } from 'vitest';
import { JUICE } from '../../../src/config/juice';
import {
  clinkPitch,
  colorForValue,
  countDuration,
  sapoSchedule,
  shakeOffset,
} from '../../../src/presentation/effects/juiceMath';
import { Tweener } from '../../../src/shared/Tween';

describe('Tweener', () => {
  it('flush termina todo en orden, incluidas las llamadas que se programan al vuelo', () => {
    const tweener = new Tweener();
    const log: string[] = [];
    tweener.tween({
      from: 0,
      to: 10,
      duration: 1,
      onUpdate: (v) => log.push(`t${v}`),
      onComplete: () => log.push('fin'),
    });
    tweener.after(0.5, () => {
      log.push('a');
      tweener.after(2, () => log.push('c'));
    });
    tweener.after(1.5, () => log.push('b'));
    tweener.flush();
    expect(log).toEqual(['a', 't10', 'fin', 'b', 'c']);
    expect(tweener.active).toBe(0);
  });

  it('interpola con la curva pedida y termina en el valor final', () => {
    const tweener = new Tweener();
    const values: number[] = [];
    const done = vi.fn();
    tweener.tween({
      from: 0,
      to: 10,
      duration: 1,
      easing: 'linear',
      onUpdate: (v) => values.push(v),
      onComplete: done,
    });
    tweener.update(0.25);
    tweener.update(0.25);
    expect(values).toEqual([2.5, 5]);
    tweener.update(1);
    expect(values.at(-1)).toBe(10);
    expect(done).toHaveBeenCalledTimes(1);
    expect(tweener.active).toBe(0);
  });

  it('respeta el retraso y las curvas con rebote', () => {
    const tweener = new Tweener();
    const values: number[] = [];
    tweener.tween({ from: 0, to: 1, duration: 0.5, delay: 0.5, easing: 'outBack', onUpdate: (v) => values.push(v) });
    tweener.update(0.4);
    expect(values).toEqual([]);
    tweener.update(0.35);
    expect(values[0]).toBeGreaterThan(0.5);
    tweener.update(0.1);
    expect(Math.max(...values)).toBeGreaterThan(1);
  });

  it('after y timeline se ejecutan en orden con el tiempo del juego', () => {
    const tweener = new Tweener();
    const order: string[] = [];
    tweener.timeline([
      { at: 0.2, run: () => order.push('b') },
      { at: 0.1, run: () => order.push('a') },
      { at: 0.5, run: () => order.push('c') },
    ]);
    tweener.update(0.3);
    expect(order).toEqual(['a', 'b']);
    tweener.update(0.3);
    expect(order).toEqual(['a', 'b', 'c']);
  });

  it('cancel y clear detienen lo pendiente; duración cero termina al instante', () => {
    const tweener = new Tweener();
    const spy = vi.fn();
    const id = tweener.after(0.1, spy);
    tweener.cancel(id);
    tweener.update(1);
    expect(spy).not.toHaveBeenCalled();
    const instant = vi.fn();
    tweener.tween({ from: 0, to: 3, duration: 0, onUpdate: instant });
    expect(instant).toHaveBeenCalledWith(3, 1);
    tweener.after(1, spy);
    tweener.clear();
    expect(tweener.active).toBe(0);
    expect(() => tweener.tween({ from: 0, to: 1, duration: -1, onUpdate: spy })).toThrow(RangeError);
  });
});

describe('Calendario del "¡SAPO!"', () => {
  const schedule = sapoSchedule();

  it('empieza con hit-stop, sacudida y fanfarria en el instante 0', () => {
    expect(
      schedule
        .filter((cue) => cue.at === 0)
        .map((cue) => cue.cue)
        .sort(),
    ).toEqual(['fanfare', 'hitStop', 'shake']);
  });

  it('está ordenado y dura 1.2 s', () => {
    for (let i = 1; i < schedule.length; i++) expect(schedule[i]?.at).toBeGreaterThanOrEqual(schedule[i - 1]?.at ?? 0);
    expect(schedule.at(-1)).toEqual({ at: 1.2, cue: 'end' });
  });

  it('el texto aparece antes del squash, el squash antes del estiramiento y el multiplicador al final', () => {
    const at = (cue: string) => schedule.find((entry) => entry.cue === cue)?.at ?? -1;
    expect(at('text')).toBeLessThan(at('squash'));
    expect(at('squash')).toBeLessThan(at('stretch'));
    expect(at('stretch')).toBeLessThan(at('multiplier'));
    expect(at('zoomIn')).toBeLessThan(at('zoomOut'));
  });

  it('el hit-stop está en la ventana de 66 a 100 ms y la sacudida dura 0.15 s', () => {
    expect(JUICE.sapo.hitStop).toBeGreaterThanOrEqual(0.066);
    expect(JUICE.sapo.hitStop).toBeLessThanOrEqual(0.1);
    expect(JUICE.sapo.shakeDuration).toBe(0.15);
    expect(JUICE.sapo.rainCount).toBeGreaterThanOrEqual(24);
    expect(JUICE.sapo.rainCount).toBeLessThanOrEqual(40);
  });
});

describe('Matemática del juice', () => {
  it('la sacudida decae y termina en cero', () => {
    const start = shakeOffset(0.001, 0.15, 0.01);
    const late = shakeOffset(0.14, 0.15, 0.01);
    expect(Math.hypot(start.x, start.y)).toBeGreaterThan(Math.hypot(late.x, late.y));
    expect(shakeOffset(0.15, 0.15, 0.01)).toEqual({ x: 0, y: 0 });
    expect(shakeOffset(0.05, 0.15, 0.01, 3)).toEqual(shakeOffset(0.05, 0.15, 0.01, 3));
  });

  it('el color depende del valor y el amarillo queda para los valiosos', () => {
    expect(colorForValue(50)).toBe('#F4EEE3');
    expect(colorForValue(100)).toBe('#19D3C5');
    expect(colorForValue(200)).toBe('#FF8A1F');
    expect(colorForValue(300)).toBe('#FFE14D');
    expect(colorForValue(400)).toBe('#FF2E88');
  });

  it('el clink sube de tono con el valor', () => {
    expect(clinkPitch(50)).toBeLessThan(clinkPitch(300));
    expect(clinkPitch(300)).toBeCloseTo(880 * 2 ** (6 / 12));
    expect(clinkPitch(5000)).toBe(clinkPitch(500));
  });

  it('la cuenta del puntaje dura entre 0.4 y 0.8 s', () => {
    expect(countDuration(0)).toBe(0.4);
    expect(countDuration(500)).toBeCloseTo(0.6);
    expect(countDuration(4000)).toBe(0.8);
  });
});
