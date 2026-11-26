import { sameEntity } from '../changes/changeSet';
import { itemsOf, type ChronosDocument } from '../model/document';
import type { Dependency, ItemDraft, ItemId, TimelineItem } from '../model/item';
import type { TimelineId } from '../model/timeline';
import { daysBetween, type CalendarDate } from '../time/calendarDate';

/** Fields compared between a scenario copy and its origin. */
export const COMPARED_FIELDS = [
  'kind', 'title', 'date', 'precision', 'endDate', 'actualDate', 'actualEndDate', 'status',
  'importance', 'categoryId', 'color', 'notes',
] as const satisfies readonly (keyof ItemDraft)[];
export type ComparedField = (typeof COMPARED_FIELDS)[number] | 'dependsOn';

export type ChangeKey = `add:${string}` | `mod:${string}` | `del:${string}`;

export type DiffEntry =
  | { readonly kind: 'added'; readonly key: ChangeKey; readonly item: TimelineItem }
  | { readonly kind: 'modified'; readonly key: ChangeKey; readonly item: TimelineItem; readonly base: TimelineItem;
      readonly fields: readonly ComparedField[]; readonly dateDelta: number; readonly mappedDeps: readonly Dependency[] }
  | { readonly kind: 'removed'; readonly key: ChangeKey; readonly base: TimelineItem };

export interface ScenarioDiff {
  readonly scenarioId: TimelineId;
  readonly baseTimelineId: TimelineId | null;
  readonly entries: readonly DiffEntry[];
  /** Base items whose dependencies point at items this scenario changes or removes. */
  readonly affectedDependencies: readonly { itemId: ItemId; dependsOnId: ItemId }[];
}

/** Maps a scenario item's dependencies into base-id space (copies → their origin). Dangling links are dropped. */
export function mapDepsToBase(item: TimelineItem, scenarioItems: ReadonlyMap<ItemId, TimelineItem>): Dependency[] {
  const out: Dependency[] = [];
  for (const d of item.dependsOn) {
    const target = scenarioItems.get(d.itemId);
    if (!target) continue;
    out.push({ ...d, itemId: target.originId ?? `scenario:${target.id}` });
  }
  return out;
}

export function diffScenario(doc: ChronosDocument, scenarioId: TimelineId): ScenarioDiff {
  const scenario = doc.timelines[scenarioId];
  const baseId = scenario?.baseTimelineId ?? null;
  const baseItems = baseId ? itemsOf(doc, baseId) : [];
  const baseById = new Map(baseItems.map((i) => [i.id, i]));
  const scenarioItems = new Map(itemsOf(doc, scenarioId).map((i) => [i.id, i]));
  const entries: DiffEntry[] = [];
  const covered = new Set<ItemId>();

  for (const item of scenarioItems.values()) {
    const base = item.originId ? baseById.get(item.originId) : undefined;
    if (!base) { entries.push({ kind: 'added', key: `add:${item.id}`, item }); continue; }
    covered.add(base.id);
    const fields: ComparedField[] = COMPARED_FIELDS.filter((f) => item[f] !== base[f]);
    const mappedDeps = mapDepsToBase(item, scenarioItems);
    if (!sameEntity(sortDeps(mappedDeps), sortDeps(base.dependsOn))) fields.push('dependsOn');
    if (fields.length) {
      entries.push({ kind: 'modified', key: `mod:${item.id}`, item, base, fields, dateDelta: daysBetween(base.date, item.date), mappedDeps });
    }
  }
  for (const base of baseItems) if (!covered.has(base.id)) entries.push({ kind: 'removed', key: `del:${base.id}`, base });

  const touched = new Set(entries.flatMap((e) => (e.kind === 'added' ? [] : [e.kind === 'removed' ? e.base.id : e.base.id])));
  const affectedDependencies = baseItems.flatMap((i) =>
    i.dependsOn.filter((d) => touched.has(d.itemId)).map((d) => ({ itemId: i.id, dependsOnId: d.itemId })));
  entries.sort((a, b) => entryDate(a).localeCompare(entryDate(b)));
  return { scenarioId, baseTimelineId: baseId, entries, affectedDependencies };
}

const sortDeps = (deps: readonly Dependency[]) => [...deps].sort((a, b) => a.itemId.localeCompare(b.itemId));
const entryDate = (e: DiffEntry): CalendarDate => (e.kind === 'removed' ? e.base.date : e.item.date);

export type CompareState = 'same' | 'modified' | 'removed' | 'added' | 'absent';
export interface CompareCell { readonly state: CompareState; readonly date: CalendarDate | null; readonly endDate: CalendarDate | null; readonly status: TimelineItem['status'] | null }
export interface CompareRow {
  readonly originId: ItemId | null;
  readonly title: string;
  readonly base: TimelineItem | null;
  readonly cells: Readonly<Record<TimelineId, CompareCell>>;
}

const ABSENT: CompareCell = { state: 'absent', date: null, endDate: null, status: null };

/** Side-by-side comparison of several scenarios of the same base, keyed by origin item. */
export function compareScenarios(doc: ChronosDocument, scenarioIds: readonly TimelineId[]): CompareRow[] {
  const diffs = scenarioIds.map((id) => diffScenario(doc, id));
  const baseId = diffs[0]?.baseTimelineId ?? null;
  const rows = new Map<string, { originId: ItemId | null; title: string; base: TimelineItem | null; cells: Record<TimelineId, CompareCell> }>();
  for (const base of baseId ? itemsOf(doc, baseId) : []) {
    const cells: Record<TimelineId, CompareCell> = {};
    for (const sid of scenarioIds) cells[sid] = { state: 'same', date: base.date, endDate: base.endDate, status: base.status };
    rows.set(base.id, { originId: base.id, title: base.title, base, cells });
  }
  for (const diff of diffs) {
    for (const e of diff.entries) {
      if (e.kind === 'added') {
        const cells: Record<TimelineId, CompareCell> = Object.fromEntries(scenarioIds.map((s) => [s, ABSENT]));
        cells[diff.scenarioId] = { state: 'added', date: e.item.date, endDate: e.item.endDate, status: e.item.status };
        rows.set(e.key, { originId: null, title: e.item.title, base: null, cells });
      } else {
        const row = rows.get(e.base.id);
        if (!row) continue;
        row.cells[diff.scenarioId] = e.kind === 'removed'
          ? { state: 'removed', date: null, endDate: null, status: null }
          : { state: 'modified', date: e.item.date, endDate: e.item.endDate, status: e.item.status };
      }
    }
  }
  return [...rows.values()].sort((a, b) => rowDate(a).localeCompare(rowDate(b)));
}

const rowDate = (r: CompareRow): string =>
  r.base?.date ?? Object.values(r.cells).find((c) => c.date)?.date ?? '';
