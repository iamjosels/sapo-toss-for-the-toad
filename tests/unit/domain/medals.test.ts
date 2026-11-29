import { describe, expect, it } from 'vitest';
import { MEDAL_RULES, RANKS } from '../../../src/config/medals';
import { awardMedals, rankFor } from '../../../src/domain/medals';
import type { RunSnapshot, TableRecord } from '../../../src/domain/snapshots';
import { Run } from '../../../src/domain/Run';
import { RUN_CONFIG } from '../../../src/config';

const record = (overrides: Partial<TableRecord>): TableRecord => ({
  number: 1,
  barrio: 1,
  kind: 'small',
  bossId: null,
  target: 300,
  score: 300,
  cleared: true,
  lossReason: null,
  throws: 4,
  throwsAllowed: 8,
  captures: 4,
  sapos: 0,
  coinsLost: 0,
  bestThrow: 100,
  bestMultiplier: 1,
  tipEarned: 0,
  bagAtEnd: 10,
  ...overrides,
});

const runWith = (overrides: Partial<RunSnapshot>): RunSnapshot => ({
  ...Run.start(RUN_CONFIG, 1).snapshot(),
  ...overrides,
});

describe('awardMedals', () => {
  it('una noche sin nada notable no da medallas', () => {
    expect(awardMedals(runWith({}), MEDAL_RULES)).toEqual([]);
  });

  it('Remontada: ganar una mesa con el último tiro', () => {
    const run = runWith({ history: [record({ throws: 8, throwsAllowed: 8, coinsLost: 3 })] });
    expect(awardMedals(run, MEDAL_RULES)).toContain('comeback');
  });

  it('Mesa limpia necesita un mínimo de tiros sin perder monedas', () => {
    expect(awardMedals(runWith({ history: [record({ throws: 2 })] }), MEDAL_RULES)).not.toContain('cleanTable');
    expect(awardMedals(runWith({ history: [record({ throws: 3 })] }), MEDAL_RULES)).toContain('cleanTable');
  });

  it('Cerrojo roto solo si se venció a Don Cerrojo', () => {
    const run = runWith({ history: [record({ bossId: 'donCerrojo', kind: 'boss' })] });
    expect(awardMedals(run, MEDAL_RULES)).toContain('cerrojoBroken');
  });

  it('Puntería fina pide 7 de cada 10 tiros con al menos 10 tiros', () => {
    const base = Run.start(RUN_CONFIG, 1).snapshot();
    const run = runWith({
      stats: { ...base.stats, throws: 10, captures: 7 },
      history: [record({ throws: 10, captures: 7, coinsLost: 3 })],
    });
    expect(awardMedals(run, MEDAL_RULES)).toContain('sharpshooter');
  });
});

describe('rankFor', () => {
  it('devuelve el último rango alcanzado', () => {
    expect(rankFor(0, RANKS).name).toBe('Aprendiz de cantina');
    expect(rankFor(9000, RANKS).name).toBe('Tirador de Barrios Altos');
    expect(rankFor(1_000_000, RANKS).name).toBe('Rey del Sapo');
  });
});
