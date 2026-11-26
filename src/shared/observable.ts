export type Listener<T> = (state: T, previous: T) => void;

export interface Observable<T> {
  getState(): T;
  setState(next: T | ((current: T) => T)): void;
  subscribe(listener: Listener<T>): () => void;
}

/**
 * Minimal external store (ADR-005). Compatible with React's useSyncExternalStore and usable
 * from non-React code such as the graphics bridge. Notifies only when the reference changes.
 */
export function createObservable<T>(initial: T): Observable<T> {
  let state = initial;
  const listeners = new Set<Listener<T>>();
  return {
    getState: () => state,
    setState(next) {
      const value = typeof next === 'function' ? (next as (current: T) => T)(state) : next;
      if (Object.is(value, state)) return;
      const previous = state;
      state = value;
      for (const listener of [...listeners]) listener(state, previous);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
