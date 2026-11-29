import type { Run } from '../../domain/Run';

/** Dónde vive la partida en curso. Hoy en memoria; mañana podría guardarse para continuar. */
export interface RunRepositoryPort {
  current(): Run | null;
  save(run: Run): void;
  clear(): void;
}
