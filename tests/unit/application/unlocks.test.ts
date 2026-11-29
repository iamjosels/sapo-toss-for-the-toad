import { describe, expect, it } from 'vitest';
import { EMPTY_RECORDS, createGameUseCases, type PlayerRecords } from '../../../src/application';
import { RUN_CONFIG } from '../../../src/config';
import { BRAVA_TARGET_FACTOR, UNLOCKS, UNLOCK_CONTENT } from '../../../src/config/unlocks';
import { UNLOCK_IDS } from '../../../src/domain/types';
import { DEFAULT_SETTINGS, sanitizeSettings, wornCosmetics } from '../../../src/application/settings';
import {
  EMPTY_PROGRESS,
  cosmeticAvailable,
  isUnlocked,
  newlyUnlocked,
  progressAfterRun,
  unlockedCharms,
  unlockedCosmetics,
  validateUnlocks,
} from '../../../src/domain/unlocks';
import { RecordingPublisher } from '../../../src/infrastructure/events/RecordingPublisher';
import { SeededRandomFactory } from '../../../src/infrastructure/random/SeededRandomFactory';
import { InMemoryRecordsStore } from '../../../src/infrastructure/storage/InMemoryRecordsStore';
import { InMemoryRunRepository } from '../../../src/infrastructure/storage/InMemoryRunRepository';
import { CELLS, captured, configWith, lost, throwVia } from '../../support/fixtures';

/** La noche de prueba: tres mesas cortas, la tercera con La Cobradora. */
const NIGHT = configWith({ tables: [{}, {}, { bossId: 'cobradora' }] });

const harness = (records: PlayerRecords = EMPTY_RECORDS, config = NIGHT) => {
  const store = new InMemoryRecordsStore();
  store.save(records);
  const game = createGameUseCases({
    config,
    runs: new InMemoryRunRepository(),
    events: new RecordingPublisher(),
    random: new SeededRandomFactory(),
    records: store,
    unlocks: UNLOCKS,
    bravaTargetFactor: BRAVA_TARGET_FACTOR,
  });
  return { game, store };
};

/** Gana mesas con aciertos de 300 hasta `tables` mesas ganadas, pasando por La Cantina. */
const clearTables = (game: ReturnType<typeof harness>['game'], tables: number): void => {
  for (let n = 0; n < tables; n++) {
    let run = game.getRun.execute();
    while (run?.phase === 'playing') run = throwVia(game, captured(CELLS.hole300)).run;
    const done = game.completeTable.execute();
    if (done.phase === 'shopping') game.continueToNextTable.execute();
  }
};

const loseCurrentTable = (game: ReturnType<typeof harness>['game']): void => {
  let phase = 'playing';
  while (phase === 'playing') phase = throwVia(game, lost()).run.phase;
};

