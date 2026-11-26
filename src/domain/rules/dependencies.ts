import type { Dependency, ItemId, TimelineItem } from '../model/item';
import { addDays, type CalendarDate } from '../time/calendarDate';

/** Effective start: what actually happened if known, otherwise the plan. */
export const effectiveStart = (i: TimelineItem): CalendarDate => i.actualDate ?? i.date;
export const effectiveEnd = (i: TimelineItem): CalendarDate =>
  i.kind === 'period' ? (i.actualEndDate ?? i.endDate ?? effectiveStart(i)) : effectiveStart(i);

/** Earliest allowed start of a dependent item given one predecessor. */
export function earliestStart(dep: Dependency, predecessor: TimelineItem): CalendarDate {
  const anchor = dep.kind === 'finish-start' ? effectiveEnd(predecessor) : effectiveStart(predecessor);
  return addDays(anchor, dep.lagDays);
}

/** Pinned items are never moved automatically: they happened or are confirmed in the past. */
export function isPinned(i: TimelineItem, today: CalendarDate): boolean {
  return i.status === 'completed' || i.actualDate !== null || (i.status === 'confirmed' && effectiveStart(i) <= today);
}

/** Cancelled predecessors impose no constraint. */
export const constrains = (predecessor: TimelineItem | undefined): predecessor is TimelineItem =>
  predecessor !== undefined && predecessor.status !== 'cancelled';

function index(items: readonly TimelineItem[]): Map<ItemId, TimelineItem> {
  return new Map(items.map((i) => [i.id, i]));
}

/** Returns the cycle path if giving `itemId` the dependencies `deps` would create a cycle. */
export function wouldCreateCycle(items: readonly TimelineItem[], itemId: ItemId, deps: readonly Dependency[]): ItemId[] | null {
  const byId = index(items);
  const stack: { id: ItemId; path: ItemId[] }[] = deps.map((d) => ({ id: d.itemId, path: [itemId, d.itemId] }));
  const seen = new Set<ItemId>();
  for (let next = stack.pop(); next; next = stack.pop()) {
    const { id, path } = next;
    if (id === itemId) return path;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const d of byId.get(id)?.dependsOn ?? []) stack.push({ id: d.itemId, path: [...path, d.itemId] });
  }
  return null;
}

export function findCycle(items: readonly TimelineItem[]): ItemId[] | null {
  for (const item of items) {
    const cycle = wouldCreateCycle(items, item.id, item.dependsOn);
    if (cycle) return cycle;
  }
  return null;
}

/** Kahn's algorithm; predecessors before dependents. Items in cycles are appended last. */
export function topologicalOrder(items: readonly TimelineItem[]): ItemId[] {
  const byId = index(items);
  const indegree = new Map<ItemId, number>();
  const dependents = dependentsIndex(items);
  for (const i of items) indegree.set(i.id, i.dependsOn.filter((d) => byId.has(d.itemId)).length);
  const queue = items.filter((i) => indegree.get(i.id) === 0).map((i) => i.id).sort();
  const order: ItemId[] = [];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    order.push(id);
    for (const dep of dependents.get(id) ?? []) {
      const n = (indegree.get(dep) ?? 0) - 1;
      indegree.set(dep, n);
      if (n === 0) queue.push(dep);
    }
  }
  for (const i of items) if (!order.includes(i.id)) order.push(i.id);
  return order;
}

export function dependentsIndex(items: readonly TimelineItem[]): Map<ItemId, ItemId[]> {
  const map = new Map<ItemId, ItemId[]>();
  for (const i of items) for (const d of i.dependsOn) map.set(d.itemId, [...(map.get(d.itemId) ?? []), i.id]);
  return map;
}

export type DependencyConflict =
  | { readonly kind: 'missing'; readonly itemId: ItemId; readonly dependsOnId: ItemId }
  | { readonly kind: 'violation' | 'pinned'; readonly itemId: ItemId; readonly dependsOnId: ItemId; readonly requiredDate: CalendarDate; readonly currentDate: CalendarDate };

/** Temporal conflicts: a dependent starting before its predecessor allows, or a missing predecessor. */
export function findConflicts(items: readonly TimelineItem[]): DependencyConflict[] {
  const byId = index(items);
  const out: DependencyConflict[] = [];
  for (const item of items) {
    if (item.status === 'cancelled') continue;
    for (const d of item.dependsOn) {
      const pred = byId.get(d.itemId);
      if (!pred) { out.push({ kind: 'missing', itemId: item.id, dependsOnId: d.itemId }); continue; }
      if (!constrains(pred)) continue;
      const required = earliestStart(d, pred);
      const current = effectiveStart(item);
      if (current < required) out.push({ kind: 'violation', itemId: item.id, dependsOnId: pred.id, requiredDate: required, currentDate: current });
    }
  }
  return out;
}
