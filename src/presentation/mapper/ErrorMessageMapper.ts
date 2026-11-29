import { ApplicationError } from '../../application/errors';
import { isDomainError, type DomainErrorCode } from '../../domain/errors';

const DOMAIN_MESSAGES: Partial<Record<DomainErrorCode, string>> = {
  EMPTY_BAG: 'No te quedan monedas en la bolsa.',
  COIN_TYPE_NOT_IN_BAG: 'No tienes fichas de ese tipo.',
  INSUFFICIENT_FUNDS: 'No te alcanzan las monedas de cobre.',
  MUST_KEEP_A_COIN: 'Guarda al menos una moneda para la siguiente mesa.',
  CELL_OCCUPIED: 'Esa casilla ya está ocupada.',
  CELL_BLOCKED: 'Detrás del sapo no llega ninguna moneda. Elige otra casilla.',
  OUT_OF_BOUNDS: 'Esa casilla está fuera de la mesa.',
  CELL_REQUIRED: 'Elige una casilla para colocar la pieza.',
  ALREADY_OWNED: 'Ya tienes esa cábala.',
  OFFER_ALREADY_BOUGHT: 'Esa oferta ya la compraste.',
  THROW_IN_PROGRESS: 'Espera a que la moneda se detenga.',
  NOT_UPGRADABLE: 'El aro dorado va sobre un agujero que todavía no lo tenga.',
};

/** Convierte cualquier error en un mensaje corto para el jugador. Los errores raros quedan en la consola. */
export const ErrorMessageMapper = {
  toMessage(error: unknown): string {
    if (isDomainError(error)) return DOMAIN_MESSAGES[error.code] ?? 'Eso no se puede hacer ahora.';
    if (error instanceof ApplicationError) return 'No hay una partida en curso.';
    return 'Algo salió mal. Intenta de nuevo.';
  },
};
