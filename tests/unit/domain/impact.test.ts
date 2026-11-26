import { describe, expect, it } from 'vitest';
import { simulateShift } from '@/domain/simulation/impact';
import { calendarDate } from '@/domain/time/calendarDate';
import { makeItem } from '../../fixtures';

const dep = (itemId: string, lagDays = 0) => ({ itemId, kind: 'finish-start' as const, lagDays });
const today = calendarDate('2026-01-15');

describe('simulateShift', () => {
  const a = makeItem({ id: 'a', kind: 'period', date: '2026-02-01', endDate: '2026-02-28' });
  const b = makeItem({ id: 'b', date: '2026-03-01', dependsOn: [dep('a', 1)] });
  const c = makeItem({ id: 'c', kind: 'period', date: '2026-03-05', endDate: '2026-03-10', dependsOn: [dep('b', 4)] });
  const unrelated = makeItem({ id: 'u', date: '2026-03-02' });

  it('cascades a delay through a dependency chain preserving durations', () => {
    const r = simulateShift([a, b, c, unrelated], 'a', 10, { today });
    const byId = Object.fromEntries(r.changes.map((x) => [x.itemId, x]));
    expect(byId['a']).toMatchObject({ from: '2026-02-01', to: '2026-02-11', endTo: '2026-03-10', delta: 10, reason: 'direct' });
    expect(byId['b']).toMatchObject({ from: '2026-03-01', to: '2026-03-11', delta: 10, reason: 'dependency' });
    expect(byId['c']).toMatchObject({ to: '2026-03-15', endTo: '2026-03-20' });
    expect(byId['u']).toBeUndefined();
    expect(r.affectedDependencies).toContainEqual({ itemId: 'b', dependsOnId: 'a' });
  });

  it('absorbs delays into slack in push mode', () => {
    const slack = makeItem({ id: 'b', date: '2026-04-01', dependsOn: [dep('a')] });
    const r = simulateShift([a, slack], 'a', 5, { today });
    expect(r.changes.map((x) => x.itemId)).toEqual(['a']);
  });

  it('pulls dependents earlier only in preserve-gaps mode', () => {
    expect(simulateShift([a, b], 'a', -7, { today }).changes.map((x) => x.itemId)).toEqual(['a']);
    const r = simulateShift([a, b], 'a', -7, { today, mode: 'preserve-gaps' });
    expect(r.changes.find((x) => x.itemId === 'b')).toMatchObject({ to: '2026-02-22', delta: -7 });
  });

  it('never moves pinned items (completed / actual date) and reports a conflict instead', () => {
    const done = makeItem({ id: 'b', date: '2026-03-01', status: 'completed', dependsOn: [dep('a', 1)] });
    const r = simulateShift([a, done], 'a', 10, { today });
    expect(r.changes.find((x) => x.itemId === 'b')).toBeUndefined();
    expect(r.conflicts).toContainEqual(expect.objectContaining({ kind: 'pinned', itemId: 'b' }));
  });

  it('does not mutate its inputs', () => {
    const items = [a, b];
    const snapshot = JSON.stringify(items);
    simulateShift(items, 'a', 30, { today });
    expect(JSON.stringify(items)).toBe(snapshot);
  });
});
