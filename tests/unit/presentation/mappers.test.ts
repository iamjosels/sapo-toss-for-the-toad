import { describe, expect, it } from 'vitest';
import { ApplicationError } from '../../../src/application/errors';
import { TABLES } from '../../../src/config';
import { DomainError } from '../../../src/domain/errors';
import { CodexMapper } from '../../../src/presentation/mapper/CodexMapper';
import { ErrorMessageMapper } from '../../../src/presentation/mapper/ErrorMessageMapper';
import {
  BossIntroMapper,
  CantinaMapper,
  HudMapper,
  plainText,
  ReceiptMapper,
  RunSummaryMapper,
  TableLabelMapper,
  textRuns,
} from '../../../src/presentation/mapper/GameMapper';
import { CELLS, captured, configWith, createHarness, lost, throwVia } from '../../support/fixtures';

const inShop = (seed = 3) => {
  const { game } = createHarness();
  game.startRun.execute({ seed });
  throwVia(game, captured(CELLS.hole300));
  return { game, run: game.completeTable.execute() };
};

const record = { best: 0, previous: 0, isNewBest: false };

describe('textRuns', () => {
  it('resalta lo que va entre llaves y lo quita en el texto plano', () => {
    expect(textRuns('Empiezas con {+1} al multiplicador.')).toEqual([
      { text: 'Empiezas con ', strong: false },
      { text: '+1', strong: true },
      { text: ' al multiplicador.', strong: false },
    ]);
    expect(plainText('Cada {3 aciertos}, {+1}')).toBe('Cada 3 aciertos, +1');
  });
});

describe('HudMapper', () => {
  it('traduce el estado de la mesa a textos del HUD', () => {
    const { game } = createHarness();
    const run = game.startRun.execute({ seed: 1 });
    expect(HudMapper.toDTO(run)).toMatchObject({
      barrio: 'Rímac',
      tableKind: 'Mesa chica',
      tableLabel: '1 de 9',
      score: 0,
      target: 300,
      progress: 0,
      multiplier: '×1',
      multiplierHot: false,
      throwsLeft: 8,
      throwsAllowed: 8,
      bagTotal: 10,
      selected: { type: 'copper', symbol: 'Cu', name: 'Cobre' },
      tip: 'Propina 0/3',
      boss: null,
      bossWarning: null,
    });
  });

  it('marca el multiplicador caliente, el progreso y los tiros gastados tras un "¡SAPO!"', () => {
    const { game } = createHarness(configWith({ tables: [{ target: 5000, throws: 8 }] }));
    game.startRun.execute({ seed: 1 });
    const { run } = throwVia(game, captured(CELLS.toad));
    const hud = HudMapper.toDTO(run);
    expect(hud.multiplier).toBe('×2');
    expect(hud.multiplierHot).toBe(true);
    expect(hud.progress).toBeCloseTo(500 / 5000);
    expect(hud.throwsLeft).toBe(7);
  });

  it('muestra el jefe con su regla y el aviso de Don Cerrojo solo antes de la boca cerrada', () => {
    const { game } = createHarness(configWith({ tables: [{ bossId: 'donCerrojo' }] }));
    game.startRun.execute({ seed: 1 });
    let run = throwVia(game, lost()).run;
    expect(HudMapper.toDTO(run).boss).toMatchObject({ id: 'donCerrojo', name: 'Don Cerrojo' });
    expect(HudMapper.toDTO(run).bossWarning).toBeNull();
    run = throwVia(game, lost()).run;
    expect(HudMapper.toDTO(run).bossWarning).toBe('¡Cuidado! El sapo cierra la boca');
  });

  it('las cábalas llegan con su nombre, cuándo actúan y sin marcas de resaltado', () => {
    const { game, run } = inShop();
    void game;
    const shop = CantinaMapper.toDTO({ ...run, charms: ['luckyCuy'] });
    expect(shop.charms[0]).toEqual({
      id: 'luckyCuy',
      name: 'Cuy de la Suerte',
      description: 'Cada 3 aciertos en una mesa, +1 al multiplicador.',
      trigger: 'Al acertar',
    });
  });
});

