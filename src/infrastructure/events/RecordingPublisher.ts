import type { EventPublisherPort } from '../../application/ports/EventPublisherPort';
import type { DomainEvent, DomainEventType } from '../../domain/events';

/** Guarda los eventos publicados. Útil en pruebas y en el gancho de pruebas e2e. */
export class RecordingPublisher implements EventPublisherPort {
  readonly events: DomainEvent[] = [];

  publish(events: readonly DomainEvent[]): void {
    this.events.push(...events);
  }

  ofType<T extends DomainEventType>(type: T): Extract<DomainEvent, { type: T }>[] {
    return this.events.filter((event): event is Extract<DomainEvent, { type: T }> => event.type === type);
  }

  types(): DomainEventType[] {
    return this.events.map((event) => event.type);
  }

  clear(): void {
    this.events.length = 0;
  }
}
