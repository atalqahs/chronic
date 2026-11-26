import type { Category, CategoryId } from './category';
import type { ItemId, TimelineItem } from './item';
import type { Timeline, TimelineId } from './timeline';

export interface ChronosDocument {
  readonly timelines: Readonly<Record<TimelineId, Timeline>>;
  readonly items: Readonly<Record<ItemId, TimelineItem>>;
  readonly categories: Readonly<Record<CategoryId, Category>>;
}

export const emptyDocument = (): ChronosDocument => ({ timelines: {}, items: {}, categories: {} });

export const itemsOf = (doc: ChronosDocument, timelineId: TimelineId): TimelineItem[] =>
  Object.values(doc.items).filter((i) => i.timelineId === timelineId);

export const subTimelineOf = (doc: ChronosDocument, itemId: ItemId): Timeline | undefined =>
  Object.values(doc.timelines).find((t) => t.kind === 'sub' && t.anchorItemId === itemId);

export const scenariosOf = (doc: ChronosDocument, baseTimelineId: TimelineId): Timeline[] =>
  Object.values(doc.timelines)
    .filter((t) => t.kind === 'sandbox' && t.baseTimelineId === baseTimelineId)
    .sort((a, b) => a.createdAt - b.createdAt);
