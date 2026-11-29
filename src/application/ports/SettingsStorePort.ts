import type { GameSettings } from '../settings';

/** Dónde se guardan las preferencias. Si el almacenamiento falla, el juego sigue con los valores por defecto. */
export interface SettingsStorePort {
  load(): GameSettings;
  save(settings: GameSettings): boolean;
}
