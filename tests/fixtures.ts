import type { TimelineItem } from '@/domain/model/item';
import type { Timeline } from '@/domain/model/timeline';
import type { Category } from '@/domain/model/category';
import { emptyDocument, type ChronosDocument } from '@/domain/model/document';
import { calendarDate } from '@/domain/time/calendarDate';

type ItemOverrides = Partial<Omit<TimelineItem, 'date' | 'endDate' | 'actualDate' | 'actualEndDate'>> & {
  date?: string;
  endDate?: string | null;
  actualDate?: string | null;
};

/** Fake test data only — never real personal data. */
export function makeItem(o: ItemOverrides): TimelineItem {
  const { date, endDate, actualDate, ...rest } = o;
  return {
    id: 'item-1',
    timelineId: 'main',
    kind: 'event',
    title: 'Test event',
    date: calendarDate(date ?? '2026-06-01'),
    precision: 'day',
    endDate: endDate ? calendarDate(endDate) : null,
    actualDate: actualDate ? calendarDate(actualDate) : null,
    actualEndDate: null,
    status: 'expected',
    importance: 3,
    categoryId: null,
    color: null,
    notes: '',
    dependsOn: [],
    originId: null,
    createdAt: 0,
    updatedAt: 0,
    ...rest,
  };
}

export function makeTimeline(o: Partial<Timeline>): Timeline {
  return {
    id: 'main',
    kind: 'main',
    name: 'Main',
    notes: '',
    parentTimelineId: null,
    anchorItemId: null,
    baseTimelineId: null,
    createdAt: 0,
    updatedAt: 0,
    ...o,
  };
}

export function makeCategory(o: Partial<Category>): Category {
  return { id: 'cat-1', name: 'Work', color: '#38BDF8' as Category['color'], order: 0, createdAt: 0, updatedAt: 0, ...o };
}

export function docWith(items: TimelineItem[], timelines: Timeline[] = [makeTimeline({})], categories: Category[] = []): ChronosDocument {
  const doc = emptyDocument();
  return {
    timelines: { ...doc.timelines, ...Object.fromEntries(timelines.map((t) => [t.id, t])) },
    items: Object.fromEntries(items.map((i) => [i.id, i])),
    categories: Object.fromEntries(categories.map((c) => [c.id, c])),
  };
}
