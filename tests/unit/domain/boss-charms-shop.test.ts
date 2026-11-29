import { describe, expect, it } from 'vitest';
import { RUN_CONFIG } from '../../../src/config';
import { createBoss } from '../../../src/domain/Boss';
import { CHARM_BEHAVIORS, type CharmContext } from '../../../src/domain/charms';
import { deriveSeed, pickIndex, shuffleWith } from '../../../src/domain/random';
import { buildOfferPool, generateOffers, priceOf } from '../../../src/domain/shop';
import { mulberry32 } from '../../../src/shared/rng';
import { configWith, fixedRandom } from '../../support/fixtures';

const context = (overrides: Partial<CharmContext> = {}): CharmContext => ({
  usesThisTable: 0,
  multiplier: 1,
  capturesThisTable: 0,
  throwsLeft: 0,
  ...overrides,
});

describe('Jefes', () => {
  const cerrojo = createBoss('donCerrojo', { mouthClosedEvery: 3 });

  it('Don Cerrojo cierra la boca en los lanzamientos 3, 6 y 9', () => {
    const closed = Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => cerrojo.isMouthClosedOn(n));
    expect(closed).toEqual([3, 6, 9]);
  });

  it('avisa un lanzamiento antes', () => {
    expect(cerrojo.willCloseNext(1)).toBe(false);
    expect(cerrojo.willCloseNext(2)).toBe(true);
    expect(cerrojo.willCloseNext(5)).toBe(true);
  });

  it('el calendario sale de la configuración', () => {
    const every2 = createBoss('donCerrojo', { mouthClosedEvery: 2 });
    expect([1, 2, 3, 4].map((n) => every2.isMouthClosedOn(n))).toEqual([false, true, false, true]);
    expect(every2.isMouthClosedOn(0)).toBe(false);
  });

  it('un jefe sin boca cerrada nunca la cierra ni cobra si no lo declara', () => {
    const rebaja = createBoss('tiaRebaja', { valueFactor: { kinds: ['hole'], factor: 0.5 } });
    expect([1, 2, 3, 6].some((n) => rebaja.isMouthClosedOn(n))).toBe(false);
    expect(rebaja.chargePerLostThrow).toBe(0);
  });

  it('La Tía Rebaja rebaja solo los tipos declarados', () => {
    const rebaja = createBoss('tiaRebaja', { valueFactor: { kinds: ['hole', 'seesaw'], factor: 0.5 } });
    expect(rebaja.valueOf({ kind: 'hole', value: 250 })).toBe(125);
    expect(rebaja.valueOf({ kind: 'seesaw', value: 250 })).toBe(125);
    expect(rebaja.valueOf({ kind: 'bridge', value: 400 })).toBe(400);
    expect(rebaja.valueOf({ kind: 'toad', value: 500 })).toBe(500);
  });

  it('La Cobradora declara cuánto cobra por fallo', () => {
    expect(createBoss('cobradora', { chargePerLostThrow: 1 }).chargePerLostThrow).toBe(1);
  });
});

describe('Cábalas', () => {
  it('Ojo de Sapo suma el bono configurado al rozar el sapo', () => {
    expect(CHARM_BEHAVIORS.toadEye.onToadTouched?.(context(), { multiplierBonus: 1 })).toEqual({ multiplierBonus: 1 });
  });

  it('Estampita devuelve solo la primera moneda perdida de la mesa', () => {
    const params = { returnsPerTable: 1 };
    expect(CHARM_BEHAVIORS.holyCard.onCoinLost?.(context(), params)).toEqual({ returnCoin: true });
    expect(CHARM_BEHAVIORS.holyCard.onCoinLost?.(context({ usesThisTable: 1 }), params)).toBeNull();
  });

  it('Herradura actúa al empezar la mesa', () => {
    expect(CHARM_BEHAVIORS.horseshoe.onTableStart?.(context(), { multiplierBonus: 1 })).toEqual({ multiplierBonus: 1 });
  });

  it('Ekeko suma a la cuenta', () => {
    expect(CHARM_BEHAVIORS.ekeko.onPayout?.(context(), { payoutBonus: 3 })).toEqual({ payoutBonus: 3 });
  });

  it('Cuy de la Suerte actúa en el acierto 3, 6, 9…', () => {
    const params = { every: 3, multiplierBonus: 1 };
    const fired = [1, 2, 3, 4, 5, 6].map(
      (n) => CHARM_BEHAVIORS.luckyCuy.onCoinCaptured?.(context({ capturesThisTable: n }), params) !== null,
    );
    expect(fired).toEqual([false, false, true, false, false, true]);
  });

  it('Torito de Pucará cambia el factor del sapo', () => {
    expect(CHARM_BEHAVIORS.pucaraBull.onSapo?.(context(), { toadFactor: 3 })).toEqual({ toadFactor: 3 });
  });
});

