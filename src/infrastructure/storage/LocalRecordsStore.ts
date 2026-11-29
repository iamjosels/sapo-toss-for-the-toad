import { EMPTY_RECORDS, type PlayerRecords, type RecordsStorePort } from '../../application/ports/RecordsStorePort';
import { BOSS_IDS } from '../../domain/types';
import type { KeyValueStorage } from './LocalSettingsStore';

const KEY = 'sapo.records.v1';

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

/** Valida lo que venga del almacenamiento: un campo raro vuelve a 0. */
export const sanitizeRecords = (raw: unknown): PlayerRecords => {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    bestScore: count(source.bestScore),
    bestTable: count(source.bestTable),
    bestThrow: count(source.bestThrow),
    runsPlayed: count(source.runsPlayed),
    runsWon: count(source.runsWon),
    // Récords viejos no tienen progreso: empiezan en cero sin perder lo demás.
    bossesBeaten: Array.isArray(source.bossesBeaten)
      ? BOSS_IDS.filter((id) => (source.bossesBeaten as unknown[]).includes(id))
      : [],
    saposTotal: count(source.saposTotal),
    bravaWon: count(source.bravaWon),
  };
};

/** Récords en `localStorage`. Nunca lanza: si el almacenamiento falla, no hay récords y el juego sigue. */
export class LocalRecordsStore implements RecordsStorePort {
  private memory: PlayerRecords = EMPTY_RECORDS;

  constructor(private readonly storage: KeyValueStorage | null = LocalRecordsStore.browserStorage()) {}

  load(): PlayerRecords {
    if (!this.storage) return this.memory;
    try {
      const raw = this.storage.getItem(KEY);
      return raw ? sanitizeRecords(JSON.parse(raw)) : EMPTY_RECORDS;
    } catch {
      return this.memory;
    }
  }

  save(records: PlayerRecords): boolean {
    this.memory = sanitizeRecords(records);
    if (!this.storage) return false;
    try {
      this.storage.setItem(KEY, JSON.stringify(this.memory));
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
