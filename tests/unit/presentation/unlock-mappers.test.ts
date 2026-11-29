import { describe, expect, it } from 'vitest';
import type { UnlocksView } from '../../../src/application';
import { RUN_CONFIG } from '../../../src/config';
import { BRAVA_TARGET_FACTOR } from '../../../src/config/unlocks';
import { withStakes } from '../../../src/domain/config';
import { Run } from '../../../src/domain/Run';
import { CodexMapper } from '../../../src/presentation/mapper/CodexMapper';
import { BarrioCardMapper, HudMapper, RunSummaryMapper } from '../../../src/presentation/mapper/GameMapper';
import { UnlockMapper } from '../../../src/presentation/mapper/UnlockMapper';
import { DEFAULT_SETTINGS } from '../../../src/application/settings';

const view: UnlocksView = {
  progress: { bossesBeaten: ['cobradora'], nightsWon: 0, saposTotal: 7, nightsPlayed: 3, bravaWon: 0 },
  statuses: [
    { id: 'cobradoraPurse', unlocked: true, current: 1, goal: 1 },
    { id: 'tiaScissors', unlocked: false, current: 0, goal: 1 },
    { id: 'cerrojoKey', unlocked: false, current: 0, goal: 1 },
    { id: 'nocheBrava', unlocked: false, current: 0, goal: 1 },
    { id: 'patinaToad', unlocked: true, current: 3, goal: 3 },
    { id: 'neonAim', unlocked: false, current: 3, goal: 5 },
    { id: 'walnutTable', unlocked: false, current: 7, goal: 10 },
    { id: 'chichaTable', unlocked: false, current: 0, goal: 1 },
    { id: 'goldenToad', unlocked: false, current: 7, goal: 25 },
    { id: 'goldAim', unlocked: false, current: 0, goal: 1 },
  ],
  brava: false,
  cosmetics: [{ slot: 'toad', item: 'patina' }],
  bestScore: 4250,
  bestTable: 3,
};

