import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS, openDatabase, STORES } from '@/infrastructure/indexeddb/database';
import { createIdbRepository } from '@/infrastructure/indexeddb/idbRepository';
import { makeItem, makeTimeline } from '../fixtures';

describe('IndexedDB schema & migrations', () => {
  it('upgrading to a future version preserves existing user data', async () => {
    const factory = new IDBFactory();
    const v1 = await openDatabase(factory);
    const repo = createIdbRepository(v1);
    const item = makeItem({ id: 'keep-me' });
    await repo.commit({ changes: [{ type: 'timeline', before: null, after: makeTimeline({}) }, { type: 'item', before: null, after: item }], cursor: 0 });
    v1.close();

    // Simulate an app update that ships a v2 migration (adds an index).
    const v2Migrations = [...MIGRATIONS, (_db: IDBDatabase, tx: IDBTransaction) => tx.objectStore(STORES.items).createIndex('date', 'date')];
    const v2 = await openDatabase(factory, { migrations: v2Migrations });
    expect(v2.version).toBe(2);
    const state = await createIdbRepository(v2).load();
    expect(state.document.items['keep-me']).toEqual(item);
  });

  it('skips corrupt records on load instead of crashing, and reports them', async () => {
    const factory = new IDBFactory();
    const db = await openDatabase(factory);
    const tx = db.transaction(STORES.items, 'readwrite');
    tx.objectStore(STORES.items).put({ id: 'bad', title: 42 });
    await new Promise((r) => (tx.oncomplete = r));
    const corrupt: unknown[] = [];
    const state = await createIdbRepository(db, { onCorruptRecord: (_s, id) => corrupt.push(id) }).load();
    expect(state.document.items['bad']).toBeUndefined();
    expect(corrupt).toEqual(['bad']);
  });

  it('aborts the whole transaction when one write fails (atomic commit)', async () => {
    const factory = new IDBFactory();
    const db = await openDatabase(factory);
    const repo = createIdbRepository(db);
    const ok = makeItem({ id: 'ok' });
    const broken = { ...makeItem({ id: 'x' }), id: undefined } as unknown as ReturnType<typeof makeItem>;
    await expect(repo.commit({ changes: [{ type: 'item', before: null, after: ok }, { type: 'item', before: null, after: broken }], cursor: 7 })).rejects.toBeTruthy();
    const state = await repo.load();
    expect(state.document.items['ok']).toBeUndefined();
    expect(state.cursor).toBe(0);
  });
});
