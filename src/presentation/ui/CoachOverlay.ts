import { isReadingStep, type TutorialAnchor, type TutorialStep } from '../tutorial/TutorialScript';
import { button, h } from './dom';

export interface AnchorRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface CoachActions {
  next(): void;
  skip(): void;
}

/**
 * El foco del tutorial: oscurece la pantalla menos lo que se explica y muestra un cartel con el paso.
 * No bloquea el mouse: el jugador puede apuntar y lanzar mientras lee.
 */
export class CoachOverlay {
  readonly root: HTMLElement;
  private readonly spot: HTMLElement;
  private readonly bubble: HTMLElement;
  private readonly title: HTMLElement;
  private readonly counter: HTMLElement;
  private readonly text: HTMLElement;
  private readonly nextButton: HTMLButtonElement;
  private anchor: TutorialAnchor = null;
  private placement: TutorialStep['placement'];
  private stepId = '';

  constructor(
    container: HTMLElement,
    actions: CoachActions,
    private readonly resolve: (anchor: Exclude<TutorialAnchor, null>) => AnchorRect | null,
  ) {
    this.spot = h('div', { className: 'coach__spot' });
    this.title = h('strong', { className: 'coach__title' });
    this.counter = h('span', { className: 'coach__counter' });
    this.text = h('p', { className: 'coach__text' });
    this.nextButton = button('Siguiente', () => actions.next());
    const skip = button('Saltar tutorial', () => actions.skip(), 'ghost');
    this.bubble = h(
      'div',
      { className: 'coach__bubble', attrs: { role: 'dialog', 'aria-live': 'polite' } },
      h('div', { className: 'coach__head' }, this.title, this.counter),
      this.text,
      h('div', { className: 'coach__actions' }, this.nextButton, skip),
    );
    this.root = h('div', { className: 'coach', attrs: { hidden: '' } }, this.spot, this.bubble);
    container.appendChild(this.root);
  }

  show(step: TutorialStep, position: number, total: number): void {
    this.root.hidden = false;
    this.anchor = step.anchor;
    this.placement = step.placement;
    if (this.stepId !== step.id) {
      this.stepId = step.id;
      this.bubble.classList.remove('is-new');
      void this.bubble.offsetWidth;
      this.bubble.classList.add('is-new');
    }
    this.root.dataset.step = step.id;
    this.root.dataset.acting = String(!isReadingStep(step));
    this.title.textContent = step.title;
    this.counter.textContent = `${position} / ${total}`;
    this.text.textContent = step.text;
    this.nextButton.hidden = step.until !== 'next';
    this.layout();
  }

  hide(): void {
    this.root.hidden = true;
    this.stepId = '';
  }

  /** El jugador intentó lanzar mientras lee: el botón "Siguiente" llama la atención para que sepa cómo seguir. */
  nudge(): void {
    if (this.root.hidden || this.nextButton.hidden) return;
    this.bubble.classList.remove('is-nudge');
    void this.bubble.offsetWidth;
    this.bubble.classList.add('is-nudge');
  }

  /** Recalcula la posición del foco y del cartel. Llamar en cada cuadro: la cámara y los paneles se mueven. */
  layout(): void {
    if (this.root.hidden) return;
    const rect = this.anchor ? this.resolve(this.anchor) : null;
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    if (!rect) {
      this.spot.classList.add('is-off');
      this.bubble.style.left = `${viewW / 2}px`;
      this.bubble.style.top = `${viewH * 0.32}px`;
      this.bubble.dataset.side = 'center';
      return;
    }
    const pad = 10;
    this.spot.classList.remove('is-off');
    this.spot.style.left = `${rect.left - pad}px`;
    this.spot.style.top = `${rect.top - pad}px`;
    this.spot.style.width = `${rect.width + pad * 2}px`;
    this.spot.style.height = `${rect.height + pad * 2}px`;
    const bubble = this.bubble.getBoundingClientRect();
    if (this.placement === 'beside') {
      const right = rect.left + rect.width + pad + 18;
      const fitsRight = right + bubble.width < viewW - 12;
      const left = fitsRight ? right : Math.max(12, rect.left - pad - 18 - bubble.width);
      this.bubble.dataset.side = fitsRight ? 'right' : 'left';
      this.bubble.style.left = `${left + bubble.width / 2}px`;
      this.bubble.style.top = `${Math.max(12, Math.min(viewH - bubble.height - 12, rect.top + rect.height - bubble.height))}px`;
      return;
    }
    const below = rect.top + rect.height + pad + 16;
    const above = rect.top - pad - 16 - bubble.height;
    const side = below + bubble.height < viewH - 12 ? 'below' : above > 12 ? 'above' : 'center';
    const cx = Math.min(viewW - bubble.width / 2 - 16, Math.max(bubble.width / 2 + 16, rect.left + rect.width / 2));
    this.bubble.dataset.side = side;
    this.bubble.style.left = `${cx}px`;
    this.bubble.style.top = `${side === 'below' ? below : side === 'above' ? above : viewH * 0.32}px`;
  }
}
