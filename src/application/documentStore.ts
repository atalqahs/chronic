import { emptyDocument, type ChronosDocument } from '@/domain/model/document';
import { createObservable, type Observable } from '@/shared/observable';
import type { HistoryEntry } from './ports';
import { DEFAULT_SETTINGS, type Settings } from './settings';

export type StoreStatus = 'loading' | 'ready' | 'error';

export interface DocumentState {
  readonly status: StoreStatus;
  readonly document: ChronosDocument;
  readonly history: readonly HistoryEntry[];
  readonly cursor: number;
  readonly settings: Settings;
  readonly lastError: string | null;
}

export type DocumentStore = Observable<DocumentState>;

export const createDocumentStore = (): DocumentStore =>
  createObservable<DocumentState>({
    status: 'loading', document: emptyDocument(), history: [], cursor: 0, settings: DEFAULT_SETTINGS, lastError: null,
  });

export const canUndo = (s: DocumentState): boolean => s.history.some((h) => h.seq === s.cursor);
export const canRedo = (s: DocumentState): boolean => s.history.some((h) => h.seq > s.cursor);
