import type { MedalId, MedalRules } from '../domain/medals';

export const MEDAL_RULES: MedalRules = {
  sharpshooter: { accuracy: 0.7, minThrows: 10 },
  toadKing: { sapos: 5 },
  chain: { multiplier: 8 },
  cleanTable: { minThrows: 3 },
  fullBag: { coins: 20 },
  shopper: { purchases: 8 },
};

export interface MedalContent {
  readonly id: MedalId;
  readonly name: string;
  readonly description: string;
}

export const MEDALS: { readonly [K in MedalId]: MedalContent } = {
  sharpshooter: { id: 'sharpshooter', name: 'Puntería fina', description: '7 de cada 10 tiros puntuaron' },
  toadKing: { id: 'toadKing', name: 'Rey del Sapo', description: '5 o más "¡SAPO!" en una noche' },
  chain: { id: 'chain', name: 'Cadena de oro', description: 'Llegaste a ×8 en una mesa' },
  comeback: { id: 'comeback', name: 'Remontada', description: 'Ganaste una mesa con el último tiro' },
  cleanTable: { id: 'cleanTable', name: 'Mesa limpia', description: 'Una mesa sin perder una sola moneda' },
  fullBag: { id: 'fullBag', name: 'Bolsa llena', description: 'Terminaste la noche con 20 monedas o más' },
  shopper: { id: 'shopper', name: 'Casero fiel', description: '8 compras o más en La Cantina' },
  cerrojoBroken: { id: 'cerrojoBroken', name: 'Cerrojo roto', description: 'Venciste a Don Cerrojo' },
};

export interface RankContent {
  readonly minScore: number;
  readonly name: string;
}

/** Rangos de la noche por puntaje total, de menor a mayor. */
export const RANKS: readonly RankContent[] = [
  { minScore: 0, name: 'Aprendiz de cantina' },
  { minScore: 2500, name: 'Casero del Rímac' },
  { minScore: 8000, name: 'Tirador de Barrios Altos' },
  { minScore: 20000, name: 'Leyenda de La Victoria' },
  { minScore: 35000, name: 'Rey del Sapo' },
];
