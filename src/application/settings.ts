import {
  AIM_THEMES,
  BASE_COSMETICS,
  TABLE_FINISHES,
  TOAD_SKINS,
  UNLOCK_IDS,
  type AimTheme,
  type Cosmetic,
  type TableFinish,
  type ToadSkin,
  type UnlockId,
} from '../domain/types';

export type { AimTheme, TableFinish, ToadSkin };

/** Preferencias del jugador. No son reglas del juego: viven en la aplicación y se guardan aparte. */
export type ShakeLevel = 'full' | 'reduced' | 'off';
export type PixelSetting = 2 | 3 | 4 | 'off';

export interface GameSettings {
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly pixelScale: PixelSetting;
  readonly shake: ShakeLevel;
  readonly flashes: boolean;
  /** El tutorial de la primera mesa ya se vio (o se saltó). Se puede volver a activar en Opciones. */
  readonly tutorialDone: boolean;
  /** El tutorial de La Cantina ya se vio. */
  readonly shopTutorialDone: boolean;
  /** Tu mesa: lo elegido para el sapo, la mesa y la mira. Solo se ve si está desbloqueado (ver `wornCosmetics`). */
  readonly toadSkin: ToadSkin;
  readonly tableFinish: TableFinish;
  readonly aimTheme: AimTheme;
  /**
   * Desbloqueables que el jugador ya abrió en su ficha (en Desbloqueables o probándolos en Tu mesa). Lo ganado que
   * no está aquí lleva la marca "Nuevo".
   */
  readonly seenUnlocks: readonly UnlockId[];
}

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.35,
  sfxVolume: 0.8,
  pixelScale: 3,
  shake: 'full',
  flashes: true,
  tutorialDone: false,
  shopTutorialDone: false,
  toadSkin: BASE_COSMETICS.toad,
  tableFinish: BASE_COSMETICS.table,
  aimTheme: BASE_COSMETICS.aim,
  seenUnlocks: [],
};

const PIXEL_SETTINGS: readonly PixelSetting[] = [2, 3, 4, 'off'];
const SHAKE_LEVELS: readonly ShakeLevel[] = ['full', 'reduced', 'off'];

const volume = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

/** Valida lo que venga del almacenamiento: cualquier campo raro vuelve a su valor por defecto. */
export const sanitizeSettings = (raw: unknown): GameSettings => {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    musicVolume: volume(source.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: volume(source.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    pixelScale: PIXEL_SETTINGS.includes(source.pixelScale as PixelSetting)
      ? (source.pixelScale as PixelSetting)
      : DEFAULT_SETTINGS.pixelScale,
    shake: SHAKE_LEVELS.includes(source.shake as ShakeLevel) ? (source.shake as ShakeLevel) : DEFAULT_SETTINGS.shake,
    flashes: typeof source.flashes === 'boolean' ? source.flashes : DEFAULT_SETTINGS.flashes,
    tutorialDone: typeof source.tutorialDone === 'boolean' ? source.tutorialDone : DEFAULT_SETTINGS.tutorialDone,
    shopTutorialDone:
      typeof source.shopTutorialDone === 'boolean' ? source.shopTutorialDone : DEFAULT_SETTINGS.shopTutorialDone,
    toadSkin: oneOf(TOAD_SKINS, source.toadSkin, DEFAULT_SETTINGS.toadSkin),
    tableFinish: oneOf(TABLE_FINISHES, source.tableFinish, DEFAULT_SETTINGS.tableFinish),
    aimTheme: oneOf(AIM_THEMES, source.aimTheme, DEFAULT_SETTINGS.aimTheme),
    seenUnlocks: Array.isArray(source.seenUnlocks)
      ? UNLOCK_IDS.filter((id) => (source.seenUnlocks as unknown[]).includes(id))
      : DEFAULT_SETTINGS.seenUnlocks,
  };
};

const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

export interface WornCosmetics {
  readonly toad: ToadSkin;
  readonly table: TableFinish;
  readonly aim: AimTheme;
}

/**
 * Lo que se ve en la mesa: lo elegido, si está disponible; si no, lo de base. Así una preferencia guardada nunca
 * muestra algo que el jugador todavía no ganó (por ejemplo, si borró su progreso).
 */
export const wornCosmetics = (settings: GameSettings, unlocked: readonly Cosmetic[]): WornCosmetics => {
  const has = (cosmetic: Cosmetic): boolean =>
    BASE_COSMETICS[cosmetic.slot] === cosmetic.item ||
    unlocked.some((c) => c.slot === cosmetic.slot && c.item === cosmetic.item);
  return {
    toad: has({ slot: 'toad', item: settings.toadSkin }) ? settings.toadSkin : BASE_COSMETICS.toad,
    table: has({ slot: 'table', item: settings.tableFinish }) ? settings.tableFinish : BASE_COSMETICS.table,
    aim: has({ slot: 'aim', item: settings.aimTheme }) ? settings.aimTheme : BASE_COSMETICS.aim,
  };
};

/** Cuánta sacudida aplicar según la preferencia. El hit-stop y los números se mantienen siempre. */
export const shakeFactor = (level: ShakeLevel): number => (level === 'full' ? 1 : level === 'reduced' ? 0.3 : 0);
