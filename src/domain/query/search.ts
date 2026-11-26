import type { CategoryId } from '../model/category';
import type { ItemKind, TimelineItem } from '../model/item';
import type { ItemStatus } from '../model/status';
import type { CalendarDate } from '../time/calendarDate';
import { effectiveEnd } from '../rules/dependencies';

export interface ItemFilter {
  readonly text: string;
  readonly categoryIds: readonly (CategoryId | null)[] | null;
  readonly statuses: readonly ItemStatus[] | null;
  readonly kinds: readonly ItemKind[] | null;
  readonly from: CalendarDate | null;
  readonly to: CalendarDate | null;
}

export const EMPTY_FILTER: ItemFilter = { text: '', categoryIds: null, statuses: null, kinds: null, from: null, to: null };

export const isFilterActive = (f: ItemFilter): boolean =>
  f.text.trim() !== '' || f.categoryIds !== null || f.statuses !== null || f.kinds !== null || f.from !== null || f.to !== null;

const DIACRITICS = /[ً-ٰٟـ]/g; // tashkeel + superscript alef + tatweel

/** Case/diacritic-insensitive normalization with Arabic letter-variant folding. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .trim();
}

export function matchesFilter(item: TimelineItem, f: ItemFilter, normalizedText = normalizeText(f.text)): boolean {
  if (normalizedText && !normalizeText(`${item.title} ${item.notes}`).includes(normalizedText)) return false;
  if (f.categoryIds && !f.categoryIds.includes(item.categoryId)) return false;
  if (f.statuses && !f.statuses.includes(item.status)) return false;
  if (f.kinds && !f.kinds.includes(item.kind)) return false;
  if (f.from && effectiveEnd(item) < f.from && (item.endDate ?? item.date) < f.from) return false;
  if (f.to && item.date > f.to && (item.actualDate ?? item.date) > f.to) return false;
  return true;
}

/** Pure, non-destructive filter. Results are chronological. */
export function filterItems(items: readonly TimelineItem[], f: ItemFilter): TimelineItem[] {
  const text = normalizeText(f.text);
  return items.filter((i) => matchesFilter(i, f, text)).sort(byDate);
}

const KIND_RANK = { milestone: 0, period: 1, event: 2 } as const;

/** Chronological; same-day ties: milestones, then periods, then higher importance, then title. */
export const byDate = (a: TimelineItem, b: TimelineItem): number =>
  a.date < b.date ? -1 : a.date > b.date ? 1
    : KIND_RANK[a.kind] - KIND_RANK[b.kind] || b.importance - a.importance || a.title.localeCompare(b.title);
