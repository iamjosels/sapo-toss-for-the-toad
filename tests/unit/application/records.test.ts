import { describe, expect, it } from 'vitest';
import { EMPTY_RECORDS, createGameUseCases } from '../../../src/application';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../../../src/application/settings';
import { RUN_CONFIG } from '../../../src/config';
import { RecordingPublisher } from '../../../src/infrastructure/events/RecordingPublisher';
import { SeededRandomFactory } from '../../../src/infrastructure/random/SeededRandomFactory';
import { InMemoryRecordsStore } from '../../../src/infrastructure/storage/InMemoryRecordsStore';
import { InMemoryRunRepository } from '../../../src/infrastructure/storage/InMemoryRunRepository';
import { LocalRecordsStore, sanitizeRecords } from '../../../src/infrastructure/storage/LocalRecordsStore';
import { CELLS, captured, lost, throwVia } from '../../support/fixtures';

const harness = (records = new InMemoryRecordsStore()) => ({
  records,
  game: createGameUseCases({
    config: RUN_CONFIG,
    runs: new InMemoryRunRepository(),
    events: new RecordingPublisher(),
    random: new SeededRandomFactory(),
    records,
  }),
});

const loseRun = (game: ReturnType<typeof harness>['game']) => {
  game.startRun.execute({ seed: 3 });
  throwVia(game, captured(CELLS.hole120));
  let phase = 'playing';
  while (phase === 'playing') phase = throwVia(game, lost()).run.phase;
};

describe('RegisterRunResult', () => {
  it('guarda el mejor puntaje, la mesa más lejana y cuenta las partidas', () => {
    const { game, records } = harness();
    loseRun(game);
    const first = game.registerRunResult.execute();
    expect(first).toMatchObject({ newBestScore: true, newBestTable: true });
    expect(records.load()).toEqual({
      ...EMPTY_RECORDS,
      bestScore: 120,
      bestTable: 1,
      bestThrow: 120,
      runsPlayed: 1,
    });
    loseRun(game);
    const second = game.registerRunResult.execute();
    expect(second).toMatchObject({ newBestScore: false, previous: { bestScore: 120 } });
    expect(records.load().runsPlayed).toBe(2);
  });

  it('no registra una partida que no terminó ni una que no existe', () => {
    const { game } = harness();
    expect(() => game.registerRunResult.execute()).toThrow(expect.objectContaining({ code: 'NO_ACTIVE_RUN' }) as Error);
    game.startRun.execute({ seed: 1 });
    expect(() => game.registerRunResult.execute()).toThrow(
      expect.objectContaining({ code: 'RUN_NOT_FINISHED' }) as Error,
    );
  });
});

describe('LocalRecordsStore', () => {
  it('sanea lo que venga del almacenamiento', () => {
    expect(sanitizeRecords({ bestScore: 300.7, bestTable: -1, runsPlayed: 'x' })).toEqual({
      bestScore: 300,
      bestTable: 0,
      bestThrow: 0,
      runsPlayed: 0,
      runsWon: 0,
      bossesBeaten: [],
      saposTotal: 0,
      bravaWon: 0,
    });
    // Progreso: solo jefes conocidos, sin repetir y en el orden de la noche.
    expect(
      sanitizeRecords({ bossesBeaten: ['donCerrojo', 'nadie', 'cobradora', 'cobradora'], saposTotal: 12.9 }),
    ).toMatchObject({ bossesBeaten: ['cobradora', 'donCerrojo'], saposTotal: 12 });
    expect(sanitizeRecords(null).bestScore).toBe(0);
  });

  it('guarda y lee; si el almacenamiento falla, sigue en memoria sin lanzar', () => {
    const data = new Map<string, string>();
    const store = new LocalRecordsStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) });
    expect(store.save({ ...EMPTY_RECORDS, bestScore: 900, bestTable: 4, bestThrow: 500, runsPlayed: 3 })).toBe(true);
    expect(store.load().bestScore).toBe(900);
    const broken = new LocalRecordsStore({
      getItem: () => {
        throw new Error('privado');
      },
      setItem: () => {
        throw new Error('lleno');
      },
    });
    expect(broken.save({ ...EMPTY_RECORDS, bestScore: 10, bestTable: 1, bestThrow: 10, runsPlayed: 1 })).toBe(false);
    expect(broken.load().bestScore).toBe(10);
  });
});

describe('Preferencias del tutorial', () => {
  it('los indicadores del tutorial se sanean y empiezan sin ver', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ tutorialDone: false, shopTutorialDone: false });
    expect(sanitizeSettings({ tutorialDone: true, shopTutorialDone: 'sí' })).toMatchObject({
      tutorialDone: true,
      shopTutorialDone: false,
    });
  });
});
