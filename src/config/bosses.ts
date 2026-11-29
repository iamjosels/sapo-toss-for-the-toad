import type { BossDefinition } from '../domain/config';
import type { BossId } from '../domain/types';

export interface BossContent extends BossDefinition {
  readonly id: BossId;
  readonly name: string;
  readonly tagline: string;
  /** La regla en una frase, para el afiche, el HUD y el manual. */
  readonly rule: string;
  /** Aviso corto en el HUD cuando la regla está por actuar o acaba de actuar. */
  readonly warning: string;
}

export const BOSSES: { readonly [K in BossId]: BossContent } = {
  cobradora: {
    id: 'cobradora',
    name: 'La Cobradora',
    tagline: 'Nadie se va del Rímac sin pagar.',
    rule: 'Cada moneda que pierdes te cobra otra de tu bolsa.',
    warning: '¡La Cobradora te cobró una moneda!',
    chargePerLostThrow: 1,
  },
  tiaRebaja: {
    id: 'tiaRebaja',
    name: 'La Tía Rebaja',
    tagline: 'En Barrios Altos todo está en oferta. Hasta tus puntos.',
    rule: 'Los agujeros y el balancín pagan la mitad.',
    warning: 'Los agujeros pagan la mitad',
    valueFactor: { kinds: ['hole', 'seesaw'], factor: 0.5 },
  },
  donCerrojo: {
    id: 'donCerrojo',
    name: 'Don Cerrojo',
    tagline: 'El dueño del local no quiere pagar más sapos.',
    rule: 'Cierra la boca del sapo cada 3 lanzamientos. Avisa un tiro antes.',
    warning: '¡Cuidado! El sapo cierra la boca',
    mouthClosedEvery: 3,
  },
};
