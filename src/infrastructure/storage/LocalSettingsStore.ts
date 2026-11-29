import type { SettingsStorePort } from '../../application/ports/SettingsStorePort';
import { DEFAULT_SETTINGS, sanitizeSettings, type GameSettings } from '../../application/settings';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const KEY = 'sapo.settings.v1';

/**
 * Preferencias en `localStorage`. Maneja los errores típicos: modo privado, cuota llena o JSON corrupto.
 * Nunca lanza: si algo falla, devuelve los valores por defecto o avisa que no se guardó.
 */
export class LocalSettingsStore implements SettingsStorePort {
  constructor(private readonly storage: KeyValueStorage | null = LocalSettingsStore.browserStorage()) {}

  load(): GameSettings {
    if (!this.storage) return DEFAULT_SETTINGS;
    try {
      const raw = this.storage.getItem(KEY);
      return raw ? sanitizeSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  save(settings: GameSettings): boolean {
    if (!this.storage) return false;
    try {
      this.storage.setItem(KEY, JSON.stringify(sanitizeSettings(settings)));
      return true;
    } catch {
      return false;
    }
  }

  private static browserStorage(): KeyValueStorage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }
}
