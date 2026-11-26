import { err, ok, type Result } from '@/shared/result';
import type { ChangeSet, EntityChange } from '../changes/changeSet';
import { itemsOf, subTimelineOf, type ChronosDocument } from '../model/document';
import type { Dependency, ItemId, TimelineItem } from '../model/item';
import type { TimelineId } from '../model/timeline';
import { findCycle, isPinned } from '../rules/dependencies';
import { validateItem, type ValidationIssue } from '../rules/validation';
import type { CalendarDate } from '../time/calendarDate';
import { COMPARED_FIELDS, diffScenario, type ChangeKey, type DiffEntry } from './diff';

export type ApplyBlocker =
  | { readonly code: 'missing-dependency'; readonly key: ChangeKey; readonly requires: ChangeKey }
  | { readonly code: 'dependents-remain'; readonly key: ChangeKey; readonly dependentIds: readonly ItemId[]; readonly requires: readonly ChangeKey[] }
  | { readonly code: 'anchors-subtimeline'; readonly key: ChangeKey }
  | { readonly code: 'cycle'; readonly path: readonly ItemId[] }
  | { readonly code: 'invalid'; readonly key: ChangeKey; readonly issues: readonly ValidationIssue[] }
  | { readonly code: 'no-base' }
  | { readonly code: 'nothing-selected' };

export interface ApplyWarning { readonly code: 'pinned-change'; readonly key: ChangeKey; readonly itemId: ItemId }

export interface ApplyPlan {
  readonly changeSet: ChangeSet;
  readonly entries: readonly DiffEntry[];
  readonly warnings: readonly ApplyWarning[];
}

export interface ApplyOptions { readonly newId: () => string; readonly now: number; readonly today?: CalendarDate }

/**
 * Builds the single atomic ChangeSet that applies (all or a selection of) a scenario's changes
 * to its base timeline. Refuses — instead of guessing — when the selection would leave missing
 * dependencies, orphaned dependents, sub-timelines without an anchor, or cycles.
 */
