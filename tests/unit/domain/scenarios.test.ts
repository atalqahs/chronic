import { describe, expect, it } from 'vitest';
import { forkTimeline } from '@/domain/scenarios/fork';
import { diffScenario, compareScenarios } from '@/domain/scenarios/diff';
import { planApply, requiredKeys } from '@/domain/scenarios/apply';
import { applyChangeSet } from '@/domain/changes/changeSet';
import { calendarDate } from '@/domain/time/calendarDate';
import type { ChronosDocument } from '@/domain/model/document';
import { docWith, makeItem, makeTimeline } from '../../fixtures';

const dep = (itemId: string) => ({ itemId, kind: 'finish-start' as const, lagDays: 0 });
let n = 0;
const newId = () => `id-${++n}`;

function withFork(doc: ChronosDocument, name = 'Scenario A') {
  const f = forkTimeline(doc, { baseTimelineId: 'main', name, newId, now: 1 });
  const next = applyChangeSet(doc, f.changeSet);
  if (!next.ok) throw new Error('fork failed');
  return { doc: next.value, scenarioId: f.timelineId };
}

function edit(doc: ChronosDocument, fn: (d: ChronosDocument) => ChronosDocument) {
  return fn(doc);
}

describe('scenarios', () => {
  const a = makeItem({ id: 'a', title: 'A', date: '2026-02-01' });
  const b = makeItem({ id: 'b', title: 'B', date: '2026-03-01', dependsOn: [dep('a')] });
  const base = docWith([a, b]);

  it('forks a copy with originIds and remapped dependencies; base untouched', () => {
    const { doc, scenarioId } = withFork(base);
    const copies = Object.values(doc.items).filter((i) => i.timelineId === scenarioId);
    expect(copies).toHaveLength(2);
    const bCopy = copies.find((i) => i.originId === 'b');
    const aCopy = copies.find((i) => i.originId === 'a');
    expect(bCopy?.dependsOn[0]?.itemId).toBe(aCopy?.id);
    expect(doc.items['a']).toEqual(a);
    expect(doc.timelines[scenarioId]?.kind).toBe('sandbox');
    expect(diffScenario(doc, scenarioId).entries).toEqual([]);
  });

  function scenarioWithChanges() {
    const { doc, scenarioId } = withFork(base);
    const items = Object.values(doc.items).filter((i) => i.timelineId === scenarioId);
    const aCopy = items.find((i) => i.originId === 'a')!;
    const bCopy = items.find((i) => i.originId === 'b')!;
    const added = makeItem({ id: 'new-1', timelineId: scenarioId, title: 'New', date: '2026-04-01', dependsOn: [dep(aCopy.id)] });
    const moved = { ...aCopy, date: calendarDate('2026-02-11') };
    const next = edit(doc, (d) => {
      const itemsNext = { ...d.items, [aCopy.id]: moved, ['new-1']: added };
      delete (itemsNext as Record<string, unknown>)[bCopy.id];
      return { ...d, items: itemsNext };
    });
    return { doc: next, scenarioId, aCopy, bCopy, added };
  }

  it('diffs added, modified (with day delta) and removed items', () => {
    const { doc, scenarioId } = scenarioWithChanges();
    const d = diffScenario(doc, scenarioId);
    expect(d.entries.map((e) => [e.kind, e.key]).sort()).toEqual([
      ['added', 'add:new-1'], ['modified', expect.stringMatching(/^mod:/)], ['removed', 'del:b'],
    ].sort());
    const mod = d.entries.find((e) => e.kind === 'modified');
    expect(mod && mod.kind === 'modified' && mod.dateDelta).toBe(10);
  });

  it('applies everything atomically and leaves an equivalent base', () => {
    const { doc, scenarioId } = scenarioWithChanges();
    const plan = planApply(doc, scenarioId, 'all', { newId, now: 5 });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const applied = applyChangeSet(doc, plan.value.changeSet);
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    const mainItems = Object.values(applied.value.items).filter((i) => i.timelineId === 'main');
    expect(mainItems.map((i) => i.title).sort()).toEqual(['A', 'New']);
    expect(applied.value.items['a']?.date).toBe('2026-02-11');
    const newMain = mainItems.find((i) => i.title === 'New')!;
    expect(newMain.dependsOn[0]?.itemId).toBe('a');
    // Scenario now reflects the base: nothing left to apply.
    expect(diffScenario(applied.value, scenarioId).entries).toEqual([]);
  });

  it('blocks a partial apply whose dependency is missing and computes the closure', () => {
    const { doc, scenarioId } = scenarioWithChanges();
    // Remove 'a' in base would orphan nothing here; instead select only the added item whose dep is
    // the modified copy of 'a' — that is fine (a exists in base). Build a harder case: add X depending on new-1.
    const x = makeItem({ id: 'x', timelineId: scenarioId, title: 'X', date: '2026-05-01', dependsOn: [dep('new-1')] });
    const d2 = { ...doc, items: { ...doc.items, x } };
    const plan = planApply(d2, scenarioId, ['add:x'], { newId, now: 5 });
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.error[0]).toMatchObject({ code: 'missing-dependency', key: 'add:x', requires: 'add:new-1' });
    expect(requiredKeys(d2, scenarioId, ['add:x'])).toEqual(['add:new-1', 'add:x']);
    const ok = planApply(d2, scenarioId, ['add:x', 'add:new-1'], { newId, now: 5 });
    expect(ok.ok).toBe(true);
  });

  it('blocks deleting a base item that other kept base items depend on', () => {
    const { doc, scenarioId } = withFork(base);
    const aCopy = Object.values(doc.items).find((i) => i.timelineId === scenarioId && i.originId === 'a')!;
    const items = { ...doc.items };
    delete (items as Record<string, unknown>)[aCopy.id];
    const d2 = { ...doc, items };
    const plan = planApply(d2, scenarioId, ['del:a'], { newId, now: 5 });
    expect(plan.ok).toBe(false);
    if (!plan.ok) expect(plan.error[0]?.code).toBe('dependents-remain');
  });

  it('compares multiple scenarios of the same base side by side', () => {
    const first = scenarioWithChanges();
    const second = withFork(first.doc, 'Scenario B');
    const rows = compareScenarios(second.doc, [first.scenarioId, second.scenarioId]);
    const rowA = rows.find((r) => r.originId === 'a')!;
    expect(rowA.cells[first.scenarioId]).toMatchObject({ state: 'modified', date: '2026-02-11' });
    expect(rowA.cells[second.scenarioId]).toMatchObject({ state: 'same', date: '2026-02-01' });
    expect(makeTimeline({}).kind).toBe('main');
  });
});
