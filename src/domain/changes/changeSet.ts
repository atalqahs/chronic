import { err, ok, type Result } from '@/shared/result';
import type { Category } from '../model/category';
import type { ChronosDocument } from '../model/document';
import type { TimelineItem } from '../model/item';
import type { Timeline } from '../model/timeline';

/** What a history entry represents — rendered through localization, never stored as prose. */
export type HistoryAction =
  | 'seed.initial' | 'seed.demo'
  | 'item.create' | 'item.update' | 'item.delete'
  | 'timeline.createSub' | 'timeline.createSandbox' | 'timeline.update' | 'timeline.delete'
  | 'category.create' | 'category.update' | 'category.delete'
  | 'scenario.apply' | 'scenario.applyPartial' | 'simulation.commit';

export interface HistoryLabel {
  readonly action: HistoryAction;
  readonly subject?: string;
  readonly count?: number;
}

export type EntityChange =
  | { readonly type: 'item'; readonly before: TimelineItem | null; readonly after: TimelineItem | null }
  | { readonly type: 'timeline'; readonly before: Timeline | null; readonly after: Timeline | null }
  | { readonly type: 'category'; readonly before: Category | null; readonly after: Category | null };

/** The single unit of mutation: persistence, history, undo/redo and scenario apply all use it (ADR-004). */
export interface ChangeSet {
  readonly label: HistoryLabel;
  readonly changes: readonly EntityChange[];
}

export interface StaleChange { readonly code: 'stale'; readonly entityId: string; readonly type: EntityChange['type'] }

const COLLECTION = { item: 'items', timeline: 'timelines', category: 'categories' } as const;

export const changeId = (c: EntityChange): string => (c.after ?? c.before)?.id ?? '';

/** Structural equality for persisted entities (plain JSON data). */
export function sameEntity(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  return stableStringify(a) === stableStringify(b);
}

function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'undefined';
}

/**
 * Applies a ChangeSet immutably. Every change's `before` must match the current entity
 * (optimistic concurrency); otherwise nothing is applied.
 */
export function applyChangeSet(doc: ChronosDocument, cs: ChangeSet): Result<ChronosDocument, StaleChange> {
  const next = { items: { ...doc.items }, timelines: { ...doc.timelines }, categories: { ...doc.categories } };
  for (const change of cs.changes) {
    const id = changeId(change);
    const bucket = next[COLLECTION[change.type]] as Record<string, unknown>;
    const current = bucket[id] ?? null;
    if (!sameEntity(current, change.before)) return err({ code: 'stale', entityId: id, type: change.type });
    if (change.after === null) Reflect.deleteProperty(bucket, id);
    else bucket[id] = change.after;
  }
  return ok(next);
}

export function invertChangeSet(cs: ChangeSet): ChangeSet {
  return {
    label: cs.label,
    changes: [...cs.changes].reverse().map((c) => ({ ...c, before: c.after, after: c.before }) as EntityChange),
  };
}

export const isEmptyChangeSet = (cs: ChangeSet): boolean => cs.changes.length === 0;
