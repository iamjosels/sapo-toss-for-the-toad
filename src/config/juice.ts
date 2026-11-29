/**
 * Tiempos y cantidades del juice. Valores de partida de la figura 9 del volumen 2, a ajustar con playtests.
 * Todos en segundos salvo que se indique otra unidad.
 */
export const JUICE = {
  launchAnticipation: 0.12,
  impactSquash: 0.05,
  impactSquashAmount: 0.55,
  /** Velocidad mínima (m/s) para que un golpe levante polvo y suene. */
  dustMinSpeed: 0.8,
  holeDrop: 0.12,
  lostFade: 0.45,
  floatDuration: 0.5,
  scoreCount: { min: 0.4, max: 0.8 },
  sapo: {
    hitStop: 0.08,
    shakeDuration: 0.15,
    shakeAmplitude: 0.006,
    textDelay: 0.02,
    squashDelay: 0.04,
    squash: 0.78,
    stretch: 1.18,
    stretchDelay: 0.16,
    rainDelay: 0.1,
    rainCount: 32,
    rainDuration: 1.1,
    multiplierDelay: 0.32,
    zoom: 0.55,
    zoomHold: 0.85,
    total: 1.2,
  },
  tableWon: { posterDelay: 0.15, hold: 0.9 },
  bossWarning: { peek: 0.45 },
  touchWobble: 0.25,
  tipFlight: 0.55,
} as const;

/** Colores de los textos flotantes por valor del objetivo (el amarillo se reserva para lo más valioso). */
export const VALUE_COLORS = [
  { min: 0, color: '#F4EEE3' },
  { min: 100, color: '#19D3C5' },
  { min: 150, color: '#FF8A1F' },
  { min: 250, color: '#FFE14D' },
  { min: 400, color: '#FF2E88' },
] as const;

/** Audio: volúmenes iniciales y grito grabado opcional (dejar el archivo en `public/audio/sapo.mp3` y poner su ruta). */
export const AUDIO = {
  volumes: { master: 0.8, music: 0.35, sfx: 0.8 },
  recordedShout: null as string | null,
};