describe('TableLabelMapper', () => {
  it('el sapo muestra su factor y la Tía Rebaja muestra los agujeros a la mitad', () => {
    const { game } = createHarness(configWith({ tables: [{ bossId: 'tiaRebaja' }] }));
    const run = game.startRun.execute({ seed: 1 });
    const labels = TableLabelMapper.toDTO(run);
    expect(labels.find((l) => l.kind === 'toad')?.text).toBe('500 ×2');
    expect(labels.find((l) => l.row === 0 && l.col === 1)).toMatchObject({ text: '150', rebated: true });
    expect(labels.find((l) => l.kind === 'bridge')).toMatchObject({ text: '400', rebated: false });
  });

  it('con el Torito de Pucará el sapo dice ×3', () => {
    const { game } = createHarness();
    const run = game.startRun.execute({ seed: 1 });
    expect(TableLabelMapper.toDTO({ ...run, charms: ['pucaraBull'] }).find((l) => l.kind === 'toad')?.text).toBe(
      '500 ×3',
    );
  });
});

describe('CantinaMapper', () => {
  it('arma las ofertas con su tipo, arte, efecto resaltado, precio y cuánto falta', () => {
    const { run } = inShop();
    const shop = CantinaMapper.toDTO(run);
    expect(shop.offers).toHaveLength(4);
    for (const offer of shop.offers) {
      expect(['Ficha', 'Pieza', 'Cábala']).toContain(offer.kindLabel);
      expect(offer.price).toBeGreaterThan(0);
      const funds = run.offers.find((o) => o.id === offer.id)?.funds;
      expect(offer.affordable).toBe(funds === 'ok');
      expect(offer.missing).toBe(Math.max(0, offer.price - run.bag.copper));
      expect(offer.blockedReason).toBe(
        funds === 'notEnoughCopper'
          ? `Te faltan ${offer.missing}`
          : funds === 'mustKeepCoin'
            ? 'Te quedas sin tiros'
            : null,
      );
      const gained = offer.art.kind === 'coin' ? offer.art.quantity : 0;
      expect(offer.coinsAfter).toBe(run.bag.total - offer.price + gained);
      expect(offer.effect.some((part) => part.strong)).toBe(true);
      expect(offer.when.length).toBeGreaterThan(0);
      expect(offer.placement).toBe(
        offer.art.kind === 'piece' ? (offer.art.pieceId === 'goldRing' ? 'upgrade' : 'freeCell') : 'none',
      );
    }
    expect(shop.copper).toBe(run.bag.copper);
    expect(shop.next).toMatchObject({ title: 'Mesa 2', barrio: 'Rímac', target: TABLES[1]?.target, boss: null });
    expect(shop.nextLabel).toBe('Ir a la mesa 2');
    expect(shop.reroll).toEqual({ cost: 1, affordable: true, available: true });
    expect(shop.keeper.enter.length).toBeGreaterThan(0);
  });

  it('marca las celdas libres, las tapadas por el sapo y los agujeros que aceptan el aro', () => {
    const { run } = inShop();
    const board = CantinaMapper.toDTO(run).board;
    expect(board).toHaveLength(25);
    expect(board.find((cell) => cell.kind === 'toad')).toMatchObject({ label: 'SAPO', upgradable: false });
    // Detrás del sapo: vacía pero no se puede elegir.
    expect(board.find((cell) => cell.row === 0 && cell.col === 2)).toMatchObject({ free: false, shadowed: true });
    expect(board.find((cell) => cell.row === 0 && cell.col === 0)).toMatchObject({ free: true, shadowed: false });
    expect(board.find((cell) => cell.row === 0 && cell.col === 1)).toMatchObject({ upgradable: true, golden: false });
    expect(board.find((cell) => cell.kind === 'bridge')?.upgradable).toBe(false);
  });

  it('antes de la mesa del jefe el botón invita a enfrentarlo con su nombre', () => {
    const { game } = createHarness(configWith({ tables: [{}, { bossId: 'cobradora' }] }));
    game.startRun.execute({ seed: 1 });
    throwVia(game, captured(CELLS.hole300));
    const shop = CantinaMapper.toDTO(game.completeTable.execute());
    expect(shop.nextIsBoss).toBe(true);
    expect(shop.nextLabel).toBe('Enfrentar a La Cobradora');
    expect(shop.next.boss?.rule).toContain('cobra');
  });
});

