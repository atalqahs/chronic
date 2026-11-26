import { describe, expect, it } from 'vitest';
import { findConflicts, findCycle, topologicalOrder, wouldCreateCycle } from '@/domain/rules/dependencies';
import { makeItem } from '../../fixtures';

const dep = (itemId: string, lagDays = 0) => ({ itemId, kind: 'finish-start' as const, lagDays });

describe('dependencies', () => {
  const a = makeItem({ id: 'a', date: '2026-01-01' });
  const b = makeItem({ id: 'b', date: '2026-02-01', dependsOn: [dep('a')] });
  const c = makeItem({ id: 'c', date: '2026-03-01', dependsOn: [dep('b')] });

  it('detects that a new dependency would close a cycle (chain a→b→c)', () => {
    expect(wouldCreateCycle([a, b, c], 'a', [dep('c')])).toEqual(['a', 'c', 'b', 'a']);
    expect(wouldCreateCycle([a, b, c], 'c', [dep('a')])).toBeNull();
  });

  it('finds existing cycles and orders acyclic graphs topologically', () => {
    expect(findCycle([a, b, c])).toBeNull();
    const order = topologicalOrder([c, b, a]);
    expect(order.indexOf('a')).toBeLessThan(order.indexOf('b'));
    expect(order.indexOf('b')).toBeLessThan(order.indexOf('c'));
    const cyc = [makeItem({ id: 'x', dependsOn: [dep('y')] }), makeItem({ id: 'y', dependsOn: [dep('x')] })];
    expect(findCycle(cyc)).not.toBeNull();
  });

  it('reports violated, missing and period-aware finish-start constraints', () => {
    const period = makeItem({ id: 'p', kind: 'period', date: '2026-01-01', endDate: '2026-06-30' });
    const early = makeItem({ id: 'e', date: '2026-05-01', dependsOn: [dep('p', 10)] });
    const orphan = makeItem({ id: 'o', dependsOn: [dep('ghost')] });
    const conflicts = findConflicts([period, early, orphan]);
    expect(conflicts).toContainEqual(expect.objectContaining({ kind: 'violation', itemId: 'e', dependsOnId: 'p', requiredDate: '2026-07-10' }));
    expect(conflicts).toContainEqual(expect.objectContaining({ kind: 'missing', itemId: 'o', dependsOnId: 'ghost' }));
  });

  it('supports start-start dependencies', () => {
    const s = makeItem({ id: 's', date: '2026-01-10', dependsOn: [{ itemId: 'a', kind: 'start-start', lagDays: 5 }] });
    expect(findConflicts([a, s])).toEqual([]);
  });
});
