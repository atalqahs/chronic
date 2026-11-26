import { describe, expect, it } from 'vitest';
import { canRedo, canUndo } from '@/application/documentStore';
import { itemsOf } from '@/domain/model/document';
import { createMemoryRepository } from '@/infrastructure/memory/memoryRepository';
import { draft, fakeClock, makeService, openFresh, seqIds } from './helpers';

const unwrap = <T>(r: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.value;
};

describe('ChronosService + IndexedDB', () => {
  it('seeds the main timeline and categories exactly once', async () => {
    const { factory, repo } = await openFresh();
    const s = await makeService(repo);
    expect(s.store.getState().document.timelines['main']?.name).toBe('Main');
    expect(Object.keys(s.store.getState().document.categories)).toHaveLength(2);
    const { repo: repo2 } = await openFresh(factory);
    const s2 = await makeService(repo2, fakeClock(), seqIds());
    expect(Object.keys(s2.store.getState().document.categories)).toHaveLength(2);
  });

  it('creates, updates and deletes past, future and same-day events; survives reopening', async () => {
    const { factory, repo } = await openFresh();
    const s = await makeService(repo);
    const past = unwrap(await s.items.create('main', draft({ title: 'Past', date: '2001-03-04', status: 'completed' })));
    const future = unwrap(await s.items.create('main', draft({ title: 'Future', date: '2040-01-01' })));
    unwrap(await s.items.create('main', draft({ title: 'Today', date: '2026-11-26' })));
    unwrap(await s.items.update(future, { title: 'Future!' }));
    unwrap(await s.items.remove(past));

    const { repo: reopened } = await openFresh(factory);
    const s2 = await makeService(reopened);
    const titles = itemsOf(s2.store.getState().document, 'main').map((i) => i.title).sort();
    expect(titles).toEqual(['Future!', 'Today']);
  });

  it('rejects invalid items and dependency cycles without writing', async () => {
    const s = await makeService(createMemoryRepository());
    expect((await s.items.create('main', draft({ title: '' }))).ok).toBe(false);
    const a = unwrap(await s.items.create('main', draft({ title: 'A' })));
    const b = unwrap(await s.items.create('main', draft({ title: 'B', dependsOn: [{ itemId: a, kind: 'finish-start', lagDays: 0 }] })));
    const r = await s.items.update(a, { dependsOn: [{ itemId: b, kind: 'finish-start', lagDays: 0 }] });
    expect(r.ok === false && r.error.code).toBe('cycle');
  });

  it('undo/redo history persists across reopening and covers deletes', async () => {
    const { factory, repo } = await openFresh();
    const s = await makeService(repo);
    const id = unwrap(await s.items.create('main', draft({ title: 'X' })));
    unwrap(await s.items.remove(id));
    expect(s.store.getState().document.items[id]).toBeUndefined();

    const { repo: reopened } = await openFresh(factory);
    const s2 = await makeService(reopened);
    expect(canUndo(s2.store.getState())).toBe(true);
    unwrap(await s2.history.undo());
    expect(s2.store.getState().document.items[id]?.title).toBe('X');
    unwrap(await s2.history.redo());
    expect(s2.store.getState().document.items[id]).toBeUndefined();
    unwrap(await s2.history.undo());

    const { repo: again } = await openFresh(factory);
    const s3 = await makeService(again);
    expect(s3.store.getState().document.items[id]?.title).toBe('X');
    expect(canRedo(s3.store.getState())).toBe(true);
    // A new action discards the redo branch.
    unwrap(await s3.items.create('main', draft({ title: 'Y' })));
    expect(canRedo(s3.store.getState())).toBe(false);
  });

  it('keeps memory unchanged and reports an error when storage fails', async () => {
    let fail = false;
    const s = await makeService(createMemoryRepository({ failCommits: () => fail }));
    fail = true;
    const before = s.store.getState().document;
    const r = await s.items.create('main', draft({ title: 'Lost?' }));
    expect(r.ok === false && r.error.code).toBe('storage');
    expect(s.store.getState().document).toBe(before);
    expect(s.store.getState().lastError).toMatch(/storage failure/);
  });

  it('deleting a category keeps its items; deleting an item cascades its sub-timeline and unlinks dependents', async () => {
    const s = await makeService(createMemoryRepository());
    const cat = Object.values(s.store.getState().document.categories)[0]!.id;
    const project = unwrap(await s.items.create('main', draft({ title: 'Project', kind: 'milestone', categoryId: cat })));
    const next = unwrap(await s.items.create('main', draft({ title: 'Next', dependsOn: [{ itemId: project, kind: 'finish-start', lagDays: 0 }] })));
    const sub = unwrap(await s.timelines.createSub(project, 'Project details'));
    unwrap(await s.items.create(sub, draft({ title: 'Detail' })));
    unwrap(await s.categories.remove(cat));
    expect(s.store.getState().document.items[project]?.categoryId).toBeNull();

    unwrap(await s.items.remove(project));
    const doc = s.store.getState().document;
    expect(doc.timelines[sub]).toBeUndefined();
    expect(itemsOf(doc, sub)).toHaveLength(0);
    expect(doc.items[next]?.dependsOn).toEqual([]);
    unwrap(await s.history.undo());
    expect(itemsOf(s.store.getState().document, sub)).toHaveLength(1);
  });

  it('scenario edits never touch the main timeline until applied; apply is one undoable step', async () => {
    const { factory, repo } = await openFresh();
    const s = await makeService(repo);
    const a = unwrap(await s.items.create('main', draft({ title: 'A', date: '2027-01-01' })));
    const mainBefore = itemsOf(s.store.getState().document, 'main');
    const scenario = unwrap(await s.timelines.createSandbox('main', 'Scenario A', true));
    const copy = itemsOf(s.store.getState().document, scenario)[0]!;
    unwrap(await s.items.update(copy.id, { date: copy.date.replace('2027', '2028') as typeof copy.date }));
    unwrap(await s.items.create(scenario, draft({ title: 'Only in A' })));
    expect(itemsOf(s.store.getState().document, 'main')).toEqual(mainBefore);

    const preview = s.scenarios.preview(scenario, 'all');
    expect(preview.ok && preview.value.entries).toHaveLength(2);
    expect(itemsOf(s.store.getState().document, 'main')).toEqual(mainBefore);

    unwrap(await s.scenarios.apply(scenario, 'all'));
    expect(s.store.getState().document.items[a]?.date).toBe('2028-01-01');
    expect(itemsOf(s.store.getState().document, 'main')).toHaveLength(2);

    const { repo: reopened } = await openFresh(factory);
    const s2 = await makeService(reopened);
    unwrap(await s2.history.undo());
    expect(itemsOf(s2.store.getState().document, 'main')).toEqual(mainBefore);
  });

  it('partial apply adds only the selected change', async () => {
    const s = await makeService(createMemoryRepository());
    unwrap(await s.items.create('main', draft({ title: 'A' })));
    const scenario = unwrap(await s.timelines.createSandbox('main', 'B', true));
    unwrap(await s.items.create(scenario, draft({ title: 'One' })));
    unwrap(await s.items.create(scenario, draft({ title: 'Two' })));
    const keys = s.scenarios.diff(scenario).entries.filter((e) => e.kind === 'added' && e.item.title === 'Two').map((e) => e.key);
    unwrap(await s.scenarios.apply(scenario, keys));
    expect(itemsOf(s.store.getState().document, 'main').map((i) => i.title).sort()).toEqual(['A', 'Two']);
  });

  it('simulation never writes; committing it is explicit and undoable', async () => {
    const s = await makeService(createMemoryRepository());
    const a = unwrap(await s.items.create('main', draft({ title: 'A', date: '2027-01-01' })));
    const b = unwrap(await s.items.create('main', draft({ title: 'B', date: '2027-01-02', dependsOn: [{ itemId: a, kind: 'finish-start', lagDays: 1 }] })));
    const doc = s.store.getState().document;
    const sim = s.simulation.simulate(a, 30, 'push');
    expect(sim?.changes.map((c) => c.itemId).sort()).toEqual([a, b].sort());
    expect(s.store.getState().document).toBe(doc);
    unwrap(await s.simulation.commit(a, 30, 'push'));
    expect(s.store.getState().document.items[b]?.date).toBe('2027-02-01');
    unwrap(await s.history.undo());
    expect(s.store.getState().document.items[b]?.date).toBe('2027-01-02');
  });

  it('persists settings', async () => {
    const { factory, repo } = await openFresh();
    const s = await makeService(repo);
    unwrap(await s.settings.update({ quality: 'low', ambientMotion: false }));
    const { repo: reopened } = await openFresh(factory);
    const s2 = await makeService(reopened);
    expect(s2.store.getState().settings).toMatchObject({ quality: 'low', ambientMotion: false });
  });
});
