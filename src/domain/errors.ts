export type DomainErrorCode =
  | 'EMPTY_BAG'
  | 'COIN_TYPE_NOT_IN_BAG'
  | 'INSUFFICIENT_FUNDS'
  | 'MUST_KEEP_A_COIN'
  | 'CELL_OCCUPIED'
  | 'CELL_BLOCKED'
  | 'OUT_OF_BOUNDS'
  | 'CELL_REQUIRED'
  | 'ALREADY_OWNED'
  | 'OFFER_NOT_FOUND'
  | 'OFFER_ALREADY_BOUGHT'
  | 'THROW_IN_PROGRESS'
  | 'NO_THROW_IN_PROGRESS'
  | 'UNKNOWN_THROW'
  | 'INVALID_REPORT'
  | 'INVALID_PHASE'
  | 'NOT_UPGRADABLE'
  | 'INVALID_CONFIG';

/** Error de reglas de negocio. El código permite a la interfaz mostrar un mensaje claro sin parsear textos. */
export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const isDomainError = (error: unknown): error is DomainError => error instanceof DomainError;

/** Lanza `INVALID_CONFIG` si la condición no se cumple. Se usa al validar la configuración del juego. */
export function assertConfig(condition: boolean, message: string): asserts condition {
  if (!condition) throw new DomainError('INVALID_CONFIG', message);
}
