import type { TargetKind } from '../../../domain/types';
import { h } from '../dom';
import { targetArt } from './iconArt';

/** Ilustraciones que salen de los modelos 3D del juego, con el mismo pixelado. */
export type ArtKey = TargetKind | 'goldHole' | 'table';

/**
 * Puerto de la presentación para las ilustraciones 3D. El adaptador de Three.js las genera una sola vez; si no
 * hay (pruebas sin WebGL), la interfaz usa los iconos planos.
 */
export interface ArtProvider {
  image(key: ArtKey): string | null;
  /** Vista de la mesa base con la posición de cada celda (0 a 1), para el manual. */
  map(): { readonly src: string; readonly cells: readonly { row: number; col: number; x: number; y: number }[] } | null;
}

export const NO_ART: ArtProvider = { image: () => null, map: () => null };

/** Imagen 3D del objetivo o, si no hay, su icono plano. */
export const targetPicture = (
  art: ArtProvider,
  key: ArtKey,
  className = 'art-picture',
): HTMLElement | SVGSVGElement => {
  const src = art.image(key);
  if (src)
    return h('img', { className: `${className} art-picture--pixel`, attrs: { src, alt: '', draggable: 'false' } });
  return targetArt(key === 'table' ? 'hole' : key, className);
};
