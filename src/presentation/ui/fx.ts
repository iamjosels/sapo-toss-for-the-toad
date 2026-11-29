import type { Tweener } from '../../shared/Tween';
import { h } from './dom';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Centro de un elemento en coordenadas de pantalla. */
export const centerOf = (element: Element): Point => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

/** Reinicia una animación CSS de una clase (rebote, sacudida…). */
export const replay = (element: Element, className: string): void => {
  element.classList.remove(className);
  void (element as HTMLElement).offsetWidth;
  element.classList.add(className);
};

/**
 * Hace volar un elemento por un arco entre dos puntos de pantalla, con tiempo del juego. El elemento se agrega a
 * `layer` (posición fija) y se quita al llegar.
 */
export const flyArc = (
  tweens: Tweener,
  layer: HTMLElement,
  element: HTMLElement | SVGElement,
  from: Point,
  to: Point,
  options: { duration: number; delay?: number; lift?: number; spin?: number; scaleTo?: number; onArrive?: () => void },
): void => {
  const node = element as HTMLElement;
  node.classList.add('fly');
  node.style.left = `${from.x}px`;
  node.style.top = `${from.y}px`;
  node.style.opacity = '0';
  layer.appendChild(node);
  const lift = options.lift ?? 110;
  tweens.tween({
    from: 0,
    to: 1,
    duration: options.duration,
    delay: options.delay ?? 0,
    easing: 'inOutQuad',
    onUpdate: (t) => {
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * lift;
      const scale = 1 + ((options.scaleTo ?? 1) - 1) * t;
      node.style.opacity = '1';
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      node.style.transform = `translate(-50%, -50%) rotate(${(options.spin ?? 0) * t}deg) scale(${scale})`;
    },
    onComplete: () => {
      node.remove();
      options.onArrive?.();
    },
  });
};

/** Estallido de papelitos de colores desde un punto, con tiempo del juego. */
export const burst = (
  tweens: Tweener,
  layer: HTMLElement,
  at: Point,
  colors: readonly string[],
  count = 14,
  spread = 140,
): void => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.3;
    const distance = spread * (0.55 + ((i * 37) % 10) / 22);
    const bit = h('div', { className: 'confetti' });
    bit.style.background = colors[i % colors.length] ?? '#ffe14d';
    bit.style.left = `${at.x}px`;
    bit.style.top = `${at.y}px`;
    layer.appendChild(bit);
    tweens.tween({
      from: 0,
      to: 1,
      duration: 0.55 + (i % 4) * 0.05,
      easing: 'outCubic',
      onUpdate: (t) => {
        const x = at.x + Math.cos(angle) * distance * t;
        const y = at.y + Math.sin(angle) * distance * t + 120 * t * t;
        bit.style.left = `${x}px`;
        bit.style.top = `${y}px`;
        bit.style.opacity = String(1 - t * t);
        bit.style.transform = `translate(-50%, -50%) rotate(${t * 540 + i * 40}deg)`;
      },
      onComplete: () => bit.remove(),
    });
  }
};

/** Sacudida breve de un elemento, respetando la preferencia de sacudida. */
export const shakeElement = (tweens: Tweener, element: HTMLElement, amplitude: number, duration = 0.25): void => {
  if (amplitude <= 0) return;
  tweens.tween({
    from: 1,
    to: 0,
    duration,
    onUpdate: (decay) => {
      const x = Math.sin(decay * 60) * amplitude * decay;
      const y = Math.cos(decay * 47) * amplitude * 0.6 * decay;
      element.style.translate = decay > 0 ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : '';
    },
    onComplete: () => {
      element.style.translate = '';
    },
  });
};

/** Cuenta un número de `from` a `to` con ticks, con tiempo del juego. */
export const countUp = (
  tweens: Tweener,
  element: HTMLElement,
  from: number,
  to: number,
  duration: number,
  options: {
    delay?: number;
    prefix?: string;
    suffix?: string;
    onTick?: (step: number) => void;
    onDone?: () => void;
  } = {},
): number => {
  let lastStep = -1;
  const format = (value: number) => `${options.prefix ?? ''}${value}${options.suffix ?? ''}`;
  element.textContent = format(from);
  return tweens.tween({
    from,
    to,
    duration,
    delay: options.delay ?? 0,
    easing: 'outCubic',
    onUpdate: (value, progress) => {
      element.textContent = format(Math.round(value));
      const step = Math.floor(progress * 12);
      if (step !== lastStep) {
        lastStep = step;
        options.onTick?.(step);
      }
    },
    onComplete: () => {
      element.textContent = format(to);
      options.onDone?.();
    },
  });
};
