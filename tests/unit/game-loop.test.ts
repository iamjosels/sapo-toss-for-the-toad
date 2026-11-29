import { describe, expect, it } from 'vitest';
import { GameLoop, type FrameScheduler } from '../../src/game/GameLoop';
import { InvalidTransitionError, ScreenStateMachine } from '../../src/game/ScreenStateMachine';

const manualScheduler: FrameScheduler = { request: () => 0, cancel: () => undefined };

const makeLoop = () => {
  const calls = { fixed: 0, render: 0 };
  const loop = new GameLoop(
    { fixedUpdate: () => calls.fixed++, render: () => calls.render++ },
    { fixedDt: 0.01, maxSubSteps: 5, maxFrameDt: 0.1 },
    manualScheduler,
  );
  return { loop, calls };
};

describe('GameLoop', () => {
  it('ejecuta tantos pasos fijos como caben en el delta', () => {
    const { loop, calls } = makeLoop();
    loop.tick(0);
    loop.tick(35); // 35 ms = 3 pasos de 10 ms
    expect(calls.fixed).toBe(3);
    expect(calls.render).toBe(2);
  });

  it('limita los subpasos para no entrar en espiral', () => {
    const { loop, calls } = makeLoop();
    loop.tick(0);
    loop.tick(1000); // delta acotado a 0.1 s, máximo 5 pasos
    expect(calls.fixed).toBe(5);
  });

  it('la pausa detiene la simulación pero no el render', () => {
    const { loop, calls } = makeLoop();
    loop.setSimulationPaused(true);
    loop.tick(0);
    loop.tick(50);
    expect(calls.fixed).toBe(0);
    expect(calls.render).toBe(2);
  });

  it('el hit-stop congela la simulación el tiempo pedido', () => {
    const { loop, calls } = makeLoop();
    loop.tick(0);
    loop.hitStop(0.05);
    loop.tick(30);
    loop.tick(60); // 60 ms transcurridos, el hit-stop de 50 ms terminó en este tick
    expect(calls.fixed).toBe(0);
    loop.tick(95); // 35 ms de simulación tras el hit-stop
    expect(calls.fixed).toBe(3);
  });
});

describe('ScreenStateMachine', () => {
  it('permite el flujo normal de una partida', () => {
    const sm = new ScreenStateMachine();
    const seen: string[] = [];
    sm.onChange((to) => seen.push(to));
    sm.go('title');
    sm.go('table');
    sm.go('tableResult');
    sm.go('cantina');
    sm.go('bossIntro');
    sm.go('table');
    sm.go('tableResult');
    sm.go('victory');
    expect(seen.at(-1)).toBe('victory');
  });

  it('rechaza transiciones inválidas', () => {
    const sm = new ScreenStateMachine();
    expect(() => sm.go('cantina')).toThrow(InvalidTransitionError);
  });

  it('la pausa y las opciones vuelven a donde se abrieron', () => {
    const sm = new ScreenStateMachine();
    sm.go('title');
    sm.go('options');
    sm.go('title');
    sm.go('table');
    sm.go('pause');
    sm.go('options');
    sm.go('pause');
    sm.go('table');
    expect(sm.current).toBe('table');
    expect(sm.canGo('options')).toBe(false);
  });

  it('Desbloqueables es su propia pantalla: sale del título y desde una ficha lleva a Tu mesa o a la mesa', () => {
    const sm = new ScreenStateMachine();
    sm.go('title');
    sm.go('unlocks');
    sm.go('customize');
    sm.go('unlocks');
    sm.go('table');
    expect(sm.current).toBe('table');
    // El manual ya no lleva a los desbloqueables.
    sm.go('title');
    sm.go('howto');
    expect(sm.canGo('unlocks')).toBe(false);
  });
});
