import { describe, expect, it } from 'vitest';
import { RUN_CONFIG } from '../../../src/config';
import { validateRunConfig, type RunConfig } from '../../../src/domain/config';
import { DomainError } from '../../../src/domain/errors';

const broken =
  (change: (config: RunConfig) => RunConfig): (() => RunConfig) =>
  () =>
    validateRunConfig(change(structuredClone(RUN_CONFIG) as RunConfig));

describe('validateRunConfig', () => {
  it('acepta la configuración del juego', () => {
    expect(validateRunConfig(RUN_CONFIG)).toBe(RUN_CONFIG);
  });

  it.each<[string, (config: RunConfig) => RunConfig]>([
    ['interés cada 0 monedas', (c) => ({ ...c, rules: { ...c.rules, interestEvery: 0 } })],
    ['precio de volver a sacar negativo', (c) => ({ ...c, rules: { ...c.rules, rerollBaseCost: -1 } })],
    ['objetivo que no crece', (c) => ({ ...c, tables: c.tables.map((t, i) => (i === 1 ? { ...t, target: 100 } : t)) })],
    ['mesa sin lanzamientos', (c) => ({ ...c, tables: c.tables.map((t, i) => (i === 0 ? { ...t, throws: 0 } : t)) })],
    ['pago negativo', (c) => ({ ...c, tables: c.tables.map((t, i) => (i === 0 ? { ...t, reward: -1 } : t)) })],
    ['barrios fuera de orden', (c) => ({ ...c, tables: c.tables.map((t, i) => (i === 1 ? { ...t, barrio: 3 } : t)) })],
    [
      'mesa de jefe sin jefe',
      (c) => ({ ...c, tables: c.tables.map((t) => (t.kind === 'boss' ? { ...t, bossId: null } : t)) }),
    ],
    ['tope de propina negativo', (c) => ({ ...c, rules: { ...c.rules, tipCapPerTable: -1 } })],
    ['factor del sapo menor a 1', (c) => ({ ...c, rules: { ...c.rules, toadMultiplierFactor: 0.5 } })],
    ['bolsa inicial vacía', (c) => ({ ...c, rules: { ...c.rules, startingBag: {} } })],
    ['bolsa con fracciones', (c) => ({ ...c, rules: { ...c.rules, startingBag: { copper: 2.5 } } })],
    [
      'más garantizadas que ofertas',
      (c) => ({ ...c, rules: { ...c.rules, offersPerVisit: 1, guaranteedOfferKinds: ['coin', 'piece'] } }),
    ],
    ['sin mesas', (c) => ({ ...c, tables: [] })],
    [
      'jefe desconocido',
      (c) => ({
        ...c,
        tables: [{ barrio: 1, kind: 'boss', target: 300, throws: 8, reward: 3, bossId: 'donNadie' as never }],
      }),
    ],
    [
      'objetivo fuera del tablero',
      (c) => ({
        ...c,
        board: { ...c.board, targets: [...c.board.targets, { cell: { row: 9, col: 0 }, kind: 'hole', value: 10 }] },
      }),
    ],
    [
      'dos objetivos en la misma celda',
      (c) => ({
        ...c,
        board: { ...c.board, targets: [...c.board.targets, { cell: { row: 0, col: 1 }, kind: 'hole', value: 10 }] },
      }),
    ],
    [
      'tablero sin sapo',
      (c) => ({ ...c, board: { ...c.board, targets: c.board.targets.filter((t) => t.kind !== 'toad') } }),
    ],
    [
      'sapo con valor distinto a las reglas',
      (c) => ({
        ...c,
        board: { ...c.board, targets: c.board.targets.map((t) => (t.kind === 'toad' ? { ...t, value: 300 } : t)) },
      }),
    ],
    ['jefe que nunca cierra', (c) => ({ ...c, bosses: { ...c.bosses, donCerrojo: { mouthClosedEvery: 0 } } })],
    ['jefe que cobra fracciones', (c) => ({ ...c, bosses: { ...c.bosses, cobradora: { chargePerLostThrow: 0.5 } } })],
    [
      'jefe que rebaja sin tipos',
      (c) => ({ ...c, bosses: { ...c.bosses, tiaRebaja: { valueFactor: { kinds: [], factor: 0.5 } } } }),
    ],
    [
      'aro dorado que no mejora',
      (c) => ({
        ...c,
        pieces: { ...c.pieces, goldRing: { ...c.pieces.goldRing, upgrade: { factor: 1, kinds: ['hole'] } } },
      }),
    ],
    ['paquete de fichas vacío', (c) => ({ ...c, coins: { ...c.coins, lead: { price: 3, packSize: 0 } } })],
    [
      'pieza con precio negativo',
      (c) => ({ ...c, pieces: { ...c.pieces, seesaw: { ...c.pieces.seesaw, price: -2 } } }),
    ],
    [
      'cábala con precio decimal',
      (c) => ({ ...c, charms: { ...c.charms, holyCard: { ...c.charms.holyCard, price: 1.5 } } }),
    ],
  ])('rechaza: %s', (_label, change) => {
    expect(broken(change)).toThrow(DomainError);
  });
});
