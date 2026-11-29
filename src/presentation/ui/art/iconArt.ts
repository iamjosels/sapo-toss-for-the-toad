import { swatchOf } from '../../../config/cosmetics';
import type { BossId, CharmId, Cosmetic, PieceId, TargetKind } from '../../../domain/types';
import type { UnlockArtDTO } from '../../dto/GameDTO';
import { svgFrom } from './svg';

/**
 * Ilustraciones planas con contorno grueso, como stickers de cantina. Cada cábala tiene su forma reconocible
 * (lenguaje de formas del volumen 2: círculo para lo amable, triángulo para los jefes) y nunca depende solo
 * del color.
 */

const INK = '#15110c';
const C = {
  cream: '#f4eee3',
  yellow: '#ffe14d',
  orange: '#ff8a1f',
  magenta: '#ff2e88',
  cyan: '#19d3c5',
  green: '#2e7a4c',
  greenHi: '#4fae6c',
  bronze: '#a86c2e',
  bronzeHi: '#e7b566',
  wood: '#6b4226',
  terracotta: '#c45a2c',
  skin: '#d99660',
} as const;

const sparkle = (x: number, y: number, r: number, fill: string): string =>
  `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${
    y + r
  } L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="${fill}"/>`;

const wrap = (body: string): string =>
  `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round">${body}</svg>`;