describe('Progreso y desbloqueables', () => {
  it('cada desbloqueable tiene texto, condición y razón de diseño', () => {
    expect(UNLOCKS.map((u) => u.id).sort()).toEqual([...UNLOCK_IDS].sort());
    for (const id of UNLOCK_IDS) {
      expect(UNLOCK_CONTENT[id].why.length).toBeGreaterThan(20);
      expect(UNLOCK_CONTENT[id].how.length).toBeGreaterThan(5);
    }
  });

  it('vencer a un jefe cuenta aunque después se pierda la noche', () => {
    const { game } = harness();
    game.startRun.execute({ seed: 2 });
    clearTables(game, 3);
    const won = game.getRun.execute();
    expect(won?.phase).toBe('won');
    const progress = progressAfterRun(EMPTY_PROGRESS, won!);
    expect(progress).toEqual({
      bossesBeaten: ['cobradora'],
      nightsWon: 1,
      saposTotal: 0,
      nightsPlayed: 1,
      bravaWon: 0,
    });
    // Ganar la noche también deja la mesa chicha en Tu mesa.
    expect(newlyUnlocked(UNLOCKS, EMPTY_PROGRESS, progress)).toEqual(['cobradoraPurse', 'nocheBrava', 'chichaTable']);
  });

  it('RegisterRunResult guarda el progreso y avisa qué se desbloqueó, una sola vez', () => {
    const { game, store } = harness();
    game.startRun.execute({ seed: 2 });
    clearTables(game, 3);
    const first = game.registerRunResult.execute();
    expect(first.unlocked).toEqual(['cobradoraPurse', 'nocheBrava', 'chichaTable']);
    expect(store.load()).toMatchObject({ bossesBeaten: ['cobradora'], runsWon: 1, runsPlayed: 1, bravaWon: 0 });
    // La segunda vez ya estaba desbloqueado: no se vuelve a anunciar.
    game.startRun.execute({ seed: 3 });
    clearTables(game, 3);
    expect(game.registerRunResult.execute().unlocked).toEqual([]);
  });

  it('perder antes del jefe no desbloquea nada pero suma los "¡SAPO!"', () => {
    const { game, store } = harness(EMPTY_RECORDS, configWith({ tables: [{ target: 2000 }, { target: 3000 }] }));
    game.startRun.execute({ seed: 4 });
    throwVia(game, captured(CELLS.toad));
    loseCurrentTable(game);
    expect(game.registerRunResult.execute().unlocked).toEqual([]);
    expect(store.load().saposTotal).toBe(1);
  });

  it('el sapo de oro llega con 25 "¡SAPO!" sumando partidas', () => {
    const golden = UNLOCKS.find((u) => u.id === 'goldenToad')!;
    expect(isUnlocked(golden, { ...EMPTY_PROGRESS, saposTotal: 24 })).toBe(false);
    expect(isUnlocked(golden, { ...EMPTY_PROGRESS, saposTotal: 25 })).toBe(true);
  });

  it('StartRun suma a La Cantina las cábalas desbloqueadas y nada más', () => {
    const all = { ...EMPTY_PROGRESS, bossesBeaten: ['cobradora', 'tiaRebaja', 'donCerrojo'] as const };
    expect(unlockedCharms(UNLOCKS, { ...all, bossesBeaten: [...all.bossesBeaten] })).toEqual([
      'cobradoraPurse',
      'tiaScissors',
      'cerrojoKey',
    ]);
    const charmsOnly = configWith({
      rules: { guaranteedOfferKinds: Array(9).fill('charm'), offersPerVisit: 9 },
      tables: [{}, {}, {}],
    });
    const seen = (records: PlayerRecords) => {
      const { game } = harness(records, charmsOnly);
      game.startRun.execute({ seed: 9 });
      throwVia(game, captured(CELLS.hole300));
      game.completeTable.execute();
      return (game.getRun.execute()?.offers ?? []).flatMap((o) => (o.item.kind === 'charm' ? [o.item.charmId] : []));
    };
    expect(seen(EMPTY_RECORDS)).not.toContain('cobradoraPurse');
    expect(seen({ ...EMPTY_RECORDS, bossesBeaten: ['cobradora'] })).toContain('cobradoraPurse');
    expect(seen({ ...EMPTY_RECORDS, bossesBeaten: ['cobradora'] })).not.toContain('tiaScissors');
  });

  it('la Noche brava está cerrada hasta ganar una noche; abierta, sube los objetivos', () => {
    const locked = harness();
    expect(() => locked.game.startRun.execute({ seed: 1, stakes: 'brava' })).toThrow(
      expect.objectContaining({ code: 'STAKES_LOCKED' }) as Error,
    );
    const open = harness({ ...EMPTY_RECORDS, runsWon: 1 }, RUN_CONFIG);
    const run = open.game.startRun.execute({ seed: 1, stakes: 'brava' });
    expect(run.stakes).toBe('brava');
    expect(run.table.target).toBeGreaterThan(RUN_CONFIG.tables[0]!.target);
    expect(open.game.startRun.execute({ seed: 1 }).table.target).toBe(RUN_CONFIG.tables[0]!.target);
  });

  it('GetUnlocks informa el estado y el avance de cada desbloqueable', () => {
    const { game } = harness({ ...EMPTY_RECORDS, bossesBeaten: ['tiaRebaja'], saposTotal: 7 });
    const view = game.getUnlocks.execute();
    expect(view.brava).toBe(false);
    expect(view.cosmetics).toEqual([]);
    expect(view.statuses.find((s) => s.id === 'tiaScissors')).toMatchObject({ unlocked: true, current: 1, goal: 1 });
    expect(view.statuses.find((s) => s.id === 'goldenToad')).toMatchObject({ unlocked: false, current: 7, goal: 25 });
  });
});

