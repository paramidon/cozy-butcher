import type { GameEvent, GameEventType } from './types';

export type EventHandler = (event: GameEvent) => void;

export class EventBus {
  private handlers = new Map<GameEventType | '*', EventHandler[]>();
  private queue: GameEvent[] = [];
  private dispatching = false;

  on(type: GameEventType | '*', handler: EventHandler): () => void {
    const list = this.handlers.get(type) ?? [];
    // Copy on write so an unsubscribe during dispatch affects the next event only.
    this.handlers.set(type, [...list, handler]);
    return () => {
      const current = this.handlers.get(type) ?? [];
      this.handlers.set(type, current.filter((h) => h !== handler));
    };
  }

  emit(event: GameEvent): void {
    this.queue.push(event);
    if (this.dispatching) return;
    this.dispatching = true;
    const errors: unknown[] = [];
    try {
      while (this.queue.length > 0) {
        const e = this.queue.shift() as GameEvent;
        const typed = this.handlers.get(e.type) ?? [];
        const any = this.handlers.get('*') ?? [];
        for (const handler of [...typed, ...any]) {
          try {
            handler(e);
          } catch (err) {
            errors.push(err);
          }
        }
      }
    } finally {
      this.dispatching = false;
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) throw new AggregateError(errors, 'Several event handlers failed');
  }
}
