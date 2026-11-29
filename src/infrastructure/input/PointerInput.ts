export interface PointerHandlers {
  move(x: number, y: number): void;
  press(x: number, y: number): void;
  release(x: number, y: number): void;
  cancel(): void;
  cycle(direction: 1 | -1): void;
  pause(): void;
  /** true si la mesa está activa: solo entonces Espacio, Tab, Q y E son del juego. */
  playing(): boolean;
}

/**
 * Entrada de mouse, táctil y teclado. Mouse: apuntar, mantener y soltar; rueda o clic derecho cambian de ficha.
 * Teclado: Espacio lanza, Tab o Q/E cambian de ficha, Esc cancela la carga o pausa.
 */
export class PointerInput {
  private readonly disposers: (() => void)[] = [];
  private pressed = false;
  private spaceDown = false;
  private last: [number, number] = [0, 0];

  constructor(element: HTMLElement, handlers: PointerHandlers) {
    const local = (event: PointerEvent): [number, number] => {
      const rect = element.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top];
    };
    this.listen(element, 'pointermove', (event) => {
      this.last = local(event as PointerEvent);
      handlers.move(...this.last);
    });
    this.listen(element, 'pointerdown', (event) => {
      const pointer = event as PointerEvent;
      if (pointer.button === 2) {
        handlers.cycle(1);
        return;
      }
      if (pointer.button !== 0) return;
      element.setPointerCapture?.(pointer.pointerId);
      this.pressed = true;
      handlers.move(...local(pointer));
      handlers.press(...local(pointer));
    });
    this.listen(element, 'pointerup', (event) => {
      if (!this.pressed) return;
      this.pressed = false;
      handlers.release(...local(event as PointerEvent));
    });
    this.listen(element, 'pointercancel', () => {
      this.pressed = false;
      handlers.cancel();
    });
    // Cambiar de ventana (Alt+Tab) a mitad de una carga: el botón nunca se suelta para el juego y la barra quedaba
    // corriendo. Se cancela la carga.
    const abandon = () => {
      if (!this.pressed && !this.spaceDown) return;
      this.pressed = false;
      this.spaceDown = false;
      handlers.cancel();
    };
    this.listen(window, 'blur', abandon);
    this.listen(element, 'lostpointercapture', () => {
      if (this.pressed) abandon();
    });
    this.listen(element, 'contextmenu', (event) => event.preventDefault());
    this.listen(
      element,
      'wheel',
      (event) => {
        event.preventDefault();
        handlers.cycle((event as WheelEvent).deltaY > 0 ? 1 : -1);
      },
      { passive: false },
    );
    this.listen(window, 'keydown', (event) => {
      const keyboard = event as KeyboardEvent;
      const key = keyboard.key.toLowerCase();
      if (key === 'escape') {
        if (this.pressed || this.spaceDown) {
          this.pressed = false;
          this.spaceDown = false;
          handlers.cancel();
        } else {
          handlers.pause();
        }
        return;
      }
      if (!handlers.playing()) return;
      if (key === 'q') handlers.cycle(-1);
      if (key === 'e') handlers.cycle(1);
      if (key === 'tab') {
        keyboard.preventDefault();
        handlers.cycle(keyboard.shiftKey ? -1 : 1);
      }
      if (key === ' ' && !keyboard.repeat && !this.spaceDown) {
        keyboard.preventDefault();
        this.spaceDown = true;
        handlers.press(...this.last);
      }
    });
    this.listen(window, 'keyup', (event) => {
      const keyboard = event as KeyboardEvent;
      if (keyboard.key === ' ' && this.spaceDown) {
        keyboard.preventDefault();
        this.spaceDown = false;
        handlers.release(...this.last);
      }
    });
  }

  dispose(): void {
    for (const dispose of this.disposers.splice(0)) dispose();
  }

  private listen(
    target: EventTarget,
    type: string,
    handler: (event: Event) => void,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, handler, options);
    this.disposers.push(() => target.removeEventListener(type, handler, options));
  }
}
