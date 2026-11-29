const SVG_NS = 'http://www.w3.org/2000/svg';

/** Crea un `<svg>` a partir de marcado fijo del juego (nunca de texto del jugador). */
export const svgFrom = (markup: string, className = ''): SVGSVGElement => {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  const svg = template.content.firstElementChild;
  if (!(svg instanceof SVGSVGElement)) throw new Error('El marcado no es un <svg>');
  if (className) svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  return svg;
};

let uid = 0;
/** Id único para `clipPath` y degradados dentro de un SVG en línea. */
export const nextSvgId = (prefix: string): string => `${prefix}-${++uid}`;

export { SVG_NS };
