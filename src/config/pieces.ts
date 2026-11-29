import type { PieceDefinition } from '../domain/config';
import type { PieceId } from '../domain/types';

export type PieceContent = PieceDefinition & {
  readonly id: PieceId;
  readonly name: string;
  readonly description: string;
};

export const PIECES: { readonly [K in PieceId]: PieceContent } = {
  extraHole: {
    id: 'extraHole',
    name: 'Agujero extra',
    description: 'Un agujero de {100} en la casilla libre que elijas. Barato y seguro.',
    price: 3,
    placement: 'freeCell',
    target: { kind: 'hole', value: 100 },
  },
  seesaw: {
    id: 'seesaw',
    name: 'Balancín',
    description: 'Un agujero de {250} con una tapa que sube y baja. Solo entra cuando está abierta.',
    price: 4,
    placement: 'freeCell',
    target: { kind: 'seesaw', value: 250 },
  },
  goldRing: {
    id: 'goldRing',
    name: 'Aro dorado',
    description: 'Se pone sobre un agujero de tu mesa y {duplica} lo que paga.',
    price: 5,
    placement: 'upgrade',
    upgrade: { factor: 2, kinds: ['hole'] },
  },
};
