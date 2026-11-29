import type { TextRun } from '../dto/GameDTO';

/** Separa el texto del contenido en partes normales y resaltadas: "{+1}" se resalta. */
export const textRuns = (text: string): TextRun[] =>
  text
    .split(/(\{[^}]+\})/)
    .filter((part) => part.length > 0)
    .map((part) =>
      part.startsWith('{') && part.endsWith('}')
        ? { text: part.slice(1, -1), strong: true }
        : { text: part, strong: false },
    );