describe('Tu mesa: objetos que personalizan la mesa', () => {
  const definition = (id: string) => UNLOCKS.find((u) => u.id === id)!;

  it('tres caminos: la constancia (noches jugadas), la maestría ("¡SAPO!") y la hazaña (ganar)', () => {
    expect(isUnlocked(definition('patinaToad'), { ...EMPTY_PROGRESS, nightsPlayed: 2 })).toBe(false);
    expect(isUnlocked(definition('patinaToad'), { ...EMPTY_PROGRESS, nightsPlayed: 3 })).toBe(true);
    expect(isUnlocked(definition('neonAim'), { ...EMPTY_PROGRESS, nightsPlayed: 5 })).toBe(true);
    expect(isUnlocked(definition('walnutTable'), { ...EMPTY_PROGRESS, saposTotal: 10 })).toBe(true);
    expect(isUnlocked(definition('chichaTable'), { ...EMPTY_PROGRESS, nightsWon: 1 })).toBe(true);
    expect(isUnlocked(definition('goldAim'), { ...EMPTY_PROGRESS, nightsWon: 3 })).toBe(false);
    expect(isUnlocked(definition('goldAim'), { ...EMPTY_PROGRESS, bravaWon: 1 })).toBe(true);
  });

  it('cada noche cuenta como jugada, gane o pierda; la Noche brava ganada se cuenta aparte', () => {
    const { game, store } = harness(EMPTY_RECORDS, configWith({ tables: [{ target: 2000 }, { target: 3000 }] }));
    game.startRun.execute({ seed: 4 });
    loseCurrentTable(game);
    game.registerRunResult.execute();
    expect(store.load()).toMatchObject({ runsPlayed: 1, bravaWon: 0 });
    const run = { ...game.getRun.execute()!, phase: 'won' as const, stakes: 'brava' as const };
    const after = progressAfterRun({ ...EMPTY_PROGRESS, nightsPlayed: 1 }, run);
    expect(after).toMatchObject({ nightsPlayed: 2, nightsWon: 1, bravaWon: 1 });
    const normal = progressAfterRun(EMPTY_PROGRESS, { ...run, stakes: 'normal' });
    expect(normal.bravaWon).toBe(0);
  });

  it('los objetos de base siempre se pueden usar; los demás, solo desbloqueados', () => {
    expect(cosmeticAvailable({ slot: 'toad', item: 'bronze' }, UNLOCKS, EMPTY_PROGRESS)).toBe(true);
    expect(cosmeticAvailable({ slot: 'table', item: 'walnut' }, UNLOCKS, EMPTY_PROGRESS)).toBe(false);
    const veteran = { ...EMPTY_PROGRESS, nightsPlayed: 5, saposTotal: 12 };
    expect(unlockedCosmetics(UNLOCKS, veteran)).toEqual([
      { slot: 'toad', item: 'patina' },
      { slot: 'aim', item: 'neon' },
      { slot: 'table', item: 'walnut' },
    ]);
  });

  it('una preferencia guardada nunca muestra algo que no se ganó', () => {
    const wants = {
      ...DEFAULT_SETTINGS,
      toadSkin: 'gold' as const,
      tableFinish: 'walnut' as const,
      aimTheme: 'neon' as const,
    };
    expect(wornCosmetics(wants, [])).toEqual({ toad: 'bronze', table: 'classic', aim: 'cream' });
    expect(wornCosmetics(wants, [{ slot: 'table', item: 'walnut' }])).toEqual({
      toad: 'bronze',
      table: 'walnut',
      aim: 'cream',
    });
  });

  it('las preferencias raras vuelven a la base; las viejas del sapo de oro se conservan', () => {
    expect(sanitizeSettings({ toadSkin: 'plata', tableFinish: 42, aimTheme: null })).toMatchObject({
      toadSkin: 'bronze',
      tableFinish: 'classic',
      aimTheme: 'cream',
    });
    expect(sanitizeSettings({ toadSkin: 'gold' }).toadSkin).toBe('gold');
  });

  it('no se puede "desbloquear" algo que ya se tiene desde el principio', () => {
    expect(() =>
      validateUnlocks([
        {
          id: 'patinaToad',
          condition: { kind: 'nightsPlayed', count: 1 },
          reward: { kind: 'cosmetic', cosmetic: { slot: 'toad', item: 'bronze' } },
        },
      ]),
    ).toThrow();
  });
});
