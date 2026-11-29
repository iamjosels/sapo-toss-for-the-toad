import type { DomainEvent } from '../../domain/events';

/** Salida de eventos de dominio hacia la presentación, el audio y el registro. */
export interface EventPublisherPort {
  publish(events: readonly DomainEvent[]): void;
}
