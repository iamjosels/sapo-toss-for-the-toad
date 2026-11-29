import type { EventPublisherPort } from '../../application/ports/EventPublisherPort';
import type { DomainEvent, DomainEventMap } from '../../domain/events';
import type { EventBus } from '../../shared/EventBus';

/** Publica cada evento de dominio en el bus con su nombre como canal. También lo emite en el canal `*`. */
export class EventBusPublisher implements EventPublisherPort {
  constructor(private readonly bus: EventBus<DomainEventBusMap>) {}

  publish(events: readonly DomainEvent[]): void {
    for (const event of events) {
      this.bus.emit(event.type, event as never);
      this.bus.emit('*', event);
    }
  }
}

export type DomainEventBusMap = DomainEventMap & { '*': DomainEvent };
