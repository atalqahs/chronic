import type { ChangeSet, EntityChange } from '@/domain/changes/changeSet';
import type { ChronosDocument } from '@/domain/model/document';
import type { CalendarDate } from '@/domain/time/calendarDate';
import type { Settings } from './settings';

export interface HistoryEntry {
  readonly seq: number;
  readonly at: number;
  readonly changeSet: ChangeSet;
}

export interface PersistedState {
  readonly document: ChronosDocument;
  readonly history: readonly HistoryEntry[];
  /** seq of the last applied history entry (0 = nothing applied). */
  readonly cursor: number;
  readonly settings: Settings | null;
}

/** One atomic write: entity changes + history bookkeeping. Implementations must be all-or-nothing. */
export interface CommitRequest {
  readonly changes: readonly EntityChange[];
  readonly cursor: number;
  readonly putHistory?: HistoryEntry;
  /** Delete history entries with seq > this value (discarded redo branch). */
  readonly deleteHistoryAfter?: number;
  /** Delete history entries with seq < this value (retention limit). */
  readonly deleteHistoryBefore?: number;
}

export interface DocumentRepository {
  load(): Promise<PersistedState>;
  commit(request: CommitRequest): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
}

export interface Clock {
  today(): CalendarDate;
  now(): number;
}

export interface IdGenerator {
  next(): string;
}
