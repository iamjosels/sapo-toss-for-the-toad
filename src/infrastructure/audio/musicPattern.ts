import type { MusicStyle } from '../../config/tables';
import type { RandomSource } from '../../domain/random';

export type Instrument = 'guiro' | 'bass' | 'guitar' | 'kick' | 'timbal' | 'cowbell' | 'conga' | 'organ' | 'whistle';

export interface NoteEvent {
  /** Momento dentro del compás, en tiempos (0 a 4). */
  readonly beat: number;
  readonly instrument: Instrument;
  /** Nota MIDI (sin uso en güiro, bombo y cencerro). En las congas, 0 es el golpe grave y 1 el abierto. */
  readonly note: number;
  readonly velocity: number;
  /** Duración en tiempos. */
  readonly length: number;
}

/** Escala pentatónica menor de La (A C D E G), la base melódica de la chicha. */
export const PENTATONIC_A = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79] as const;

/** Progresión de 8 compases en La menor, con el giro a Mi que usan muchas cumbias andinas. */
export const PROGRESSION = [45, 45, 43, 45, 50, 45, 40, 45] as const;

export const beatSeconds = (bpm: number): number => 60 / bpm;

/** Estilo por defecto: el del primer barrio. */
export const DEFAULT_STYLE: MusicStyle = { bpm: 92, transpose: 0, timbales: false };

/**
 * Genera un compás de cumbia chicha: güiro "largo-corto-corto" en cada tiempo, bajo que alterna raíz y quinta,
 * bombo en 1 y 3 y una guitarra que arpegia la pentatónica con un paseo melódico. Con intensidad alta (mesa del
 * jefe) entran los timbales y la guitarra toca en semicorcheas. El estilo del barrio transporta todo (bajo y
 * guitarra en la misma escala) y puede dejar los timbales siempre. Determinista con la misma fuente aleatoria.
 */
export const chichaBar = (
  barIndex: number,
  intensity: 0 | 1,
  rng: RandomSource,
  style: MusicStyle = DEFAULT_STYLE,
): NoteEvent[] => {
  const events: NoteEvent[] = [];
  const shift = style.transpose;
  const root = (PROGRESSION[barIndex % PROGRESSION.length] as number) + shift;

  for (let beat = 0; beat < 4; beat++) {
    events.push({ beat, instrument: 'guiro', note: 0, velocity: 0.9, length: 0.32 });
    events.push({ beat: beat + 0.5, instrument: 'guiro', note: 0, velocity: 0.55, length: 0.12 });
    events.push({ beat: beat + 0.75, instrument: 'guiro', note: 0, velocity: 0.5, length: 0.12 });
  }

  // Bajo: raíz en 1, quinta en 2, raíz en 3 y quinta con anticipación en 4.
  const bassLine: [number, number][] = [
    [0, root],
    [1, root + 7],
    [2, root],
    [3.5, root + 7],
  ];
  for (const [beat, note] of bassLine) events.push({ beat, instrument: 'bass', note, velocity: 0.85, length: 0.45 });

  events.push({ beat: 0, instrument: 'kick', note: 0, velocity: 0.8, length: 0.2 });
  events.push({ beat: 2, instrument: 'kick', note: 0, velocity: 0.7, length: 0.2 });

  // Guitarra: paseo por la pentatónica, empezando cerca de la raíz del acorde.
  const step = intensity === 1 ? 0.25 : 0.5;
  const scale = PENTATONIC_A.map((note) => note + shift);
  let index = Math.max(
    0,
    scale.findIndex((note) => note % 12 === root % 12),
  );
  if (index < 0) index = 0;
  for (let beat = 0; beat < 4; beat += step) {
    if (rng.next() < (intensity === 1 ? 0.12 : 0.22)) continue;
    const move = Math.floor(rng.next() * 5) - 2;
    index = Math.min(scale.length - 1, Math.max(0, index + move));
    events.push({
      beat,
      instrument: 'guitar',
      note: scale[index] as number,
      velocity: 0.55 + rng.next() * 0.3,
      length: step * 0.8,
    });
  }

  if (intensity === 1 || style.timbales) {
    for (const beat of [1.5, 3.25, 3.5, 3.75]) {
      events.push({ beat, instrument: 'timbal', note: 0, velocity: beat > 3 ? 0.6 + (beat - 3) : 0.7, length: 0.15 });
    }
  }
  return events.sort((a, b) => a.beat - b.beat);
};

export const midiToHz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

// ---------------------------------------------------------------- Noche brava

/**
 * Cadencia andaluza en La menor (La menor, Sol, Fa, Mi), dos compases por acorde: el giro de la cumbia peruana de
 * fiesta, que cae siempre en el Mi mayor y vuelve a empezar.
 */
export const BRAVA_PROGRESSION = [45, 45, 43, 43, 41, 41, 40, 40] as const;

/** Intervalos de cada acorde sobre su raíz: La menor y tres mayores (el Mi mayor trae el sol sostenido). */
const BRAVA_CHORDS: Readonly<Record<number, readonly number[]>> = {
  45: [0, 3, 7],
  43: [0, 4, 7],
  41: [0, 4, 7],
  40: [0, 4, 7],
};

/** La menor armónica: el sol sostenido le da a la guitarra el color de la chicha de fiesta. */
export const HARMONIC_A = [57, 59, 60, 62, 64, 65, 68, 69, 71, 72, 74, 76] as const;

/** Golpes de conga del tumbao: grave (0) y abierto (1). */
const CONGA_TUMBAO: readonly [number, 0 | 1][] = [
  [0.75, 0],
  [1.5, 1],
  [1.75, 1],
  [2.75, 0],
  [3.5, 1],
  [3.75, 1],
];

