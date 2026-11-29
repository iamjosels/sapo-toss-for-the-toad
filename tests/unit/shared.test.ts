import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/shared/EventBus';
import { Easing } from '../../src/shared/easing';
import { clamp, remap } from '../../src/shared/math';
import { mulberry32, seedFromString } from '../../src/shared/rng';
import { SeededRandom } from '../../src/infrastructure/random/SeededRandom';

interface TestEvents {
  ping: { n: number };
  pong: string;
}

describe('EventBus', () => {
  it('entrega el payload a los suscriptores del evento', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();
    bus.on('ping', handler);
    bus.emit('ping', { n: 3 });
    expect(handler).toHaveBeenCalledWith({ n: 3 });
  });

  it('permite darse de baja', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();
    const off = bus.on('pong', handler);
    off();
    bus.emit('pong', 'x');
    expect(handler).not.toHaveBeenCalled();
    expect(bus.listenerCount('pong')).toBe(0);
  });

  it('once se ejecuta una sola vez', () => {
    const bus = new EventBus<TestEvents>();
    const handler = vi.fn();
    bus.once('ping', handler);
    bus.emit('ping', { n: 1 });
    bus.emit('ping', { n: 2 });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('un handler que falla no bloquea a los demás', () => {
    const onError = vi.fn();
    const bus = new EventBus<TestEvents>(onError);
    const ok = vi.fn();
    bus.on('ping', () => {
      throw new Error('boom');
    });
    bus.on('ping', ok);
    bus.emit('ping', { n: 1 });
    expect(ok).toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
  });
});

describe('RNG con semilla', () => {
  it('la misma semilla produce la misma secuencia', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('SeededRandom.int respeta los límites', () => {
    const rng = new SeededRandom(7);
    for (let i = 0; i < 500; i++) {
      const v = rng.int(2, 5);
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThanOrEqual(5);
    }
  });

  it('shuffle conserva los elementos', () => {
    const rng = new SeededRandom(1);
    expect(rng.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('seedFromString es estable', () => {
    expect(seedFromString('SAPO')).toBe(seedFromString('SAPO'));
    expect(seedFromString('SAPO')).not.toBe(seedFromString('RANA'));
  });
});

describe('math y easing', () => {
  it('clamp y remap', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(remap(5, 0, 10, 100, 200)).toBe(150);
  });

  it('todas las curvas empiezan en 0 y terminan en 1', () => {
    for (const [name, fn] of Object.entries(Easing)) {
      expect(fn(0), name).toBeCloseTo(0, 5);
      expect(fn(1), name).toBeCloseTo(1, 5);
    }
  });
});
