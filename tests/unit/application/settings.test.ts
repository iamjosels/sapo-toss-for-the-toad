import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitizeSettings, shakeFactor } from '../../../src/application/settings';
import { LocalSettingsStore, type KeyValueStorage } from '../../../src/infrastructure/storage/LocalSettingsStore';

const memory = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
};

describe('Preferencias', () => {
  it('sin datos usa los valores por defecto', () => {
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('basura')).toEqual(DEFAULT_SETTINGS);
  });

  it('limita los volúmenes y descarta valores inválidos campo por campo', () => {
    expect(sanitizeSettings({ musicVolume: 3, sfxVolume: -1, pixelScale: 7, shake: 'mucho', flashes: 'si' })).toEqual({
      ...DEFAULT_SETTINGS,
      musicVolume: 1,
      sfxVolume: 0,
    });
    expect(sanitizeSettings({ pixelScale: 'off', shake: 'reduced', flashes: false })).toMatchObject({
      pixelScale: 'off',
      shake: 'reduced',
      flashes: false,
    });
  });

  it('lo ya visto de los desbloqueables solo guarda ids válidos, sin repetir', () => {
    expect(
      sanitizeSettings({ seenUnlocks: ['patinaToad', 'inventado', 'nocheBrava', 'patinaToad', 3] }).seenUnlocks,
    ).toEqual(['nocheBrava', 'patinaToad']);
    expect(sanitizeSettings({ seenUnlocks: 'nocheBrava' }).seenUnlocks).toEqual([]);
  });

  it('la sacudida reducida baja la amplitud y "sin sacudida" la apaga', () => {
    expect(shakeFactor('full')).toBe(1);
    expect(shakeFactor('reduced')).toBeCloseTo(0.3);
    expect(shakeFactor('off')).toBe(0);
  });

  it('se guardan y se leen del almacenamiento', () => {
    const storage = memory();
    const store = new LocalSettingsStore(storage);
    const settings = { ...DEFAULT_SETTINGS, musicVolume: 0.1, pixelScale: 4 as const };
    expect(store.save(settings)).toBe(true);
    expect(store.load()).toEqual(settings);
  });

  it('si el almacenamiento falla o tiene JSON roto, el juego sigue con los valores por defecto', () => {
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('modo privado');
      },
      setItem: () => {
        throw new Error('cuota llena');
      },
    };
    expect(new LocalSettingsStore(broken).load()).toEqual(DEFAULT_SETTINGS);
    expect(new LocalSettingsStore(broken).save(DEFAULT_SETTINGS)).toBe(false);
    const corrupt = memory();
    corrupt.data.set('sapo.settings.v1', '{no es json');
    expect(new LocalSettingsStore(corrupt).load()).toEqual(DEFAULT_SETTINGS);
    expect(new LocalSettingsStore(null).save(DEFAULT_SETTINGS)).toBe(false);
  });
});
