import { describe, expect, it } from 'vitest';
import { PHYSICS } from '../../src/config/physics';
import type { ThrowReport } from '../../src/domain/types';
import { planLaunch } from '../../src/infrastructure/physics/LaunchModel';
import { SapoPhysics } from '../../src/infrastructure/physics/SapoPhysics';
import { CELLS, configWith, createHarness } from '../support/fixtures';
import { aimFor, surfacePoint } from '../support/physics';

/**
 * Dominio + física, como los unirá el juego: el caso de uso entrega un ticket, la física lanza y simula,
 * y su informe vuelve al dominio. Así se prueba que los dos lados hablan el mismo idioma.
 */
const setup = (bossFirst = false) => {
  const harness = createHarness(bossFirst ? configWith({ tables: [{ bossId: 'donCerrojo' }] }) : undefined);
  const snapshot = harness.game.startRun.execute({ seed: 4 });
  const physics = new SapoPhysics(PHYSICS);
  physics.setBoard(snapshot.board);
  const throwAtPoint = (aim: { x: number; y: number; z: number }) => {
    const { ticket } = harness.game.beginThrow.execute();
    physics.setMouthClosed(ticket.mouthClosed);
    let report: ThrowReport | null = null;
    const off = physics.events.on('throwResolved', (event) => {
      report = event.report;
    });
    physics.launch(ticket.id, ticket.coinType, planLaunch(aim, 0, PHYSICS));
    physics.runUntilIdle();
    off();
    if (!report) throw new Error('sin informe');
    return harness.game.resolveThrow.execute(report);
  };
  return { ...harness, snapshot, physics, throwAtPoint };
};

describe('Dominio + física', () => {
  it('un tiro limpio al agujero de 300 gana la mesa 1', () => {
    const { snapshot, throwAtPoint } = setup();
    const hole = snapshot.board.targets.find((t) => t.value === 300 && t.kind === 'hole');
    if (!hole) throw new Error('falta el agujero de 300');
    const { result, run } = throwAtPoint(aimFor(hole));
    expect(result).toMatchObject({ points: 300, captured: true });
    expect(run.phase).toBe('tableCleared');
  });

  it('un tiro a la boca es "¡SAPO!": 500 puntos y el multiplicador pasa a ×2', () => {
    const { snapshot, throwAtPoint } = setup();
    const toad = snapshot.board.targets.find((t) => t.kind === 'toad');
    if (!toad) throw new Error('falta el sapo');
    const { result, run } = throwAtPoint(aimFor(toad));
    expect(result).toMatchObject({ points: 500, sapo: true });
    expect(run.table.multiplier).toBe(2);
  });

  it('con Don Cerrojo, el tercer tiro a la boca rebota y no puntúa como sapo', () => {
    const { snapshot, throwAtPoint, events } = setup(true);
    const toad = snapshot.board.targets.find((t) => t.kind === 'toad');
    if (!toad) throw new Error('falta el sapo');
    throwAtPoint(surfacePoint(CELLS.free));
    throwAtPoint(surfacePoint(CELLS.free));
    const third = throwAtPoint(aimFor(toad));
    expect(third.result.sapo).toBe(false);
    expect(events.ofType('ToadSapo')).toEqual([]);
  });
});
