import type { ItemId, TimelineItem } from '../model/item';
import {
  constrains, earliestStart, effectiveEnd, effectiveStart, findConflicts, isPinned,
  topologicalOrder, type DependencyConflict,
} from '../rules/dependencies';
import { addDays, daysBetween, type CalendarDate } from '../time/calendarDate';

export type ShiftMode = 'push' | 'preserve-gaps';

export interface ImpactChange {
  readonly itemId: ItemId;
  readonly from: CalendarDate;
  readonly to: CalendarDate;
  readonly endFrom: CalendarDate | null;
  readonly endTo: CalendarDate | null;
  readonly delta: number;
  readonly reason: 'direct' | 'dependency';
}

export interface ImpactResult {
  readonly changes: readonly ImpactChange[];
  readonly conflicts: readonly DependencyConflict[];
  readonly affectedDependencies: readonly { itemId: ItemId; dependsOnId: ItemId }[];
  /** Items with proposed dates, for previewing or committing. */
  readonly items: readonly TimelineItem[];
}

function shifted(item: TimelineItem, delta: number): TimelineItem {
  if (delta === 0) return item;
  return { ...item, date: addDays(item.date, delta), endDate: item.endDate ? addDays(item.endDate, delta) : null };
}

/**
 * Pure what-if: move `targetId` by `deltaDays` and propagate through dependencies.
 * Never mutates inputs; pinned items are reported as conflicts instead of moved.
 */
export function simulateShift(
  items: readonly TimelineItem[],
  targetId: ItemId,
  deltaDays: number,
  opts: { today: CalendarDate; mode?: ShiftMode },
): ImpactResult {
  const mode = opts.mode ?? 'push';
  const current = new Map(items.map((i) => [i.id, i]));
  const original = new Map(current);
  const target = current.get(targetId);
  if (!target) return { changes: [], conflicts: [], affectedDependencies: [], items };
  current.set(targetId, shifted(target, deltaDays));

  const affected: { itemId: ItemId; dependsOnId: ItemId }[] = [];
  const dirty = new Set<ItemId>([targetId]);

  for (const id of topologicalOrder(items)) {
    if (id === targetId) continue;
    const item = current.get(id);
    if (!item) continue;
    const movedPreds = item.dependsOn.filter((d) => dirty.has(d.itemId));
    if (movedPreds.length === 0) continue;
    for (const d of movedPreds) affected.push({ itemId: id, dependsOnId: d.itemId });
    if (item.status === 'cancelled' || isPinned(item, opts.today)) continue;

    let required: CalendarDate | null = null;
    let follow: CalendarDate | null = null;
    for (const d of item.dependsOn) {
      const pred = current.get(d.itemId);
      if (!constrains(pred)) continue;
      const req = earliestStart(d, pred);
      if (required === null || req > required) required = req;
      if (mode === 'preserve-gaps') {
        const before = original.get(d.itemId) ?? pred;
        const predShift = daysBetween(
          d.kind === 'finish-start' ? effectiveEnd(before) : effectiveStart(before),
          d.kind === 'finish-start' ? effectiveEnd(pred) : effectiveStart(pred),
        );
        const candidate = addDays(item.date, predShift);
        if (follow === null || candidate > follow) follow = candidate;
      }
    }
    let next = item.date;
    if (follow !== null) next = follow;
    if (required !== null && next < required) next = required;
    const delta = daysBetween(item.date, next);
    if (delta !== 0) {
      current.set(id, shifted(item, delta));
      dirty.add(id);
    }
  }

  const changes: ImpactChange[] = [];
  for (const [id, before] of original) {
    const after = current.get(id);
    if (!after || after === before) continue;
    changes.push({
      itemId: id, from: before.date, to: after.date, endFrom: before.endDate, endTo: after.endDate,
      delta: daysBetween(before.date, after.date), reason: id === targetId ? 'direct' : 'dependency',
    });
  }
  const resultItems = [...current.values()];
  const conflicts = findConflicts(resultItems).map((c) =>
    c.kind === 'violation' && isPinnedId(current, c.itemId, opts.today) ? { ...c, kind: 'pinned' as const } : c,
  );
  return { changes, conflicts, affectedDependencies: affected, items: resultItems };
}

function isPinnedId(items: ReadonlyMap<ItemId, TimelineItem>, id: ItemId, today: CalendarDate): boolean {
  const item = items.get(id);
  return item !== undefined && isPinned(item, today);
}
