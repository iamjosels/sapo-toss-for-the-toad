import type { BossDefinition } from './config';
import type { BossId, Target } from './types';

/**
 * Regla de jefe que modifica una mesa. Se arma a partir de los efectos declarados en la configuración, así un
 * jefe nuevo es solo contenido: el agregado consulta esta interfaz y no sabe qué jefe tiene enfrente.
 */
export interface BossRule {
  readonly id: BossId;
  /** La boca del sapo está cerrada en este lanzamiento (1-indexado dentro de la mesa). */
  isMouthClosedOn(throwNumber: number): boolean;
  /** true si el próximo lanzamiento (después de `throwsMade`) tendrá la boca cerrada: sirve para el aviso. */
  willCloseNext(throwsMade: number): boolean;
  /** Valor que paga un objetivo en esta mesa, antes del multiplicador. */
  valueOf(target: Target): number;
  /** Monedas extra que se cobran de la bolsa cuando se pierde un lanzamiento. */
  readonly chargePerLostThrow: number;
}

export const createBoss = (id: BossId, definition: BossDefinition): BossRule => {
  const every = definition.mouthClosedEvery;
  const isMouthClosedOn = (throwNumber: number): boolean =>
    every !== undefined && throwNumber > 0 && throwNumber % every === 0;
  const factor = definition.valueFactor;
  return {
    id,
    isMouthClosedOn,
    willCloseNext: (throwsMade) => isMouthClosedOn(throwsMade + 1),
    valueOf: (target) =>
      factor && factor.kinds.includes(target.kind) ? Math.round(target.value * factor.factor) : target.value,
    chargePerLostThrow: definition.chargePerLostThrow ?? 0,
  };
};

/** Sin jefe: la mesa paga los valores tal cual. */
export const valueWithoutBoss = (target: Target): number => target.value;