describe('Desbloqueables en la interfaz', () => {
  it('cada desbloqueable trae lo de su tarjeta (dibujo, nombre, estado) y lo de su ficha (cómo, qué, por qué)', () => {
    const entries = UnlockMapper.toEntries(view, ['cobradoraPurse']);
    expect(entries).toHaveLength(10);
    expect(entries[0]).toMatchObject({
      title: 'Monedero de la Cobradora',
      category: 'Cábala de jefe',
      unlocked: true,
      fresh: false,
      progressLabel: 'Desbloqueado',
      progressShort: '',
      action: null,
    });
    expect(entries[0]?.art).toEqual({ kind: 'charm', charmId: 'cobradoraPurse' });
    // Cerrado con avance: la tarjeta lleva "7/25" y la ficha "7 de 25 "¡SAPO!"".
    expect(entries[8]).toMatchObject({
      category: 'Tu mesa · El sapo',
      unlocked: false,
      progressLabel: '7 de 25 "¡SAPO!"',
      progressShort: '7/25',
      action: null,
    });
    expect(entries[8]?.progress).toBeCloseTo(7 / 25);
    expect(entries[8]?.art).toEqual({ kind: 'cosmetic', cosmetic: { slot: 'toad', item: 'gold' } });
    expect(entries[3]).toMatchObject({ category: 'Modo de juego', progressShort: '' });
    // Lo que se gana de una vez también dice cuán cerca se llegó (la mejor noche llegó a la mesa 3).
    expect(entries[1]).toMatchObject({ progressLabel: 'Tu mejor noche llegó a la mesa 3 de 6' });
    expect(entries[1]?.progress).toBeCloseTo(0.5);
    expect(entries[3]).toMatchObject({ progressLabel: 'Tu mejor noche llegó a la mesa 3 de 9' });
    expect(entries[9]).toMatchObject({ progressLabel: 'Primero abre la Noche brava', progress: 0 });
    const atBoss = UnlockMapper.toEntries({ ...view, bestTable: 6 });
    expect(atBoss[1]?.progressLabel).toBe('Llegaste a la mesa 6: te falta ganarla');
    expect(UnlockMapper.toEntries({ ...view, bestTable: 0 })[2]?.progressLabel).toBe('Todavía no jugaste una noche');
    expect(entries[3]?.art).toEqual({ kind: 'unlock', key: 'nocheBrava' });
    // Ganado y sin abrir: "Nuevo", y la ficha ofrece probarlo.
    expect(entries[4]).toMatchObject({
      fresh: true,
      action: { kind: 'customize', label: 'Probar en Tu mesa', cosmetic: { slot: 'toad', item: 'patina' } },
    });
    for (const entry of entries) expect(entry.why.length).toBeGreaterThan(20);
    // El manual ya no lleva desbloqueables y La Cantina solo muestra las cábalas de siempre.
    expect(CodexMapper.toDTO()).not.toHaveProperty('unlocks');
    expect(CodexMapper.toDTO().charms).toHaveLength(RUN_CONFIG.shopCharms.length);
  });

  it('la vitrina: la noche en 2 × 2 y Tu mesa en 3 × 2, con una columna por lugar y lo difícil abajo', () => {
    const screen = UnlockMapper.toScreen(view, []);
    expect(screen).toMatchObject({ unlocked: 2, total: 10, fresh: 2 });
    const [night, table] = screen.groups;
    expect(night).toMatchObject({ id: 'night', columns: 2 });
    expect(night?.entries.map((entry) => entry.id)).toEqual([
      'cobradoraPurse',
      'tiaScissors',
      'cerrojoKey',
      'nocheBrava',
    ]);
    expect(table).toMatchObject({ id: 'table', columns: 3 });
    expect(table?.entries.map((entry) => entry.id)).toEqual([
      'patinaToad',
      'walnutTable',
      'neonAim',
      'goldenToad',
      'chichaTable',
      'goldAim',
    ]);
    // Cada grupo llena exactamente dos filas.
    for (const group of screen.groups) expect(group.entries.length).toBe(group.columns * 2);
    expect(UnlockMapper.toScreen(view, ['cobradoraPurse', 'patinaToad']).fresh).toBe(0);
    // La Noche brava ganada ofrece jugarla.
    const open = UnlockMapper.toEntries({
      ...view,
      statuses: view.statuses.map((status) => (status.id === 'nocheBrava' ? { ...status, unlocked: true } : status)),
    });
    expect(open[3]?.action).toEqual({ kind: 'brava', label: 'Jugar la Noche brava' });
  });

  it('el título dice si la Noche brava está cerrada, cómo se abre y cuánto falta', () => {
    const title = UnlockMapper.toTitle(view, ['patinaToad']);
    expect(title).toMatchObject({ brava: false, unlocksLabel: '2 de 10', fresh: 1, cosmeticsLabel: '4 de 9' });
    expect(title.bravaHow).toBe('Gana una noche completa.');
    expect(title.bravaProgress).toContain('mesa 3 de 9');
    expect(title.stats.map((stat) => stat.label)).toEqual(['Récord', 'Mesa más lejana', 'Noches', '"¡SAPO!"']);
    expect(UnlockMapper.toTitle({ ...view, brava: true }).brava).toBe(true);
    // La primera vez no hay estadísticas que mostrar.
    const first = { ...view, progress: { ...view.progress, nightsPlayed: 0 }, bestTable: 0 };
    expect(UnlockMapper.toTitle(first).stats).toEqual([]);
    expect(UnlockMapper.toTitle(first).bravaProgress).toContain('Todavía no');
  });

  it('Tu mesa: tres lugares con tres objetos; lo de base y lo ganado se usa, lo demás muestra cómo ganarlo', () => {
    const dto = UnlockMapper.toCustomize(view, { ...DEFAULT_SETTINGS, toadSkin: 'patina', tableFinish: 'walnut' });
    // Lo ganado y sin probar lleva "Nuevo"; lo de base nunca.
    expect(dto.slots[0]?.items.map((item) => item.fresh)).toEqual([false, true, false]);
    const seen = UnlockMapper.toCustomize(view, { ...DEFAULT_SETTINGS, seenUnlocks: ['patinaToad'] });
    expect(seen.slots[0]?.items[1]?.fresh).toBe(false);
    expect(dto.slots.map((slot) => slot.slot)).toEqual(['toad', 'table', 'aim']);
    expect(dto.total).toBe(9);
    expect(dto.unlocked).toBe(4);
    const toad = dto.slots[0]!.items;
    expect(toad.map((item) => [item.name, item.unlocked, item.selected])).toEqual([
      ['Sapo de bronce', true, false],
      ['Sapo de pátina', true, true],
      ['Sapo de oro', false, false],
    ]);
    // La mesa de nogal está elegida pero bloqueada: se ve la clásica.
    const table = dto.slots[1]!.items;
    expect(table[0]).toMatchObject({ name: 'Mesa clásica', selected: true });
    expect(table[1]).toMatchObject({
      unlocked: false,
      selected: false,
      how: 'Mete 10 "¡SAPO!" sumando todas tus partidas.',
      progressLabel: '7 de 10 "¡SAPO!"',
    });
    expect(table[1]?.progress).toBeCloseTo(0.7);
  });

  it('el resumen anuncia lo desbloqueado y marca la Noche brava', () => {
    const brava = Run.start(withStakes(RUN_CONFIG, 'brava', BRAVA_TARGET_FACTOR), 1).snapshot();
    const summary = RunSummaryMapper.toDTO(brava, { best: 0, previous: 0, isNewBest: false }, ['nocheBrava']);
    expect(summary.stakesLabel).toBe('Noche brava');
    expect(summary.unlocked).toEqual([
      expect.objectContaining({ id: 'nocheBrava', title: 'Noche brava', art: { kind: 'unlock', key: 'nocheBrava' } }),
    ]);
    expect(HudMapper.toDTO(brava).tableKind).toContain('Brava');
  });
});

