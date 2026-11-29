import { button, chichaTitle, h, Overlay } from '../dom';

export interface PauseActions {
  resume(): void;
  options(): void;
  restart(): void;
  quit(): void;
}

export class PauseScreen extends Overlay {
  constructor(container: HTMLElement, actions: PauseActions) {
    super(container, 'screen--pause', 'pause');
    this.fill(
      h(
        'div',
        { className: 'panel panel--menu', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pausa' } },
        chichaTitle('Pausa', 'md'),
        button('Continuar', () => actions.resume()),
        button('Opciones', () => actions.options(), 'ghost'),
        button('Reiniciar partida', () => actions.restart(), 'ghost'),
        button('Salir al título', () => actions.quit(), 'ghost'),
      ),
    );
  }

  /** Lleva el foco al primer botón para poder navegar con teclado. */
  focus(): void {
    this.root.querySelector<HTMLButtonElement>('button')?.focus();
  }
}
