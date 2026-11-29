import { describe, expect, it } from 'vitest';
import { TUTORIAL, TutorialRunner } from '../../../src/presentation/tutorial/TutorialScript';

/** Pasos que se ven en el contador de la mesa: sin la espera del vuelo y con una sola de las dos ramas. */
const TABLE_COUNTED = TUTORIAL.table.filter((s) => !s.quiet && s.when !== 'missed').length;

const ids = (runner: TutorialRunner): string | null => runner.step?.step.id ?? null;

describe('TutorialRunner', () => {
  it('recorre la mesa esperando la acción real de cada paso', () => {
    const runner = new TutorialRunner();
    runner.start('table');
    expect(ids(runner)).toBe('goal');
    runner.notify({ type: 'aim' });
    expect(ids(runner)).toBe('goal');
    runner.notify({ type: 'next' });
    runner.notify({ type: 'next' });
    expect(ids(runner)).toBe('aim');
    runner.notify({ type: 'next' });
    expect(ids(runner)).toBe('aim');
    runner.notify({ type: 'aim' });
    expect(ids(runner)).toBe('charge');
    runner.notify({ type: 'throw' });
    expect(ids(runner)).toBe('flight');
  });

  it('elige la rama según si la moneda entró o se perdió', () => {
    const missed = new TutorialRunner();
    missed.start('table');
    for (const type of ['next', 'next', 'aim', 'throw'] as const) missed.notify({ type });
    missed.notify({ type: 'resolved', captured: false, sapo: false });
    expect(ids(missed)).toBe('missed');

    const captured = new TutorialRunner();
    captured.start('table');
    for (const type of ['next', 'next', 'aim', 'throw'] as const) captured.notify({ type });
    captured.notify({ type: 'resolved', captured: true, sapo: false });
    expect(ids(captured)).toBe('captured');
    captured.notify({ type: 'next' });
    expect(ids(captured)).toBe('toad');
  });

  it('el contador no cambia de total a mitad de camino y no cuenta la espera del vuelo', () => {
    for (const captured of [true, false]) {
      const runner = new TutorialRunner();
      runner.start('table');
      expect(runner.step).toMatchObject({ position: 1, total: TABLE_COUNTED });
      for (const type of ['next', 'next', 'aim'] as const) runner.notify({ type });
      expect(runner.step).toMatchObject({ position: 4, total: TABLE_COUNTED });
      runner.notify({ type: 'throw' });
      expect(runner.step?.step.quiet).toBe(true);
      runner.notify({ type: 'resolved', captured, sapo: false });
      expect(runner.step).toMatchObject({ position: 5, total: TABLE_COUNTED });
      runner.notify({ type: 'next' });
      expect(runner.step).toMatchObject({ position: 6, total: TABLE_COUNTED });
    }
  });

  it('"Apunta" también se cierra si el jugador ya empezó a cargar', () => {
    const runner = new TutorialRunner();
    runner.start('table');
    runner.notify({ type: 'next' });
    runner.notify({ type: 'next' });
    expect(ids(runner)).toBe('aim');
    runner.notify({ type: 'charge' });
    expect(ids(runner)).toBe('charge');
    runner.notify({ type: 'throw' });
    expect(ids(runner)).toBe('flight');
  });

  it('mientras se lee un paso con "Siguiente" la mesa no lanza; al apuntar, cargar o mirar el sapo, sí', () => {
    const runner = new TutorialRunner();
    runner.start('table');
    const blocks: Record<string, boolean> = {};
    const walk: { type: 'next' | 'aim' | 'throw' | 'resolved'; captured?: boolean }[] = [
      { type: 'next' },
      { type: 'next' },
      { type: 'aim' },
      { type: 'throw' },
      { type: 'resolved', captured: true },
      { type: 'next' },
      { type: 'resolved', captured: false },
      { type: 'next' },
    ];
    for (const event of walk) {
      blocks[ids(runner) as string] = runner.blocksThrow;
      runner.notify(
        event.type === 'resolved'
          ? { type: 'resolved', captured: !!event.captured, sapo: false }
          : { type: event.type },
      );
    }
    blocks[ids(runner) as string] = runner.blocksThrow;
    expect(blocks).toEqual({
      goal: true,
      throws: true,
      aim: false,
      charge: false,
      flight: false,
      captured: true,
      toad: false,
      multiplier: true,
      done: true,
    });
    runner.stop();
    expect(runner.blocksThrow).toBe(false);
  });

  it('termina el capítulo con el último paso y avisa que terminó', () => {
    const runner = new TutorialRunner();
    runner.start('shop');
    const finished = TUTORIAL.shop.map(() => runner.notify({ type: 'next' }));
    expect(finished.at(-1)).toBe(true);
    expect(finished.slice(0, -1).every((value) => !value)).toBe(true);
    expect(runner.active).toBe(false);
    expect(runner.step).toBeNull();
  });

  it('stop corta el tutorial en cualquier paso', () => {
    const runner = new TutorialRunner();
    runner.start('receipt');
    runner.stop();
    expect(runner.active).toBe(false);
    expect(runner.notify({ type: 'next' })).toBe(false);
  });
});
