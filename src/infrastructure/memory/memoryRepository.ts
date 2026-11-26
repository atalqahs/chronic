import type { CommitRequest, DocumentRepository, HistoryEntry, PersistedState } from '@/application/ports';
import type { Settings } from '@/application/settings';
import { changeId } from '@/domain/changes/changeSet';
import { emptyDocument, type ChronosDocument } from '@/domain/model/document';

/** In-memory repository: tests, and a degraded mode when IndexedDB is unavailable. */
export function createMemoryRepository(options: { failCommits?: () => boolean } = {}): DocumentRepository & { snapshot(): PersistedState } {
  let document: ChronosDocument = emptyDocument();
  let history: HistoryEntry[] = [];
  let cursor = 0;
  let settings: Settings | null = null;
  const snapshot = (): PersistedState => structuredClone({ document, history, cursor, settings });
  return {
    snapshot,
    load: async () => snapshot(),
    async commit(req: CommitRequest) {
      if (options.failCommits?.()) throw new Error('Simulated storage failure');
      const next = { items: { ...document.items }, timelines: { ...document.timelines }, categories: { ...document.categories } };
      for (const c of req.changes) {
        const bucket: Record<string, unknown> = c.type === 'item' ? next.items : c.type === 'timeline' ? next.timelines : next.categories;
        if (c.after) bucket[c.after.id] = structuredClone(c.after);
        else Reflect.deleteProperty(bucket, changeId(c));
      }
      const { deleteHistoryAfter: after, deleteHistoryBefore: before, putHistory } = req;
      let h = history;
      if (after !== undefined) h = h.filter((e) => e.seq <= after);
      if (putHistory) h = [...h, structuredClone(putHistory)];
      if (before !== undefined) h = h.filter((e) => e.seq >= before);
      document = next as ChronosDocument;
      history = h;
      cursor = req.cursor;
    },
    async saveSettings(s: Settings) {
      settings = { ...s };
    },
  };
}
