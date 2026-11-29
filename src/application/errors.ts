export type ApplicationErrorCode = 'NO_ACTIVE_RUN' | 'INVALID_SEED' | 'RUN_NOT_FINISHED' | 'STAKES_LOCKED';

/** Error de la capa de aplicación: problemas de orquestación, no de reglas del juego. */
export class ApplicationError extends Error {
  constructor(
    readonly code: ApplicationErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'ApplicationError';
  }
}