const CHARM_MARKUP: Record<CharmId, string> = {
  toadEye: wrap(`
    <path d="M10 52 Q50 8 90 52 Q50 92 10 52 Z" fill="${C.green}" stroke="${INK}" stroke-width="4"/>
    <path d="M20 52 Q50 22 80 52 Q50 80 20 52 Z" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>
    <circle cx="50" cy="52" r="17" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>
    <rect x="46" y="38" width="8" height="28" rx="4" fill="${INK}"/>
    <circle cx="44" cy="45" r="3.5" fill="#fff"/>
    ${sparkle(84, 18, 9, C.magenta)}${sparkle(16, 82, 7, C.cyan)}`),
  holyCard: wrap(`
    <g transform="rotate(-7 50 50)">
      <rect x="22" y="10" width="56" height="80" rx="5" fill="${C.cream}" stroke="${INK}" stroke-width="4"/>
      <rect x="28" y="16" width="44" height="68" rx="3" fill="none" stroke="${C.bronzeHi}" stroke-width="3"/>
      <circle cx="50" cy="38" r="13" fill="none" stroke="${C.yellow}" stroke-width="4"/>
      <circle cx="50" cy="40" r="8" fill="${C.skin}" stroke="${INK}" stroke-width="2.5"/>
      <path d="M34 78 Q36 52 50 50 Q64 52 66 78 Z" fill="${C.cyan}" stroke="${INK}" stroke-width="2.5"/>
      <path d="M44 58 L56 58 M50 54 L50 70" stroke="${C.cream}" stroke-width="3"/>
    </g>
    ${sparkle(84, 16, 8, C.yellow)}`),
  horseshoe: wrap(`
    <path d="M28 18 C10 50 22 86 50 86 C78 86 90 50 72 18" fill="none" stroke="${INK}" stroke-width="22"
      stroke-linecap="round"/>
    <path d="M28 18 C10 50 22 86 50 86 C78 86 90 50 72 18" fill="none" stroke="${C.bronzeHi}" stroke-width="14"
      stroke-linecap="round"/>
    <path d="M24 46 C24 62 32 74 44 79" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="3"
      stroke-linecap="round"/>
    ${[
      [24, 34],
      [21, 54],
      [30, 72],
      [70, 72],
      [79, 54],
      [76, 34],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${INK}"/>`)
      .join('')}
    ${sparkle(50, 26, 10, C.yellow)}`),
  ekeko: wrap(`
    <path d="M30 34 L50 6 L70 34 Z" fill="${C.magenta}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M36 26 L64 26 M40 18 L60 18" stroke="${C.yellow}" stroke-width="3"/>
    <circle cx="50" cy="42" r="15" fill="${C.skin}" stroke="${INK}" stroke-width="3.5"/>
    <circle cx="44" cy="40" r="2.2" fill="${INK}"/><circle cx="56" cy="40" r="2.2" fill="${INK}"/>
    <path d="M40 48 Q45 44 50 48 Q55 44 60 48" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M30 94 L32 62 Q50 54 68 62 L70 94 Z" fill="${C.orange}" stroke="${INK}" stroke-width="3.5"/>
    <rect x="12" y="62" width="16" height="12" rx="2" fill="${C.greenHi}" stroke="${INK}" stroke-width="2.5"/>
    <rect x="72" y="60" width="16" height="12" rx="2" fill="${C.yellow}" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="20" cy="84" r="7" fill="${C.cyan}" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="80" cy="84" r="7" fill="${C.bronzeHi}" stroke="${INK}" stroke-width="2.5"/>
    <path d="M28 66 L20 62 M72 66 L80 62 M30 80 L22 82 M70 80 L78 82" stroke="${INK}" stroke-width="2"/>`),
  luckyCuy: wrap(`
    <ellipse cx="50" cy="60" rx="36" ry="24" fill="${C.orange}" stroke="${INK}" stroke-width="4"/>
    <path d="M40 40 Q56 36 66 46 Q60 62 42 64 Q30 56 40 40 Z" fill="${C.cream}"/>
    <ellipse cx="50" cy="60" rx="36" ry="24" fill="none" stroke="${INK}" stroke-width="4"/>
    <circle cx="74" cy="44" r="7" fill="${C.terracotta}" stroke="${INK}" stroke-width="3"/>
    <circle cx="80" cy="56" r="3.2" fill="${INK}"/><circle cx="81" cy="55" r="1" fill="#fff"/>
    <circle cx="86" cy="64" r="2.4" fill="${C.magenta}"/>
    <path d="M30 82 L28 90 M44 84 L44 91 M60 84 L60 91 M72 80 L74 88" stroke="${INK}" stroke-width="4"
      stroke-linecap="round"/>
    ${sparkle(18, 22, 10, C.yellow)}${sparkle(36, 12, 6, C.cyan)}`),
  pucaraBull: wrap(`
    <path d="M18 24 Q26 10 36 26" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M18 24 Q26 10 36 26" fill="none" stroke="${C.cream}" stroke-width="4" stroke-linecap="round"/>
    <path d="M64 26 Q74 10 82 24" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M64 26 Q74 10 82 24" fill="none" stroke="${C.cream}" stroke-width="4" stroke-linecap="round"/>
    <rect x="26" y="22" width="48" height="34" rx="14" fill="${C.terracotta}" stroke="${INK}" stroke-width="4"/>
    <rect x="16" y="46" width="68" height="30" rx="10" fill="${C.terracotta}" stroke="${INK}" stroke-width="4"/>
    <rect x="20" y="74" width="12" height="16" fill="${C.terracotta}" stroke="${INK}" stroke-width="3.5"/>
    <rect x="68" y="74" width="12" height="16" fill="${C.terracotta}" stroke="${INK}" stroke-width="3.5"/>
    <circle cx="40" cy="38" r="4.5" fill="${C.cream}" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="60" cy="38" r="4.5" fill="${C.cream}" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="40" cy="38" r="1.6" fill="${INK}"/><circle cx="60" cy="38" r="1.6" fill="${INK}"/>
    <path d="M24 60 L76 60" stroke="${C.cream}" stroke-width="3" stroke-dasharray="4 4"/>
    ${[30, 42, 54, 66].map((x) => `<circle cx="${x}" cy="68" r="2.4" fill="${C.cream}"/>`).join('')}
    <path d="M44 50 Q50 54 56 50" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`),
  // Monedero de la Cobradora: el monedero de cuero con broche, lleno de cobre.
  cobradoraPurse: wrap(`
    <path d="M30 30 Q30 16 50 16 Q70 16 70 30" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
    <path d="M30 30 Q30 16 50 16 Q70 16 70 30" fill="none" stroke="#a39a8a" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 40 Q14 30 26 30 L74 30 Q86 30 86 40 L82 84 Q80 92 70 92 L30 92 Q20 92 18 84 Z"
      fill="${C.magenta}" stroke="${INK}" stroke-width="4"/>
    <path d="M16 46 L84 46" stroke="${INK}" stroke-width="3"/>
    <circle cx="50" cy="46" r="6" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>
    <circle cx="36" cy="70" r="10" fill="${C.bronzeHi}" stroke="${INK}" stroke-width="3"/>
    <circle cx="60" cy="72" r="10" fill="${C.bronzeHi}" stroke="${INK}" stroke-width="3"/>
    <path d="M32 70 L40 70 M56 72 L64 72" stroke="${INK}" stroke-width="2.5"/>
    ${sparkle(82, 18, 9, C.yellow)}`),
  // Tijera de la Tía Rebaja: tijera abierta cortando una etiqueta de precio.
  tiaScissors: wrap(`
    <path d="M44 20 L78 52 L44 84 L18 84 L18 20 Z" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>
    <circle cx="30" cy="52" r="5" fill="#231c14"/>
    <path d="M52 36 L92 66" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M52 36 L92 66" stroke="#d8d2c6" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M52 68 L92 38" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M52 68 L92 38" stroke="#d8d2c6" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="50" cy="32" r="9" fill="none" stroke="${INK}" stroke-width="7"/>
    <circle cx="50" cy="32" r="9" fill="none" stroke="${C.cyan}" stroke-width="3.5"/>
    <circle cx="50" cy="72" r="9" fill="none" stroke="${INK}" stroke-width="7"/>
    <circle cx="50" cy="72" r="9" fill="none" stroke="${C.cyan}" stroke-width="3.5"/>
    <text x="34" y="74" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="18" fill="${INK}">-1</text>`),
  // Llave de Don Cerrojo: la llave grande que abre la boca del sapo.
  cerrojoKey: wrap(`
    <circle cx="32" cy="34" r="20" fill="${C.bronzeHi}" stroke="${INK}" stroke-width="4"/>
    <circle cx="32" cy="34" r="8" fill="#231c14" stroke="${INK}" stroke-width="3"/>
    <path d="M46 48 L86 88" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
    <path d="M46 48 L86 88" stroke="${C.bronzeHi}" stroke-width="6" stroke-linecap="round"/>
    <path d="M70 72 L80 62 M78 80 L88 70" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M70 72 L80 62 M78 80 L88 70" stroke="${C.bronzeHi}" stroke-width="3" stroke-linecap="round"/>
    ${sparkle(76, 22, 11, C.yellow)}${sparkle(14, 74, 7, C.magenta)}`),
};

/** Iconos de lo que no es cábala entre los desbloqueables: la Noche brava y el sapo de oro. */
const UNLOCK_MARKUP = {
  nocheBrava: wrap(`
    <circle cx="50" cy="50" r="40" fill="#231c14" stroke="${C.magenta}" stroke-width="5"/>
    <path d="M60 22 A28 28 0 1 0 72 70 A22 22 0 1 1 60 22 Z" fill="${C.yellow}" stroke="${INK}" stroke-width="3"/>
    ${sparkle(30, 30, 7, C.cream)}${sparkle(70, 40, 5, C.cyan)}
    <path d="M30 80 L50 66 L70 80" fill="none" stroke="${C.magenta}" stroke-width="5" stroke-linecap="round"/>`),
  goldenToad: wrap(`
    <circle cx="50" cy="56" r="34" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="50" cy="64" rx="16" ry="11" fill="#140d07" stroke="${C.orange}" stroke-width="3"/>
    <circle cx="34" cy="36" r="7" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>
    <circle cx="66" cy="36" r="7" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>
    <circle cx="34" cy="37" r="2.5" fill="${INK}"/><circle cx="66" cy="37" r="2.5" fill="${INK}"/>
    ${sparkle(86, 22, 10, C.cream)}${sparkle(14, 30, 7, C.cream)}`),
} as const;

export const unlockArt = (id: keyof typeof UNLOCK_MARKUP, className = ''): SVGSVGElement =>
  svgFrom(UNLOCK_MARKUP[id], classes(className));

/**
 * Objetos de Tu mesa: el sapo con su piel, un pedazo de mesa con su acabado o la mira con sus colores. Cada uno se
 * reconoce por la forma además del color.
 */
export const cosmeticArt = (cosmetic: Cosmetic, className = ''): SVGSVGElement => {
  const { main, deep, accent } = swatchOf(cosmetic);
  if (cosmetic.slot === 'toad') {
    return svgFrom(
      wrap(`
      <ellipse cx="50" cy="88" rx="34" ry="6" fill="#000" opacity="0.35"/>
      <path d="M14 80 Q12 44 50 40 Q88 44 86 80 Z" fill="${main}" stroke="${INK}" stroke-width="4"/>
      <path d="M22 80 Q26 66 36 70 M78 80 Q74 66 64 70" fill="none" stroke="${deep}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="33" cy="36" r="12" fill="${main}" stroke="${INK}" stroke-width="4"/>
      <circle cx="67" cy="36" r="12" fill="${main}" stroke="${INK}" stroke-width="4"/>
      <circle cx="33" cy="35" r="6" fill="${C.cream}" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="67" cy="35" r="6" fill="${C.cream}" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="34" cy="36" r="2.6" fill="${INK}"/><circle cx="68" cy="36" r="2.6" fill="${INK}"/>
      <ellipse cx="50" cy="60" rx="15" ry="10" fill="#140d07" stroke="${C.yellow}" stroke-width="3"/>
      <path d="M24 52 Q30 46 38 48" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
      ${cosmetic.item === 'gold' ? sparkle(86, 20, 9, C.cream) + sparkle(14, 26, 6, C.cream) : ''}`),
      classes(className),
    );
  }
  if (cosmetic.slot === 'table') {
    const chicha = cosmetic.item === 'chicha';
    const rim = chicha
      ? `<path d="M10 34 L50 14 L90 34 L50 54 Z" fill="none" stroke="${deep}" stroke-width="9"/>
         <path d="M10 34 L50 14 L90 34 L50 54 Z" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="7 7"/>`
      : `<path d="M10 34 L50 14 L90 34 L50 54 Z" fill="none" stroke="${deep}" stroke-width="7"/>`;
    return svgFrom(
      wrap(`
      <path d="M10 34 L50 54 L50 86 L10 66 Z" fill="${chicha ? deep : accent}" stroke="${INK}" stroke-width="3"/>
      <path d="M90 34 L50 54 L50 86 L90 66 Z" fill="${chicha ? '#19C2B5' : deep}" stroke="${INK}" stroke-width="3"/>
      ${chicha ? `<path d="M10 50 L50 70 L90 50" fill="none" stroke="${accent}" stroke-width="4"/>` : ''}
      <path d="M10 34 L50 14 L90 34 L50 54 Z" fill="${main}" stroke="${INK}" stroke-width="3"/>
      <path d="M24 27 L64 47 M37 21 L77 41" stroke="${chicha ? '#6B4226' : deep}" stroke-width="1.6" opacity="0.6"/>
      ${rim}
      <ellipse cx="50" cy="34" rx="9" ry="4.5" fill="#0b0806" stroke="${C.orange}" stroke-width="2"/>`),
      classes(className),
    );
  }
  return svgFrom(
    wrap(`
    <circle cx="50" cy="42" r="24" fill="none" stroke="${INK}" stroke-width="11"/>
    <circle cx="50" cy="42" r="24" fill="none" stroke="${main}" stroke-width="5"/>
    <path d="M33 25 L39 31 M67 25 L61 31 M33 59 L39 53 M67 59 L61 53" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M33 25 L39 31 M67 25 L61 31 M33 59 L39 53 M67 59 L61 53" stroke="${main}" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="50" cy="42" r="5.5" fill="${accent}" stroke="${INK}" stroke-width="2.5"/>
    <path d="M40 94 L50 82 L60 94 M40 80 L50 70 L60 80" fill="none" stroke="${INK}" stroke-width="8" stroke-linejoin="miter"/>
    <path d="M40 94 L50 82 L60 94 M40 80 L50 70 L60 80" fill="none" stroke="${main}" stroke-width="3.5" stroke-linejoin="miter"/>`),
    classes(className),
  );
};

/** Íconos del menú principal: el manual, las opciones y la vitrina de desbloqueables. */
const MENU_MARKUP = {
  trophy: wrap(`
    <path d="M31 22 Q12 20 14 35 Q16 48 34 48 M69 22 Q88 20 86 35 Q84 48 66 48" fill="none" stroke="${INK}"
      stroke-width="10" stroke-linecap="round"/>
    <path d="M31 22 Q12 20 14 35 Q16 48 34 48 M69 22 Q88 20 86 35 Q84 48 66 48" fill="none" stroke="${C.orange}"
      stroke-width="4.5" stroke-linecap="round"/>
    <path d="M28 12 L72 12 L70 42 Q67 62 50 64 Q33 62 30 42 Z" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>
    <path d="M36 18 L38 40 Q40 52 48 56" fill="none" stroke="#fff6c8" stroke-width="4" stroke-linecap="round"/>
    <rect x="43" y="62" width="14" height="12" fill="${C.orange}" stroke="${INK}" stroke-width="3.5"/>
    <rect x="28" y="74" width="44" height="14" rx="2" fill="#231c14" stroke="${INK}" stroke-width="4"/>
    <path d="M38 81 L62 81" stroke="${C.magenta}" stroke-width="3.5" stroke-linecap="round"/>
    ${sparkle(58, 32, 8, C.cream)}${sparkle(88, 12, 7, C.magenta)}`),
  book: wrap(`
    <path d="M10 22 Q30 14 50 24 L50 86 Q30 76 10 84 Z" fill="${C.cream}" stroke="${INK}" stroke-width="4"/>
    <path d="M90 22 Q70 14 50 24 L50 86 Q70 76 90 84 Z" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>
    <path d="M20 36 Q30 32 40 36 M20 48 Q30 44 40 48 M20 60 Q30 56 40 60" stroke="${C.orange}" stroke-width="3"
      fill="none" stroke-linecap="round"/>
    <circle cx="70" cy="48" r="11" fill="#140d07" stroke="${C.orange}" stroke-width="3"/>`),
  gear: wrap(`
    <path d="M44 8 L56 8 L58 20 L68 24 L78 16 L86 24 L78 34 L82 44 L94 46 L94 56 L82 58 L78 68 L86 78 L78 86
      L68 78 L58 82 L56 94 L44 94 L42 82 L32 78 L22 86 L14 78 L22 68 L18 58 L6 56 L6 46 L18 44 L22 34 L14 24
      L22 16 L32 24 L42 20 Z" fill="${C.cyan}" stroke="${INK}" stroke-width="4"/>
    <circle cx="50" cy="51" r="15" fill="#231c14" stroke="${INK}" stroke-width="4"/>`),
} as const;

export const menuArt = (id: keyof typeof MENU_MARKUP, className = ''): SVGSVGElement =>
  svgFrom(MENU_MARKUP[id], classes(className));

/** Ilustración de un desbloqueable: su cábala, la luna de la Noche brava o el objeto de Tu mesa. */
export const unlockPicture = (art: UnlockArtDTO, className = ''): SVGSVGElement =>
  art.kind === 'charm'
    ? charmArt(art.charmId, className)
    : art.kind === 'cosmetic'
      ? cosmeticArt(art.cosmetic, className)
      : unlockArt(art.key, className);

/** Candado: algo que todavía no se ganó. */
export const lockArt = (className = ''): SVGSVGElement =>
  svgFrom(
    wrap(`
    <path d="M30 46 L30 32 Q30 12 50 12 Q70 12 70 32 L70 46" fill="none" stroke="${INK}" stroke-width="14"/>
    <path d="M30 46 L30 32 Q30 12 50 12 Q70 12 70 32 L70 46" fill="none" stroke="#d8d2c6" stroke-width="7"/>
    <rect x="18" y="44" width="64" height="46" rx="7" fill="${C.yellow}" stroke="${INK}" stroke-width="5"/>
    <circle cx="50" cy="62" r="7" fill="${INK}"/>
    <path d="M50 64 L50 78" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`),
    classes(className),
  );

const BOSS_MARKUP: Record<BossId, string> = {
  cobradora: wrap(`
    <path d="M50 6 L94 90 L6 90 Z" fill="#231c14" stroke="${C.magenta}" stroke-width="5"/>
    <rect x="22" y="52" width="30" height="30" rx="3" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>
    <path d="M27 60 L47 60 M27 67 L47 67 M27 74 L40 74" stroke="${C.terracotta}" stroke-width="2.5"/>
    <circle cx="64" cy="62" r="15" fill="${C.yellow}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M57 62 L71 62" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <path d="M70 40 L82 30 M82 30 L74 30 M82 30 L82 38" stroke="${C.magenta}" stroke-width="3.5" fill="none"
      stroke-linecap="round"/>`),
  tiaRebaja: wrap(`
    <path d="M50 6 L94 90 L6 90 Z" fill="#231c14" stroke="${C.magenta}" stroke-width="5"/>
    <path d="M28 44 L62 44 L78 62 L62 80 L28 80 Z" fill="${C.yellow}" stroke="${INK}" stroke-width="3.5"/>
    <circle cx="66" cy="62" r="3.5" fill="#231c14"/>
    <text x="44" y="63" text-anchor="middle" dominant-baseline="central" font-family="Anton, Impact, sans-serif"
      font-size="26" fill="${INK}">½</text>`),
  donCerrojo: wrap(`
    <path d="M50 6 L94 90 L6 90 Z" fill="#231c14" stroke="${C.magenta}" stroke-width="5"/>
    <path d="M38 52 L38 42 Q38 30 50 30 Q62 30 62 42 L62 52" fill="none" stroke="#a39a8a" stroke-width="7"/>
    <rect x="30" y="50" width="40" height="32" rx="5" fill="#5b5447" stroke="${INK}" stroke-width="3.5"/>
    <path d="M38 64 Q44 58 50 64 Q56 58 62 64 Q56 70 50 66 Q44 70 38 64 Z" fill="${INK}"/>
    <circle cx="50" cy="74" r="3" fill="${C.yellow}"/>`),
};

/** Iconos de la mini mesa y de las piezas, por si no hay ilustraciones 3D. */
const TARGET_MARKUP: Record<TargetKind | 'goldHole', string> = {
  hole: wrap(`<ellipse cx="50" cy="56" rx="38" ry="26" fill="${C.bronze}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="50" cy="56" rx="28" ry="18" fill="#0b0806"/>`),
  goldHole: wrap(`<ellipse cx="50" cy="56" rx="40" ry="28" fill="${C.yellow}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="50" cy="56" rx="28" ry="18" fill="#0b0806"/>${sparkle(82, 26, 10, C.cream)}`),
  toad: wrap(`<circle cx="50" cy="56" r="34" fill="${C.bronzeHi}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="50" cy="64" rx="16" ry="11" fill="#140d07" stroke="${C.yellow}" stroke-width="3"/>
    <circle cx="34" cy="36" r="7" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>
    <circle cx="66" cy="36" r="7" fill="${C.cream}" stroke="${INK}" stroke-width="3"/>`),
  bridge: wrap(`<path d="M14 82 L14 46 Q50 14 86 46 L86 82 L70 82 L70 54 Q50 36 30 54 L30 82 Z" fill="${C.green}"
    stroke="${INK}" stroke-width="4"/>`),
  butterfly: wrap(`<g stroke="${INK}" stroke-width="4"><rect x="44" y="10" width="12" height="80" fill="${C.green}"/>
    <rect x="10" y="44" width="80" height="12" fill="${C.bronze}"/></g><circle cx="50" cy="50" r="12" fill="#0b0806"
    stroke="${C.bronzeHi}" stroke-width="3"/>`),
  seesaw: wrap(`<ellipse cx="50" cy="66" rx="34" ry="20" fill="#0b0806" stroke="${C.bronze}" stroke-width="4"/>
    <rect x="18" y="30" width="64" height="16" rx="2" fill="${C.wood}" stroke="${INK}" stroke-width="4"
    transform="rotate(-18 50 38)"/>`),
};

const PIECE_TARGET: Record<PieceId, TargetKind | 'goldHole'> = {
  extraHole: 'hole',
  seesaw: 'seesaw',
  goldRing: 'goldHole',
};

const classes = (extra: string): string => (extra ? `icon-art ${extra}` : 'icon-art');

export const charmArt = (id: CharmId, className = ''): SVGSVGElement => svgFrom(CHARM_MARKUP[id], classes(className));
export const bossArt = (id: BossId, className = ''): SVGSVGElement => svgFrom(BOSS_MARKUP[id], classes(className));
export const targetArt = (kind: TargetKind | 'goldHole', className = ''): SVGSVGElement =>
  svgFrom(TARGET_MARKUP[kind], classes(className));
export const pieceArt = (id: PieceId, className = ''): SVGSVGElement =>
  svgFrom(TARGET_MARKUP[PIECE_TARGET[id]], classes(className));
