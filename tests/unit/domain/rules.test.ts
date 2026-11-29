import { describe, expect, it } from 'vitest';
import { RULES } from '../../../src/config';
import {
  computePayout,
  isTableWon,
  rerollCost,
  scoreCapture,
  tableLossReason,
  tipFor,
} from '../../../src/domain/rules';

describe('scoreCapture', () => {
  it('un agujero suma valor × multiplicador y no cambia el multiplicador', () => {
    expect(scoreCapture({ kind: 'hole', value: 150 }, 150, 1, 2)).toEqual({ points: 150, multiplierAfter: 1 });
    expect(scoreCapture({ kind: 'hole', value: 150 }, 150, 3, 2)).toEqual({ points: 450, multiplierAfter: 3 });
  });

  it('paga el valor que se le pasa: un jefe puede rebajarlo', () => {
    expect(scoreCapture({ kind: 'hole', value: 300 }, 150, 2, 2).points).toBe(300);
  });

  it('el puente, la mariposa y el balancín puntúan como objetivos normales', () => {
    expect(scoreCapture({ kind: 'bridge', value: 400 }, 400, 2, 2).points).toBe(800);
    expect(scoreCapture({ kind: 'butterfly', value: 300 }, 300, 1, 2).points).toBe(300);
    expect(scoreCapture({ kind: 'seesaw', value: 250 }, 250, 2, 2).points).toBe(500);
  });

  it('el sapo suma 500 × multiplicador y después multiplica el multiplicador', () => {
    expect(scoreCapture({ kind: 'toad', value: 500 }, 500, 1, 2)).toEqual({ points: 500, multiplierAfter: 2 });
    expect(scoreCapture({ kind: 'toad', value: 500 }, 500, 1, 3)).toEqual({ points: 500, multiplierAfter: 3 });
  });

  it('dos sapos seguidos: 500 y luego 1000, con ×4 al final', () => {
    const first = scoreCapture({ kind: 'toad', value: 500 }, 500, 1, 2);
    const second = scoreCapture({ kind: 'toad', value: 500 }, 500, first.multiplierAfter, 2);
    expect(second).toEqual({ points: 1000, multiplierAfter: 4 });
  });
});

describe('tipFor', () => {
  it('da +1 por cada 5 monedas en la bolsa', () => {
    expect(tipFor(4, 0, RULES)).toBe(0);
    expect(tipFor(5, 0, RULES)).toBe(1);
    expect(tipFor(14, 0, RULES)).toBe(2);
  });

  it('no supera el tope por mesa', () => {
    expect(tipFor(40, 0, RULES)).toBe(RULES.tipCapPerTable);
    expect(tipFor(15, RULES.tipCapPerTable - 1, RULES)).toBe(1);
    expect(tipFor(15, RULES.tipCapPerTable, RULES)).toBe(0);
  });

  it('nunca es negativa', () => {
    expect(tipFor(-3, 0, RULES)).toBe(0);
    expect(tipFor(10, 9, RULES)).toBe(0);
  });
});

describe('isTableWon / tableLossReason', () => {
  it('se gana al llegar exactamente al objetivo', () => {
    expect(isTableWon(299, 300)).toBe(false);
    expect(isTableWon(300, 300)).toBe(true);
  });

  it('se pierde por bolsa vacía o por quedarse sin lanzamientos, nunca con una moneda en vuelo', () => {
    expect(tableLossReason(100, 300, 0, 3, false)).toBe('emptyBag');
    expect(tableLossReason(100, 300, 4, 0, false)).toBe('outOfThrows');
    expect(tableLossReason(100, 300, 0, 0, true)).toBeNull();
    expect(tableLossReason(100, 300, 1, 1, false)).toBeNull();
    expect(tableLossReason(300, 300, 0, 0, false)).toBeNull();
  });
});

describe('La cuenta', () => {
  const rules = { ...RULES, interestEvery: 5, interestCap: 4 };

  it('pago de la mesa + interés por cada 5 de cobre + bono de cábalas', () => {
    expect(computePayout(3, 12, 0, rules)).toEqual({ reward: 3, interest: 2, charmBonus: 0, total: 5 });
    expect(computePayout(4, 7, 3, rules)).toEqual({ reward: 4, interest: 1, charmBonus: 3, total: 8 });
  });

  it('el interés tiene tope y nunca es negativo', () => {
    expect(computePayout(3, 100, 0, rules).interest).toBe(4);
    expect(computePayout(3, -5, 0, rules).interest).toBe(0);
  });
});

describe('rerollCost', () => {
  it('cuesta el base y sube con cada uso de la visita', () => {
    const rules = { ...RULES, rerollBaseCost: 1, rerollCostStep: 1 };
    expect([0, 1, 2].map((n) => rerollCost(n, rules))).toEqual([1, 2, 3]);
  });
});