describe('Tarjeta del barrio', () => {
  it('en la Noche brava anuncia la fiesta con su frase y su acento, y el evento de la mesa lleva la apuesta', () => {
    const run = Run.start(withStakes(RUN_CONFIG, 'brava', BRAVA_TARGET_FACTOR), 1);
    const card = BarrioCardMapper.toDTO(run.snapshot());
    expect(card).toMatchObject({
      brava: true,
      name: 'Rímac',
      kicker: 'Noche brava · barrio 1 de 3',
      tagline: 'La fiesta recién empieza. Todo vale el doble.',
      accent: '#FF2E88',
    });
    expect(BarrioCardMapper.toDTO(Run.start(RUN_CONFIG, 1).snapshot())?.brava).toBe(false);
    expect(BarrioCardMapper.accentOf(2, 'brava')).not.toBe(BarrioCardMapper.accentOf(2));
    expect(run.pullEvents().find((event) => event.type === 'TableStarted')).toMatchObject({ stakes: 'brava' });
  });

  it('solo aparece en la primera mesa de cada barrio, con su hora', () => {
    const run = Run.start(RUN_CONFIG, 1).snapshot();
    expect(BarrioCardMapper.toDTO(run)).toMatchObject({ name: 'Rímac', time: '7:10 p.m.', kicker: 'Barrio 1 de 3' });
    const second = { ...run, table: { ...run.table, number: 2 } };
    expect(BarrioCardMapper.toDTO(second)).toBeNull();
    const fourth = { ...run, table: { ...run.table, number: 4, barrio: 2 } };
    expect(BarrioCardMapper.toDTO(fourth)).toMatchObject({ name: 'Barrios Altos', time: '10:40 p.m.' });
  });
});
