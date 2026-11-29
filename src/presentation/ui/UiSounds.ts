/** Sonidos que piden las pantallas. Los implementa el motor de audio; en pruebas, el silencio. */
export interface UiSounds {
  coinDrop(step: number): void;
  register(): void;
  deal(): void;
  stamp(): void;
  swoosh(): void;
  tick(step: number): void;
  error(): void;
  buy(): void;
  fanfare(): void;
}

export const SILENT_SOUNDS: UiSounds = {
  coinDrop: () => undefined,
  register: () => undefined,
  deal: () => undefined,
  stamp: () => undefined,
  swoosh: () => undefined,
  tick: () => undefined,
  error: () => undefined,
  buy: () => undefined,
  fanfare: () => undefined,
};

/** Preferencias que afectan a las animaciones de las pantallas. */
export interface MotionSettings {
  /** 1 = sacudida completa, 0.3 = reducida, 0 = sin sacudida. */
  readonly shake: number;
  readonly flashes: boolean;
}
