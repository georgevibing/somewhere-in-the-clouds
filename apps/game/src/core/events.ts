/** A typed publish / subscribe bus for cross-feature messages ("something happened"). */
export type Handler<T> = (payload: T) => void;

export class EventBus<E extends object> {
  private readonly handlers: { [K in keyof E]?: Set<Handler<E[K]>> } = {};

  /** Subscribes; returns the unsubscribe function (call it when the listener is disposed). */
  on<K extends keyof E>(type: K, handler: Handler<E[K]>): () => void {
    const set = this.handlers[type] ?? new Set<Handler<E[K]>>();
    this.handlers[type] = set;
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const set = this.handlers[type];
    if (!set) return;
    // A copy, so a handler may unsubscribe (or subscribe others) while the event is delivered.
    for (const handler of [...set]) handler(payload);
  }
}
