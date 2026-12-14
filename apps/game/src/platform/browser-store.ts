import { type KeyValueStore, memoryStore } from '../core/storage';

/**
 * localStorage with a memory fallback: storage can be missing or throw (private windows, blocked
 * site data, iframes). The game must run without it; it just forgets.
 */
export function browserStore(prefix: string): KeyValueStore {
  const fallback = memoryStore();
  return {
    get(k) {
      try {
        return localStorage.getItem(prefix + k);
      } catch {
        return fallback.get(k);
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(prefix + k, v);
      } catch {
        fallback.set(k, v);
      }
    },
  };
}
