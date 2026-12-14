/**
 * Persistent JSON slots (settings, save game) over a key-value store. The browser's store
 * (src/platform/browser-store.ts) falls back to memory; tests use memoryStore().
 */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

export function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

/** One versioned JSON value; unknown or corrupt data loads as the defaults. */
export class JsonSlot<T extends object> {
  constructor(
    private readonly store: KeyValueStore,
    private readonly key: string,
    private readonly defaults: T,
    private readonly version = 1,
  ) {}

  load(): T {
    const raw = this.store.get(this.key);
    if (!raw) return structuredClone(this.defaults);
    try {
      const parsed = JSON.parse(raw) as { v?: number; data?: Partial<T> };
      if (parsed.v !== this.version) return structuredClone(this.defaults);
      return { ...structuredClone(this.defaults), ...parsed.data };
    } catch {
      return structuredClone(this.defaults);
    }
  }

  save(data: T): void {
    this.store.set(this.key, JSON.stringify({ v: this.version, data }));
  }
}
