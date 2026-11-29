import type { BarrioCardDTO } from '../dto/GameDTO';
import { h } from './dom';

/** Cuánto se queda cerrada la cortina cuando anuncia un barrio nuevo. */
export const BARRIO_CARD_SECONDS = 2;

/**
 * Las franjas son las mismas cuatro de la marca (título, letrero de La Cantina). Todas tienen que ser de color vivo:
 * una franja oscura sobre la escena de noche parece un hueco, como si la cortina no hubiera bajado entera.
 */
export const CURTAIN_BANDS = ['magenta', 'orange', 'yellow', 'cyan'] as const;

/**
 * Cortina de franjas chicha entre pantallas. Cubre, cambia la pantalla por debajo y se retira. La duración es
 * corta a propósito (0.6 s en total) y no usa destellos. Al empezar un barrio, la cortina se queda un momento con
 * la tarjeta del barrio: nombre, hora de la noche y una línea de ambiente.
 */
export class Curtain {
  private readonly root: HTMLElement;
  private readonly card: HTMLElement;
  private pending: (() => void) | null = null;
  private timer = 0;

  constructor(container: HTMLElement) {
    this.root = h(
      'div',
      { className: 'curtain', attrs: { 'aria-hidden': 'true' } },
      ...CURTAIN_BANDS.map((color, i) => {
        const band = h('span', { className: `curtain__band curtain__band--${color}` });
        band.style.setProperty('--i', String(i));
        return band;
      }),
    );
    this.card = h('div', { className: 'curtain__card' });
    this.root.appendChild(this.card);
    container.appendChild(this.root);
  }

  get running(): boolean {
    return this.pending !== null || this.root.classList.contains('is-out');
  }

  /** Cubre la pantalla, ejecuta `swap` con la pantalla tapada y descubre. Con `card`, anuncia el barrio. */
  play(swap: () => void, cover = 0.32, card: BarrioCardDTO | null = null): void {
    if (this.pending) this.finish();
    this.pending = swap;
    // La cortina conserva su ropa toda la transición: de fiesta si se entra a la Noche brava o se viaja dentro de
    // ella, aunque la pantalla de abajo cambie a mitad de camino.
    this.root.dataset.stakes = card?.brava || document.body.dataset.stakes === 'brava' ? 'brava' : 'normal';
    this.showCard(card);
    if (card) cover = Math.max(cover, BARRIO_CARD_SECONDS);
    this.root.classList.remove('is-out');
    this.root.classList.add('is-in');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.finish(), cover * 1000);
  }

  /** Termina de inmediato (por ejemplo, si el juego necesita la pantalla ya). */
  finish(): void {
    window.clearTimeout(this.timer);
    const swap = this.pending;
    this.pending = null;
    swap?.();
    this.root.classList.remove('is-in');
    this.root.classList.add('is-out');
    this.timer = window.setTimeout(() => {
      this.root.classList.remove('is-out');
      this.showCard(null);
    }, 420);
  }

  private showCard(card: BarrioCardDTO | null): void {
    this.root.classList.toggle('has-card', card !== null);
    this.root.dataset.barrio = card ? String(card.number) : '';
    if (!card) {
      this.card.replaceChildren();
      return;
    }
    this.card.style.setProperty('--card-accent', card.accent);
    this.card.replaceChildren(
      h('div', { className: 'curtain__kicker', text: card.kicker }),
      h('div', { className: 'curtain__name chicha', text: card.name }),
      h('div', { className: 'curtain__time', text: card.time }),
      h('div', { className: 'curtain__tagline', text: card.tagline }),
    );
  }
}