/**
 * Un compás de cumbia brava, la música de la Noche brava. Frente a la chicha de cantina (`chichaBar`):
 * - bombo en los cuatro tiempos, para bailar;
 * - güiro en semicorcheas y cencerro a contratiempo;
 * - tumbao de congas;
 * - órgano que marca el acorde a contratiempo, como en la cumbia amazónica;
 * - bajo que salta a la octava;
 * - guitarra en La menor armónica, con pregunta (compases pares, corrida) y respuesta (impares, remate corto);
 * - silbato de fiesta cada cuatro compases (cada dos con el jefe) y redoble de timbales al cerrar cada vuelta.
 * Determinista con la misma fuente aleatoria.
 */
export const bravaBar = (
  barIndex: number,
  intensity: 0 | 1,
  rng: RandomSource,
  style: MusicStyle = DEFAULT_STYLE,
): NoteEvent[] => {
  const events: NoteEvent[] = [];
  const shift = style.transpose;
  const degree = BRAVA_PROGRESSION[barIndex % BRAVA_PROGRESSION.length] as number;
  const root = degree + shift;
  const chord = BRAVA_CHORDS[degree] ?? [0, 4, 7];

  for (let beat = 0; beat < 4; beat++) {
    events.push({ beat, instrument: 'guiro', note: 0, velocity: 0.95, length: 0.22 });
    events.push({ beat: beat + 0.25, instrument: 'guiro', note: 0, velocity: 0.4, length: 0.1 });
    events.push({ beat: beat + 0.5, instrument: 'guiro', note: 0, velocity: 0.7, length: 0.18 });
    events.push({ beat: beat + 0.75, instrument: 'guiro', note: 0, velocity: 0.45, length: 0.1 });
    events.push({ beat, instrument: 'kick', note: 0, velocity: beat % 2 === 0 ? 0.85 : 0.7, length: 0.2 });
    events.push({ beat: beat + 0.5, instrument: 'cowbell', note: 0, velocity: beat === 3 ? 0.75 : 0.6, length: 0.15 });
    // Órgano: el acorde a contratiempo, una octava arriba del bajo.
    for (const interval of chord) {
      events.push({ beat: beat + 0.5, instrument: 'organ', note: root + 12 + interval, velocity: 0.55, length: 0.24 });
    }
  }
  for (const [beat, tone] of CONGA_TUMBAO) {
    events.push({ beat, instrument: 'conga', note: tone, velocity: tone === 1 ? 0.75 : 0.85, length: 0.2 });
  }

  // Bajo: raíz, quinta y salto a la octava.
  const bassLine: [number, number][] = [
    [0, root],
    [1, root + 7],
    [1.5, root + 12],
    [2, root],
    [3, root + 7],
    [3.5, root + 12],
  ];
  for (const [beat, note] of bassLine) events.push({ beat, instrument: 'bass', note, velocity: 0.9, length: 0.4 });

  // Guitarra: pregunta y respuesta. En los tiempos fuertes busca una nota del acorde para que la frase se apoye.
  const scale = HARMONIC_A.map((note) => note + shift);
  const chordTones = new Set(chord.map((interval) => (root + interval) % 12));
  const answer = barIndex % 2 === 1;
  const step = intensity === 1 || !answer ? 0.25 : 0.5;
  const end = answer ? 2 : 4;
  let index = Math.max(
    0,
    scale.findIndex((note) => note % 12 === root % 12),
  );
  for (let beat = 0; beat < end; beat += step) {
    if (rng.next() < 0.14) continue;
    const move = Math.floor(rng.next() * 5) - 2;
    index = Math.min(scale.length - 1, Math.max(0, index + move));
    if (beat % 1 === 0) {
      // Tiempo fuerte: la nota del acorde más cercana.
      let best = index;
      for (let d = 0; d <= 2; d++) {
        const up = Math.min(scale.length - 1, index + d);
        const down = Math.max(0, index - d);
        if (chordTones.has((scale[up] as number) % 12)) {
          best = up;
          break;
        }
        if (chordTones.has((scale[down] as number) % 12)) {
          best = down;
          break;
        }
      }
      index = best;
    }
    events.push({
      beat,
      instrument: 'guitar',
      note: scale[index] as number,
      velocity: 0.6 + rng.next() * 0.3,
      length: step * 0.85,
    });
  }

  // Silbato: "¡fiu, fiuuu!" al entrar cada vuelta.
  if (barIndex % (intensity === 1 ? 2 : 4) === 0) {
    events.push({ beat: 0, instrument: 'whistle', note: 0, velocity: 0.8, length: 0.16 });
    events.push({ beat: 0.5, instrument: 'whistle', note: 1, velocity: 0.9, length: 0.36 });
  }
  // Timbales: redoble al cerrar cada cuatro compases; si no, dos golpes de adorno.
  const timbales = barIndex % 4 === 3 ? [3, 3.25, 3.5, 3.75] : [1.75, 3.75];
  for (const beat of timbales) {
    events.push({
      beat,
      instrument: 'timbal',
      note: 0,
      velocity: 0.55 + (beat - 3 > 0 ? beat - 3 : 0) * 0.4,
      length: 0.15,
    });
  }
  return events.sort((a, b) => a.beat - b.beat);
};

/** El patrón que corresponde al estilo: cumbia brava o chicha de cantina. */
export const barFor = (style: MusicStyle): typeof chichaBar => (style.genre === 'brava' ? bravaBar : chichaBar);