describe('La Cantina', () => {
  it('el pool excluye las cábalas que ya se tienen', () => {
    const pool = buildOfferPool(RUN_CONFIG, ['toadEye']);
    expect(pool.some((item) => item.kind === 'charm' && item.charmId === 'toadEye')).toBe(false);
    expect(pool.some((item) => item.kind === 'charm' && item.charmId === 'holyCard')).toBe(true);
    expect(pool).toHaveLength(3 + 3 + 5);
  });

  it('cada visita trae 4 ofertas distintas con al menos una ficha y una pieza', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = mulberry32(seed);
      const offers = generateOffers(RUN_CONFIG, [], { next: random }, 1);
      expect(offers).toHaveLength(4);
      expect(offers.some((offer) => offer.item.kind === 'coin')).toBe(true);
      expect(offers.some((offer) => offer.item.kind === 'piece')).toBe(true);
      expect(new Set(offers.map((offer) => JSON.stringify(offer.item))).size).toBe(4);
      expect(offers.every((offer) => !offer.sold && offer.price === priceOf(offer.item, RUN_CONFIG))).toBe(true);
    }
  });

  it('con la misma semilla salen las mismas ofertas', () => {
    const a = generateOffers(RUN_CONFIG, [], { next: mulberry32(42) }, 2);
    const b = generateOffers(RUN_CONFIG, [], { next: mulberry32(42) }, 2);
    expect(a).toEqual(b);
    expect(a[0]?.id).toBe('v2-o1');
  });

  it('una tanda parcial respeta la cantidad, el prefijo y lo que se excluye', () => {
    const exclude = [{ kind: 'piece', pieceId: 'extraHole' } as const];
    for (let seed = 1; seed <= 50; seed++) {
      const offers = generateOffers(RUN_CONFIG, [], { next: mulberry32(seed) }, 3, {
        count: 2,
        idPrefix: 'v3-r1',
        exclude,
      });
      expect(offers).toHaveLength(2);
      expect(offers.every((offer) => offer.id.startsWith('v3-r1-o'))).toBe(true);
      expect(offers.some((offer) => offer.item.kind === 'piece' && offer.item.pieceId === 'extraHole')).toBe(false);
    }
  });

  it('si el pool es más chico que las ofertas pedidas, ofrece lo que hay', () => {
    const config = configWith({ rules: { offersPerVisit: 20 } });
    expect(generateOffers(config, ['toadEye', 'holyCard'], fixedRandom(0.3), 1)).toHaveLength(3 + 3 + 4);
  });

  it('el precio de cada oferta sale del contenido', () => {
    expect(priceOf({ kind: 'piece', pieceId: 'seesaw' }, RUN_CONFIG)).toBe(RUN_CONFIG.pieces.seesaw.price);
    expect(priceOf({ kind: 'piece', pieceId: 'goldRing' }, RUN_CONFIG)).toBe(RUN_CONFIG.pieces.goldRing.price);
    expect(priceOf({ kind: 'charm', charmId: 'holyCard' }, RUN_CONFIG)).toBe(3);
    expect(priceOf({ kind: 'coin', coinType: 'lead', quantity: 2 }, RUN_CONFIG)).toBe(3);
  });
});

describe('Aleatoriedad del dominio', () => {
  it('pickIndex se mantiene dentro de la lista aunque la fuente devuelva casi 1', () => {
    expect(pickIndex(fixedRandom(0.999999999), 3)).toBe(2);
    expect(() => pickIndex(fixedRandom(0.5), 0)).toThrow(RangeError);
  });

  it('shuffleWith no pierde ni duplica elementos', () => {
    const shuffled = shuffleWith({ next: mulberry32(9) }, [1, 2, 3, 4, 5]);
    expect([...shuffled].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('deriveSeed es determinista y separa visitas', () => {
    expect(deriveSeed(123, 1)).toBe(deriveSeed(123, 1));
    expect(deriveSeed(123, 1)).not.toBe(deriveSeed(123, 2));
    expect(deriveSeed(123, 1)).toBeGreaterThanOrEqual(0);
  });
});
