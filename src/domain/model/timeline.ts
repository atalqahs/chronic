import type { ItemId, TimelineId } from './ids';

export type { TimelineId } from './ids';
export type TimelineKind = 'main' | 'sub' | 'sandbox';
export const MAIN_TIMELINE_ID: TimelineId = 'main';

export interface Timeline {
  readonly id: TimelineId;
  readonly kind: TimelineKind;
  readonly name: string;
  readonly notes: string;
  /** sub: the parent timeline. */
  readonly parentTimelineId: TimelineId | null;
  /** sub: the item in the parent this timeline details. */
  readonly anchorItemId: ItemId | null;
  /** sandbox: the timeline it was forked from (null = started from scratch). */
  readonly baseTimelineId: TimelineId | null;
  readonly createdAt: number;
  readonly updatedAt: number;
}
