import { describe, expect, it, vi } from 'vitest';
import { createObservable } from '@/shared/observable';

describe('createObservable', () => {
  it('notifies subscribers with next and previous state', () => {
    const store = createObservable({ n: 1 });
    const fn = vi.fn();
    store.subscribe(fn);
    store.setState((s) => ({ n: s.n + 1 }));
    expect(fn).toHaveBeenCalledWith({ n: 2 }, { n: 1 });
  });
  it('does not notify when the reference is unchanged', () => {
    const state = { n: 1 };
    const store = createObservable(state);
    const fn = vi.fn();
    store.subscribe(fn);
    store.setState(state);
    expect(fn).not.toHaveBeenCalled();
  });
  it('unsubscribes', () => {
    const store = createObservable(0);
    const fn = vi.fn();
    const off = store.subscribe(fn);
    off();
    store.setState(1);
    expect(fn).not.toHaveBeenCalled();
  });
});