describe('La cuenta, el jefe y el final', () => {
  it('ReceiptMapper arma la boleta con la cuenta pendiente', () => {
    const { game } = createHarness();
    game.startRun.execute({ seed: 2 });
    const { run } = throwVia(game, captured(CELLS.hole300));
    const receipt = ReceiptMapper.toDTO(run);
    expect(receipt).toMatchObject({
      title: '¡MESA SUPERADA!',
      barrio: 'Rímac',
      score: 300,
      target: 300,
      overflow: 0,
      payoutTotal: run.pendingPayout?.total,
      copperBefore: run.bag.copper,
      copperAfter: run.bag.copper + (run.pendingPayout?.total ?? 0),
      continueLabel: 'Cobrar e ir a La Cantina',
      isLast: false,
    });
    expect(receipt.payout.map((line) => line.label)).toEqual(['Pago de la mesa', 'Interés']);
    expect(receipt.stats.find((line) => line.label === 'Aciertos')?.value).toBe('1');
  });

  it('BossIntroMapper usa el contenido del jefe y los números de su mesa', () => {
    const { game } = createHarness(configWith({ tables: [{ bossId: 'tiaRebaja', throws: 7 }] }));
    const run = game.startRun.execute({ seed: 1 });
    expect(BossIntroMapper.toDTO(run)).toMatchObject({
      id: 'tiaRebaja',
      name: 'La Tía Rebaja',
      rule: 'Los agujeros y el balancín pagan la mitad.',
      throws: 7,
      target: 300,
    });
    expect(BossIntroMapper.toDTO(createHarness().game.startRun.execute({ seed: 1 }))).toBeNull();
  });

  it('RunSummaryMapper arma la derrota con ruta, consejo y récord', () => {
    const { game } = createHarness();
    game.startRun.execute({ seed: 7 });
    let run = game.getRun.execute();
    while (run?.phase === 'playing') run = throwVia(game, lost()).run;
    if (!run) throw new Error('sin partida');
    const summary = RunSummaryMapper.toDTO(run, { best: 120, previous: 0, isNewBest: true });
    expect(summary).toMatchObject({
      won: false,
      title: 'SE ACABARON LOS TIROS',
      totalScore: 0,
      rank: 'Aprendiz de cantina',
      record: { best: 120, isNewBest: true },
    });
    expect(summary.subtitle).toContain('Te faltaron 300 puntos');
    expect(summary.route).toHaveLength(9);
    expect(summary.route[0]).toMatchObject({ number: 1, state: 'lost', score: 0 });
    expect(summary.route[1]).toMatchObject({ state: 'unplayed', score: null });
    expect(summary.route[2]?.bossId).toBe('cobradora');
    expect(summary.advice).toContain('tiros');
  });

  it('RunSummaryMapper da medallas por lo que pasó en la noche', () => {
    const { game } = createHarness(configWith({ tables: [{ target: 4000, throws: 8 }] }));
    game.startRun.execute({ seed: 1 });
    let run = game.getRun.execute();
    while (run?.phase === 'playing') run = throwVia(game, captured(CELLS.toad)).run;
    if (!run) throw new Error('sin partida');
    run = game.completeTable.execute();
    const summary = RunSummaryMapper.toDTO(run, record);
    expect(summary.won).toBe(true);
    expect(summary.medals.map((medal) => medal.id)).toEqual(expect.arrayContaining(['chain', 'cleanTable']));
  });
});

describe('CodexMapper', () => {
  it('arma el manual desde el contenido: objetivos, fichas, piezas, cábalas, jefes y barrios', () => {
    const codex = CodexMapper.toDTO();
    expect(codex.coins).toHaveLength(4);
    expect(codex.pieces.map((p) => p.title)).toEqual(['Agujero extra', 'Balancín', 'Aro dorado']);
    expect(codex.charms).toHaveLength(6);
    expect(codex.bosses.map((b) => b.title)).toEqual(['La Cobradora', 'La Tía Rebaja', 'Don Cerrojo']);
    expect(codex.barrios.map((b) => b.name)).toEqual(['Rímac', 'Barrios Altos', 'La Victoria']);
    expect(codex.mapMarkers).toHaveLength(11);
    expect(codex.rules).toEqual({ startingCoins: 10, interestEvery: 5, interestCap: 4 });
  });
});

describe('ErrorMessageMapper', () => {
  it('traduce códigos de dominio a mensajes cortos', () => {
    expect(ErrorMessageMapper.toMessage(new DomainError('INSUFFICIENT_FUNDS'))).toBe(
      'No te alcanzan las monedas de cobre.',
    );
    expect(ErrorMessageMapper.toMessage(new DomainError('NOT_UPGRADABLE'))).toContain('aro dorado');
    expect(ErrorMessageMapper.toMessage(new DomainError('UNKNOWN_THROW'))).toBe('Eso no se puede hacer ahora.');
  });

  it('cubre errores de aplicación y errores desconocidos', () => {
    expect(ErrorMessageMapper.toMessage(new ApplicationError('NO_ACTIVE_RUN'))).toBe('No hay una partida en curso.');
    expect(ErrorMessageMapper.toMessage(new Error('x'))).toBe('Algo salió mal. Intenta de nuevo.');
  });
});
