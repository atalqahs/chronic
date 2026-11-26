import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ChronosService } from '@/application/chronosService';
import type { DocumentState } from '@/application/documentStore';
import type { TimelineEngine } from '@/graphics/contract';
import type { PersistenceStatus } from './persistence';
import type { ViewState, ViewStore } from './viewStore';

export interface AppServices {
  readonly service: ChronosService;
  readonly view: ViewStore;
  readonly engine: TimelineEngine;
  readonly persistence: () => Promise<PersistenceStatus>;
}

export const AppContext = createContext<AppServices | null>(null);

export function useApp(): AppServices {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppContext missing — render inside <AppContext.Provider>');
  return ctx;
}

/**
 * Subscribes to a selected slice; re-renders only when the slice changes (Object.is).
 * Selectors must return stable references (select stored values; derive with useMemo).
 */
function useSelector<S, T>(store: { getState(): S; subscribe(fn: () => void): () => void }, selector: (s: S) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}

export const useDocument = <T,>(selector: (s: DocumentState) => T): T => useSelector(useApp().service.store, selector);
export const useView = <T,>(selector: (s: ViewState) => T): T => useSelector(useApp().view, selector);
