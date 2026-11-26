/**
 * IndexedDB schema and migrations (planning/DATA_MODEL.md §4).
 * Rule: migrations are additive and must never drop user data without moving it first.
 */
export const DB_NAME = 'chronos';
export const STORES = { items: 'items', timelines: 'timelines', categories: 'categories', history: 'history', meta: 'meta' } as const;
export const ALL_STORES = Object.values(STORES);

type Migration = (db: IDBDatabase, tx: IDBTransaction) => void;

/** migrations[n] upgrades from version n to n+1. */
export const MIGRATIONS: readonly Migration[] = [
  (db) => {
    const items = db.createObjectStore(STORES.items, { keyPath: 'id' });
    items.createIndex('timelineId', 'timelineId', { unique: false });
    db.createObjectStore(STORES.timelines, { keyPath: 'id' });
    db.createObjectStore(STORES.categories, { keyPath: 'id' });
    db.createObjectStore(STORES.history, { keyPath: 'seq' });
    db.createObjectStore(STORES.meta);
  },
];

export const DB_VERSION = MIGRATIONS.length;

export function openDatabase(
  factory: IDBFactory,
  options: { name?: string; version?: number; migrations?: readonly Migration[]; onVersionChange?: () => void } = {},
): Promise<IDBDatabase> {
  const migrations = options.migrations ?? MIGRATIONS;
  const version = options.version ?? migrations.length;
  return new Promise((resolve, reject) => {
    const request = factory.open(options.name ?? DB_NAME, version);
    request.onupgradeneeded = (event) => {
      const tx = request.transaction;
      if (!tx) return;
      for (let v = event.oldVersion; v < version; v++) migrations[v]?.(request.result, tx);
      tx.objectStore(STORES.meta).put({ version, migratedAt: Date.now() }, 'schema');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        options.onVersionChange?.();
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another open tab'));
  });
}

export const promisify = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });

export const transactionDone = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
  });
