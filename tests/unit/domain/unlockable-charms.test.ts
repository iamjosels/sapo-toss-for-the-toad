import { describe, expect, it } from 'vitest';
import { RUN_CONFIG } from '../../../src/config';
import { BRAVA_TARGET_FACTOR } from '../../../src/config/unlocks';
import { CHARM_BEHAVIORS } from '../../../src/domain/charms';
import { withStakes, type RunConfig } from '../../../src/domain/config';
import { Run } from '../../../src/domain/Run';
import { priceOf } from '../../../src/domain/shop';
import type { CharmId } from '../../../src/domain/types';
import { CELLS, allCharmsShop, captured, configWith, fixedRandom, throwCoin } from '../../support/fixtures';

/** Una visita donde salen las cábalas pedidas, con cobre de sobra. */
const shopWith = (charms: CharmId[], rules: Partial<RunConfig['rules']> = {}): RunConfig => ({
  ...allCharmsShop,
  rules: {
    ...allCharmsShop.rules,
    guaranteedOfferKinds: charms.map(() => 'charm'),
    offersPerVisit: charms.length,
    ...rules,
  },
  shopCharms: charms,
});

const toShop = (config: RunConfig): Run => {
  const run = Run.start(config, 5);
  throwCoin(run, captured(CELLS.hole300));
  run.completeTable(fixedRandom(0.1, 0.5, 0.9, 0.3, 0.7));
  return run;
};

const buyCharm = (run: Run, charmId: CharmId): void => {
  const offer = run.snapshot().offers.find((o) => o.item.kind === 'charm' && o.item.charmId === charmId);
  if (!offer) throw new Error(`No salió ${charmId}`);
  run.purchase(offer.id);
};

describe('Cábalas desbloqueables', () => {
  it('La Cantina solo ofrece las cábalas de la partida (las desbloqueadas entran por shopCharms)', () => {
    const run = toShop(shopWith(['cobradoraPurse', 'tiaScissors', 'cerrojoKey']));
    const offered = run.snapshot().offers.map((o) => (o.item.kind === 'charm' ? o.item.charmId : null));
    expect(offered.sort()).toEqual(['cerrojoKey', 'cobradoraPurse', 'tiaScissors']);
    const base = toShop(
      configWith({
        rules: { guaranteedOfferKinds: ['charm', 'charm', 'charm', 'charm', 'charm', 'charm'], offersPerVisit: 6 },
      }),
    );
    for (const offer of base.snapshot().offers) {
      if (offer.item.kind === 'charm') expect(RUN_CONFIG.shopCharms).toContain(offer.item.charmId);
    }
  });

  it('Monedero de la Cobradora: cada tiro que sobra paga 1 en la cuenta, hasta 3', () => {
    const config = shopWith(['cobradoraPurse']);
    const run = toShop({ ...config, tables: config.tables.map((t, i) => (i === 1 ? { ...t, throws: 4 } : t)) });
    buyCharm(run, 'cobradoraPurse');
    run.continueToNextTable();
    // Mesa 2 (600 en 4 tiros): dos aciertos de 300 la ganan y sobran 2 tiros.
    throwCoin(run, captured(CELLS.hole300));
    throwCoin(run, captured(CELLS.hole300));
    expect(run.snapshot().pendingPayout?.charmBonus).toBe(2);
    const purse = CHARM_BEHAVIORS.cobradoraPurse;
    const params = RUN_CONFIG.charms.cobradoraPurse.params;
    const context = { usesThisTable: 0, multiplier: 1, capturesThisTable: 0 };
    expect(purse.onPayout?.({ ...context, throwsLeft: 6 }, params)).toEqual({ payoutBonus: 3 });
    expect(purse.onPayout?.({ ...context, throwsLeft: 0 }, params)).toBeNull();
  });

  it('Tijera de la Tía Rebaja: baja 1 el precio de todo lo que queda, al instante y en las visitas siguientes', () => {
    const run = toShop(shopWith(['tiaScissors', 'cerrojoKey', 'cobradoraPurse']));
    const before = run.snapshot().offers;
    buyCharm(run, 'tiaScissors');
    const after = run.snapshot().offers;
    for (const offer of after.filter((o) => !o.sold)) {
      const list = priceOf(offer.item, RUN_CONFIG);
      expect(offer.price).toBe(Math.max(1, list - 1));
      expect(before.find((o) => o.id === offer.id)?.price).toBe(list);
    }
  });

  it('la Tijera nunca deja algo gratis: el mínimo es 1', () => {
    const cheap = {
      ...shopWith(['tiaScissors', 'cerrojoKey']),
      coins: { ...RUN_CONFIG.coins, lead: { price: 1, packSize: 2 } },
    };
    const run = toShop({
      ...cheap,
      rules: { ...cheap.rules, guaranteedOfferKinds: ['charm', 'coin'], offersPerVisit: 2 },
    });
    buyCharm(run, 'tiaScissors');
    for (const offer of run.snapshot().offers.filter((o) => !o.sold)) expect(offer.price).toBeGreaterThanOrEqual(1);
  });

  it('Llave de Don Cerrojo: el "¡SAPO!" suma +1 antes de puntuar y de multiplicar', () => {
    const run = toShop(shopWith(['cerrojoKey']));
    buyCharm(run, 'cerrojoKey');
    run.continueToNextTable();
    const { result } = throwCoin(run, captured(CELLS.toad));
    // Multiplicador 1 → +1 = 2 → puntúa 500 × 2 = 1000 → se duplica a 4.
    expect(result.points).toBe(1000);
    expect(run.snapshot().table.multiplier).toBe(4);
  });
});

describe('Noche brava', () => {
  it('sube todos los objetivos y los redondea a 50, sin tocar tiros ni pagos', () => {
    const brava = withStakes(RUN_CONFIG, 'brava', BRAVA_TARGET_FACTOR);
    expect(brava.stakes).toBe('brava');
    brava.tables.forEach((table, i) => {
      const base = RUN_CONFIG.tables[i]!;
      expect(table.target % 50).toBe(0);
      expect(table.target).toBeGreaterThan(base.target);
      expect(Math.abs(table.target - base.target * BRAVA_TARGET_FACTOR)).toBeLessThanOrEqual(25);
      expect({ ...table, target: 0 }).toEqual({ ...base, target: 0 });
    });
    expect(Run.start(brava, 1).snapshot().stakes).toBe('brava');
  });

  it('la noche normal queda igual', () => {
    expect(withStakes(RUN_CONFIG, 'normal', BRAVA_TARGET_FACTOR).tables).toEqual(RUN_CONFIG.tables);
  });
});
