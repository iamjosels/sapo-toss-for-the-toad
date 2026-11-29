export type Handler<P> = (payload: P) => void;
export type Unsubscribe = () => void;
type AnyHandler = (payload: unknown) => void;

/**
 * Bus de eventos tipado. `M` es un mapa de nombre de evento a payload.
 * Un handler que lanza un error no impide que los demás se ejecuten.
 */
export class EventBus<M extends object> {
  private readonly handlers = new Map<keyof M, Set<AnyHandler>>();

  constructor(private readonly onHandlerError: (error: unknown, type: keyof M) => void = defaultErrorReporter) {}

  on<K extends keyof M>(type: K, handler: Handler<M[K]>): Unsubscribe {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const stored = handler as unknown as AnyHandler;
    set.add(stored);
    return () => {
      set.delete(stored);
    };
  }

  once<K extends keyof M>(type: K, handler: Handler<M[K]>): Unsubscribe {
    const unsubscribe = this.on(type, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  emit<K extends keyof M>(type: K, payload: M[K]): void {
    const set = this.handlers.get(type);
    if (!set || set.size === 0) return;
    for (const handler of [...set]) {
      try {
        handler(payload);
      } catch (error) {
        this.onHandlerError(error, type);
      }
    }
  }

  listenerCount<K extends keyof M>(type: K): number {
    return this.handlers.get(type)?.size ?? 0;
  }

  clear(): void {
    this.handlers.clear();
  }
}

const defaultErrorReporter = (error: unknown, type: PropertyKey): void => {
  console.error(`[EventBus] Error en un handler de "${String(type)}"`, error);
};
