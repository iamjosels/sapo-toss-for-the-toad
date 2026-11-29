import { createGameUseCases, type GameUseCases } from '../../src/application';
import { RUN_CONFIG } from '../../src/config';
import type { RunConfig, TableDefinition } from '../../src/domain/config';
import { Run } from '../../src/domain/Run';
import type { RandomSource } from '../../src/domain/random';
import type { CoinOutcome, LossReason, ThrowReport } from '../../src/domain/types';
import { RecordingPublisher } from '../../src/infrastructure/events/RecordingPublisher';
import { SeededRandomFactory } from '../../src/infrastructure/random/SeededRandomFactory';
import { InMemoryRecordsStore } from '../../src/infrastructure/storage/InMemoryRecordsStore';
import { InMemoryRunRepository } from '../../src/infrastructure/storage/InMemoryRunRepository';

/** Celdas del tablero base, con nombre para que las pruebas se lean solas. */
export const CELLS = {
  hole300: { row: 0, col: 1 },
  hole250: { row: 0, col: 3 },
  hole200: { row: 1, col: 0 },
  toad: { row: 1, col: 2 },
  hole150: { row: 1, col: 4 },
  hole120: { row: 2, col: 0 },
  bridge: { row: 2, col: 2 },
  hole100: { row: 2, col: 4 },
  butterfly: { row: 3, col: 2 },
  hole80: { row: 4, col: 1 },
  hole50: { row: 4, col: 3 },
  free: { row: 3, col: 1 },
  freeFar: { row: 0, col: 2 },
} as const;

export const captured = (cell: { row: number; col: number }, part: 'whole' | 'half' = 'whole'): CoinOutcome => ({
  kind: 'captured',
  cell,
  part,
});

export const lost = (reason: LossReason = 'offTable', part: 'whole' | 'half' = 'whole'): CoinOutcome => ({
  kind: 'lost',
  reason,
  part,
});

/**
 * Mesas para pruebas: barrio 1, objetivos crecientes (300, 600, 900…), 20 lanzamientos para que el límite no
 * moleste salvo que la prueba lo pida, y pago de 3. Las mesas con jefe son de tipo `boss`.
 */
export const tablesOf = (...tables: Partial<TableDefinition>[]): TableDefinition[] =>
  tables.map((table, index) => {
    const bossId = table.bossId ?? null;
    return {
      barrio: 1,
      kind: bossId ? 'boss' : 'small',
      target: 300 * (index + 1),
      throws: 20,
      reward: 3,
      ...table,
      bossId,
    };
  });

/** Configuración del juego con cambios puntuales para una prueba. */
export const configWith = (overrides: {
  rules?: Partial<RunConfig['rules']>;
  tables?: readonly Partial<TableDefinition>[];
}): RunConfig => ({
  ...RUN_CONFIG,
  rules: { ...RUN_CONFIG.rules, ...overrides.rules },
  tables: overrides.tables ? tablesOf(...overrides.tables) : RUN_CONFIG.tables,
});

/** Una visita con todas las cábalas a la vista y cobre de sobra, para comprar las que una prueba necesita. */
export const allCharmsShop = configWith({
  rules: {
    startingBag: { copper: 60 },
    guaranteedOfferKinds: ['charm', 'charm', 'charm', 'charm', 'charm', 'charm'],
    offersPerVisit: 6,
  },
  tables: [{}, {}, {}],
});

/** Fuente aleatoria que repite una secuencia fija. */
export const fixedRandom = (...values: number[]): RandomSource => {
  let index = 0;
  return { next: () => values[index++ % values.length] as number };
};

/** Lanza la ficha seleccionada y resuelve con los resultados dados. */
export const throwCoin = (run: Run, outcomes: CoinOutcome | CoinOutcome[], toadTouched = false) => {
  const ticket = run.beginThrow();
  const report: ThrowReport = {
    throwId: ticket.id,
    outcomes: Array.isArray(outcomes) ? outcomes : [outcomes],
    toadTouched,
  };
  return { ticket, result: run.resolveThrow(report) };
};

/** Lleva una partida hasta La Cantina ganando la primera mesa con un solo acierto de 300. */
export const runInShop = (config: RunConfig = RUN_CONFIG, seed = 7): Run => {
  const run = Run.start(config, seed);
  throwCoin(run, captured(CELLS.hole300));
  run.completeTable(fixedRandom(0.1, 0.5, 0.9, 0.3, 0.7));
  return run;
};

export interface GameHarness {
  readonly game: GameUseCases;
  readonly events: RecordingPublisher;
  readonly runs: InMemoryRunRepository;
}

/** Casos de uso reales con adaptadores en memoria, como los arma la raíz de composición. */
export const createHarness = (config: RunConfig = RUN_CONFIG): GameHarness => {
  const events = new RecordingPublisher();
  const runs = new InMemoryRunRepository();
  const game = createGameUseCases({
    config,
    runs,
    events,
    random: new SeededRandomFactory(),
    records: new InMemoryRecordsStore(),
  });
  return { game, events, runs };
};

/** Lanza a través de los casos de uso, como lo hará el juego con la física. */
export const throwVia = (game: GameUseCases, outcomes: CoinOutcome | CoinOutcome[], toadTouched = false) => {
  const { ticket } = game.beginThrow.execute();
  return game.resolveThrow.execute({
    throwId: ticket.id,
    outcomes: Array.isArray(outcomes) ? outcomes : [outcomes],
    toadTouched,
  });
};
