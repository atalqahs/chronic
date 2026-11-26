import type { CommitRequest, DocumentRepository, HistoryEntry, PersistedState } from '@/application/ports';
import type { Settings } from '@/application/settings';
import { isHexColor, type Category } from '@/domain/model/category';
import type { TimelineItem } from '@/domain/model/item';
import type { Timeline } from '@/domain/model/timeline';
import { validateItem } from '@/domain/rules/validation';
import { ALL_STORES, promisify, STORES, transactionDone } from './database';

const COLLECTION = { item: STORES.items, timeline: STORES.timelines, category: STORES.categories } as const;

export interface IdbRepositoryOptions {
  /** Reports records that failed validation on load (they are skipped, never deleted). */
  readonly onCorruptRecord?: (store: string, id: unknown) => void;
}

export function createIdbRepository(db: IDBDatabase, options: IdbRepositoryOptions = {}): DocumentRepository {
  return {
    async load(): Promise<PersistedState> {
      const tx = db.transaction(ALL_STORES, 'readonly');
      const [items, timelines, categories, history, cursor, settings] = await Promise.all([
        promisify(tx.objectStore(STORES.items).getAll()) as Promise<TimelineItem[]>,
        promisify(tx.objectStore(STORES.timelines).getAll()) as Promise<Timeline[]>,
        promisify(tx.objectStore(STORES.categories).getAll()) as Promise<Category[]>,
        promisify(tx.objectStore(STORES.history).getAll()) as Promise<HistoryEntry[]>,
        promisify(tx.objectStore(STORES.meta).get('historyCursor')) as Promise<number | undefined>,
        promisify(tx.objectStore(STORES.meta).get('settings')) as Promise<Settings | undefined>,
      ]);
      const validItems = items.filter((i) => {
        const ok = validateItem(i).ok;
        if (!ok) options.onCorruptRecord?.(STORES.items, i?.id);
        return ok;
      });
      const validCategories = categories.filter((c) => isHexColor(c.color));
      return {
        document: {
          items: Object.fromEntries(validItems.map((i) => [i.id, i])),
          timelines: Object.fromEntries(timelines.map((t) => [t.id, t])),
          categories: Object.fromEntries(validCategories.map((c) => [c.id, c])),
        },
        history: history.sort((a, b) => a.seq - b.seq),
        cursor: cursor ?? 0,
        settings: settings ?? null,
      };
    },

    /** One readwrite transaction across all stores: entities + history + cursor commit or abort together. */
    async commit(req: CommitRequest): Promise<void> {
      const tx = db.transaction(ALL_STORES, 'readwrite');
      const done = transactionDone(tx);
      try {
        for (const c of req.changes) {
          const store = tx.objectStore(COLLECTION[c.type]);
          if (c.after) store.put(c.after);
          else store.delete((c.before as { id: string }).id);
        }
        const history = tx.objectStore(STORES.history);
        if (req.deleteHistoryAfter !== undefined) history.delete(IDBKeyRange.lowerBound(req.deleteHistoryAfter, true));
        if (req.putHistory) history.put(req.putHistory);
        if (req.deleteHistoryBefore !== undefined && req.deleteHistoryBefore > 0)
          history.delete(IDBKeyRange.upperBound(req.deleteHistoryBefore, true));
        tx.objectStore(STORES.meta).put(req.cursor, 'historyCursor');
      } catch (e) {
        tx.abort();
        await done.catch(() => undefined);
        throw e;
      }
      await done;
    },

    async saveSettings(settings: Settings): Promise<void> {
      const tx = db.transaction(STORES.meta, 'readwrite');
      tx.objectStore(STORES.meta).put(settings, 'settings');
      await transactionDone(tx);
    },
  };
}
