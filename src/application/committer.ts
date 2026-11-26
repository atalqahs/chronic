import { applyChangeSet, invertChangeSet, isEmptyChangeSet, type ChangeSet } from '@/domain/changes/changeSet';
import { err, ok, type Result } from '@/shared/result';
import type { DocumentStore } from './documentStore';
import type { ServiceError } from './errors';
import type { Clock, DocumentRepository, HistoryEntry } from './ports';

export const HISTORY_LIMIT = 500;

export interface Committer {
  /** Records a new undoable ChangeSet (pessimistic: memory updates only after storage succeeds). */
  commit(cs: ChangeSet): Promise<Result<void, ServiceError>>;
  undo(): Promise<Result<void, ServiceError>>;
  redo(): Promise<Result<void, ServiceError>>;
}

const storageError = (e: unknown): ServiceError => ({
  code: 'storage', message: e instanceof Error ? e.message : String(e),
});

export function createCommitter(store: DocumentStore, repo: DocumentRepository, clock: Clock): Committer {
  // Serialize writes so rapid interactions can never interleave transactions.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  };

  const fail = (e: ServiceError): Result<void, ServiceError> => {
    if (e.code === 'storage') store.setState((s) => ({ ...s, lastError: e.message }));
    return err(e);
  };

  const commit = (cs: ChangeSet) => serial(async (): Promise<Result<void, ServiceError>> => {
    if (isEmptyChangeSet(cs)) return ok(undefined);
    const state = store.getState();
    const applied = applyChangeSet(state.document, cs);
    if (!applied.ok) return fail({ code: 'stale' });
    const kept = state.history.filter((h) => h.seq <= state.cursor);
    const entry: HistoryEntry = { seq: state.cursor + 1, at: clock.now(), changeSet: cs };
    const all = [...kept, entry];
    const pruned = all.length > HISTORY_LIMIT ? all.slice(all.length - HISTORY_LIMIT) : all;
    try {
      await repo.commit({
        changes: cs.changes, cursor: entry.seq, putHistory: entry,
        deleteHistoryAfter: state.cursor, deleteHistoryBefore: pruned[0]?.seq ?? entry.seq,
      });
    } catch (e) {
      return fail(storageError(e));
    }
    store.setState((s) => ({ ...s, document: applied.value, history: pruned, cursor: entry.seq, lastError: null }));
    return ok(undefined);
  });

  const move = (direction: 'undo' | 'redo') => serial(async (): Promise<Result<void, ServiceError>> => {
    const state = store.getState();
    const index = state.history.findIndex((h) => (direction === 'undo' ? h.seq === state.cursor : h.seq > state.cursor));
    const entry = state.history[index];
    if (!entry) return err({ code: 'nothing-to-undo' });
    const cs = direction === 'undo' ? invertChangeSet(entry.changeSet) : entry.changeSet;
    const applied = applyChangeSet(state.document, cs);
    if (!applied.ok) return fail({ code: 'stale' });
    const cursor = direction === 'undo' ? (state.history[index - 1]?.seq ?? 0) : entry.seq;
    try {
      await repo.commit({ changes: cs.changes, cursor });
    } catch (e) {
      return fail(storageError(e));
    }
    store.setState((s) => ({ ...s, document: applied.value, cursor, lastError: null }));
    return ok(undefined);
  });

  return { commit, undo: () => move('undo'), redo: () => move('redo') };
}
