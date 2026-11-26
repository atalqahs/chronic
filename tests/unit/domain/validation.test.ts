import { describe, expect, it } from 'vitest';
import { validateItem } from '@/domain/rules/validation';
import { makeItem } from '../../fixtures';

describe('validateItem', () => {
  it('accepts a well-formed event', () => {
    expect(validateItem(makeItem({})).ok).toBe(true);
  });
  it('requires a non-empty title', () => {
    const r = validateItem(makeItem({ title: '   ' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContainEqual({ field: 'title', code: 'required' });
  });
  it('requires a period to have an end date not before its start', () => {
    expect(validateItem(makeItem({ kind: 'period', endDate: null })).ok).toBe(false);
    expect(validateItem(makeItem({ kind: 'period', date: '2026-05-01', endDate: '2026-04-01' })).ok).toBe(false);
    expect(validateItem(makeItem({ kind: 'period', date: '2026-05-01', endDate: '2026-05-01' })).ok).toBe(true);
  });
  it('forbids end dates on non-periods', () => {
    expect(validateItem(makeItem({ kind: 'event', endDate: '2027-01-01' })).ok).toBe(false);
  });
  it('rejects importance outside 1..5 and self dependency', () => {
    expect(validateItem(makeItem({ importance: 6 as never })).ok).toBe(false);
    const self = makeItem({ id: 'a' });
    expect(validateItem({ ...self, dependsOn: [{ itemId: 'a', kind: 'finish-start', lagDays: 0 }] }).ok).toBe(false);
  });
});
