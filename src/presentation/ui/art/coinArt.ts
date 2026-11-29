import { COINS } from '../../../config/coins';
import { COIN_LOOK } from '../../../config/scene';
import type { CoinType } from '../../../domain/types';
import { nextSvgId, svgFrom } from './svg';

/** Oscurece un color hex para el canto de la moneda. */
const shade = (hex: string, amount: number): string => {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => Math.max(0, Math.round(((value >> shift) & 255) * (1 - amount)));
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
};

/**
 * Moneda dibujada en SVG: canto con grosor, borde estriado, cara con anillo, símbolo y un brillo que la cruza.
 * Se ve igual a cualquier tamaño; el tamaño lo pone el CSS con `--coin-size`.
 */
export const coinArt = (type: CoinType, options: { glint?: boolean; className?: string } = {}): SVGSVGElement => {
  const look = COIN_LOOK[type];
  const clip = nextSvgId('coin-face');
  const shine = nextSvgId('coin-shine');
  const edge = shade(look.rim, 0.45);
  const reeds = shade(look.rim, 0.25);
  const symbol = COINS[type].symbol;
  const fontSize = symbol.length > 1 ? 30 : 38;
  const svg = svgFrom(
    `<svg viewBox="0 0 100 104" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="${clip}"><circle cx="50" cy="50" r="44"/></clipPath>
        <linearGradient id="${shine}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/>
          <stop offset="0.5" stop-color="#fff" stop-opacity="0.75"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="56" rx="45" ry="44" fill="${edge}"/>
      <circle cx="50" cy="50" r="45" fill="${look.rim}" stroke="#15110c" stroke-width="2.5"/>
      <circle cx="50" cy="50" r="41.5" fill="none" stroke="${reeds}" stroke-width="3.2" stroke-dasharray="1.6 2.2"/>
      <circle cx="50" cy="50" r="36" fill="${look.face}"/>
      <circle cx="50" cy="50" r="30.5" fill="none" stroke="${look.rim}" stroke-width="2" opacity="0.6"/>
      <text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="Anton, Impact, sans-serif"
        font-size="${fontSize}" fill="${look.ink}" letter-spacing="-0.5">${symbol}</text>
      <path d="M22 38 A30 30 0 0 1 44 18" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="4"
        stroke-linecap="round"/>
      <g clip-path="url(#${clip})"><rect class="coin-art__glint" x="-60" y="-10" width="28" height="130"
        fill="url(#${shine})" transform="rotate(20 50 50)"/></g>
    </svg>`,
    `coin-art${options.glint === false ? '' : ' coin-art--glint'}${options.className ? ` ${options.className}` : ''}`,
  );
  svg.dataset.coin = type;
  return svg;
};
