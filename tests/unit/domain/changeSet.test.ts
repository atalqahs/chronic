import { describe, expect, it } from 'vitest';
import { applyChangeSet, invertChangeSet, type ChangeSet } from '@/domain/changes/changeSet';
import { docWith, makeItem } from '../../fixtures';

const label = { action: 'item.update' } as const;

describe('ChangeSet', () => {
  const a = makeItem({ id: 'a', title: 'A' });
  const a2 = { ...a, title: 'A2' };
  const doc = docWith([a]);

  it('applies create, update and delete', () => {
    const b = makeItem({ id: 'b' });
    const cs: ChangeSet = { label, changes: [
      { type: 'item', before: null, after: b },
      { type: 'item', before: a, after: a2 },
    ] };
    const r = applyChangeSet(doc, cs);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.items['a']?.title).toBe('A2');
    expect(r.value.items['b']).toEqual(b);
    const del = applyChangeSet(r.value, { label, changes: [{ type: 'item', before: b, after: null }] });
    expect(del.ok && del.value.items['b']).toBeFalsy();
  });

  it('does not mutate the input document', () => {
    applyChangeSet(doc, { label, changes: [{ type: 'item', before: a, after: a2 }] });
    expect(doc.items['a']?.title).toBe('A');
  });

  it('rejects stale changes atomically', () => {
    const stale: ChangeSet = { label, changes: [
      { type: 'item', before: null, after: makeItem({ id: 'c' }) },
      { type: 'item', before: { ...a, title: 'other' }, after: a2 },
    ] };
    const r = applyChangeSet(doc, stale);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.entityId).toBe('a');
  });

  it('inverts so that apply(invert(cs)) restores the original document', () => {
    const cs: ChangeSet = { label, changes: [
      { type: 'item', before: a, after: a2 },
      { type: 'item', before: null, after: makeItem({ id: 'n' }) },
    ] };
    const forward = applyChangeSet(doc, cs);
    if (!forward.ok) throw new Error('forward failed');
    const back = applyChangeSet(forward.value, invertChangeSet(cs));
    expect(back.ok && back.value).toEqual(doc);
  });
});