export function planApply(
  doc: ChronosDocument, scenarioId: TimelineId, selection: 'all' | readonly ChangeKey[], opts: ApplyOptions,
): Result<ApplyPlan, ApplyBlocker[]> {
  const diff = diffScenario(doc, scenarioId);
  const baseId = diff.baseTimelineId;
  if (!baseId || !doc.timelines[baseId]) return err([{ code: 'no-base' }]);
  const entries = selection === 'all' ? diff.entries : diff.entries.filter((e) => selection.includes(e.key));
  if (entries.length === 0) return err([{ code: 'nothing-selected' }]);

  const scenarioItems = new Map(itemsOf(doc, scenarioId).map((i) => [i.id, i]));
  const baseItems = new Map(itemsOf(doc, baseId).map((i) => [i.id, i]));
  const removed = new Set(entries.flatMap((e) => (e.kind === 'removed' ? [e.base.id] : [])));
  const addedIds = new Map(entries.flatMap((e) => (e.kind === 'added' ? [[e.item.id, opts.newId()] as const] : [])));
  const blockers: ApplyBlocker[] = [];

  const resolveDeps = (key: ChangeKey, item: TimelineItem): Dependency[] => {
    const out: Dependency[] = [];
    for (const d of item.dependsOn) {
      const target = scenarioItems.get(d.itemId);
      if (!target) continue;
      const newId = addedIds.get(target.id);
      if (target.originId && baseItems.has(target.originId) && !removed.has(target.originId)) {
        out.push({ ...d, itemId: target.originId });
      } else if (newId) {
        out.push({ ...d, itemId: newId });
      } else {
        blockers.push({ code: 'missing-dependency', key, requires: `add:${target.id}` });
      }
    }
    return out;
  };

  const finalBase = new Map(baseItems);
  const changes: EntityChange[] = [];
  const warnings: ApplyWarning[] = [];

  for (const e of entries) {
    if (e.kind === 'modified') {
      const draft = Object.fromEntries(COMPARED_FIELDS.map((f) => [f, e.item[f]]));
      const next: TimelineItem = { ...e.base, ...draft, dependsOn: resolveDeps(e.key, e.item), updatedAt: opts.now };
      if (opts.today && isPinned(e.base, opts.today) && (next.date !== e.base.date || next.actualDate !== e.base.actualDate))
        warnings.push({ code: 'pinned-change', key: e.key, itemId: e.base.id });
      finalBase.set(next.id, next);
      changes.push({ type: 'item', before: e.base, after: next });
    } else if (e.kind === 'added') {
      const id = addedIds.get(e.item.id) ?? opts.newId();
      const next: TimelineItem = {
        ...e.item, id, timelineId: baseId, originId: null, dependsOn: resolveDeps(e.key, e.item), createdAt: opts.now, updatedAt: opts.now,
      };
      finalBase.set(id, next);
      changes.push({ type: 'item', before: null, after: next });
      // Re-link the scenario copy to its new origin so the scenario stays consistent with the base.
      changes.push({ type: 'item', before: e.item, after: { ...e.item, originId: id } });
    } else {
      if (subTimelineOf(doc, e.base.id)) blockers.push({ code: 'anchors-subtimeline', key: e.key });
      finalBase.delete(e.base.id);
      changes.push({ type: 'item', before: e.base, after: null });
    }
  }

  for (const e of entries) {
    if (e.kind !== 'removed') continue;
    const dependents = [...finalBase.values()].filter((i) => i.dependsOn.some((d) => d.itemId === e.base.id));
    if (dependents.length) {
      blockers.push({
        code: 'dependents-remain', key: e.key, dependentIds: dependents.map((d) => d.id),
        requires: dependents.map((d) => keyForBaseItem(diff.entries, d.id)).filter((k): k is ChangeKey => k !== null),
      });
    }
  }
  for (const c of changes) {
    if (c.type !== 'item' || !c.after || c.after.timelineId !== baseId) continue;
    const v = validateItem(c.after);
    if (!v.ok) blockers.push({ code: 'invalid', key: keyFor(entries, c.after), issues: v.error });
  }
  const cycle = findCycle([...finalBase.values()]);
  if (cycle) blockers.push({ code: 'cycle', path: cycle });
  if (blockers.length) return err(dedupe(blockers));

  const partial = selection !== 'all' && entries.length < diff.entries.length;
  const subject = doc.timelines[scenarioId]?.name ?? '';
  return ok({
    entries, warnings,
    changeSet: { label: { action: partial ? 'scenario.applyPartial' : 'scenario.apply', subject, count: entries.length }, changes },
  });
}

function keyForBaseItem(entries: readonly DiffEntry[], baseId: ItemId): ChangeKey | null {
  const e = entries.find((x) => (x.kind === 'modified' && x.base.id === baseId) || (x.kind === 'removed' && x.base.id === baseId));
  return e ? e.key : null;
}

function keyFor(entries: readonly DiffEntry[], item: TimelineItem): ChangeKey {
  const e = entries.find((x) => x.kind === 'modified' && x.base.id === item.id);
  return e?.key ?? `add:${item.id}`;
}

function dedupe(blockers: ApplyBlocker[]): ApplyBlocker[] {
  const seen = new Set<string>();
  return blockers.filter((b) => {
    const k = JSON.stringify(b);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Dependency closure of a selection: every key that must be included for a valid partial apply. */
export function requiredKeys(doc: ChronosDocument, scenarioId: TimelineId, keys: readonly ChangeKey[]): ChangeKey[] {
  const selected = new Set<ChangeKey>(keys);
  let counter = 0;
  for (let guard = 0; guard < 1000; guard++) {
    const r = planApply(doc, scenarioId, [...selected], { newId: () => `tmp-${counter++}`, now: 0 });
    if (r.ok) break;
    const before = selected.size;
    for (const b of r.error) {
      if (b.code === 'missing-dependency') selected.add(b.requires);
      if (b.code === 'dependents-remain') b.requires.forEach((k) => selected.add(k));
    }
    if (selected.size === before) break;
  }
  return [...selected].sort();
}
