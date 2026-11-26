import type { CalendarDate, DatePrecision } from '../time/calendarDate';
import type { HexColor } from './category';
import type { CategoryId, ItemId, TimelineId } from './ids';
import type { ItemStatus } from './status';

export type { ItemId } from './ids';
export const ITEM_KINDS = ['event', 'milestone', 'period'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export type Importance = 1 | 2 | 3 | 4 | 5;

export const DEPENDENCY_KINDS = ['finish-start', 'start-start'] as const;
export type DependencyKind = (typeof DEPENDENCY_KINDS)[number];

/** "This item depends on `itemId`": it starts after that item finishes (or starts) plus lag. */
export interface Dependency {
  readonly itemId: ItemId;
  readonly kind: DependencyKind;
  readonly lagDays: number;
}

export interface TimelineItem {
  readonly id: ItemId;
  readonly timelineId: TimelineId;
  readonly kind: ItemKind;
  readonly title: string;
  /** Planned date (start for periods). Never overwritten by the actual date. */
  readonly date: CalendarDate;
  readonly precision: DatePrecision;
  readonly endDate: CalendarDate | null;
  readonly actualDate: CalendarDate | null;
  readonly actualEndDate: CalendarDate | null;
  readonly status: ItemStatus;
  readonly importance: Importance;
  readonly categoryId: CategoryId | null;
  readonly color: HexColor | null;
  readonly notes: string;
  readonly dependsOn: readonly Dependency[];
  /** For sandbox copies: the item in the base timeline this was forked from. */
  readonly originId: ItemId | null;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** Fields a user can edit. Identity, ownership and metadata are managed by use cases. */
export type ItemDraft = Pick<
  TimelineItem,
  | 'kind' | 'title' | 'date' | 'precision' | 'endDate' | 'actualDate' | 'actualEndDate' | 'status'
  | 'importance' | 'categoryId' | 'color' | 'notes' | 'dependsOn'
>;

export const DRAFT_FIELDS: readonly (keyof ItemDraft)[] = [
  'kind', 'title', 'date', 'precision', 'endDate', 'actualDate', 'actualEndDate', 'status',
  'importance', 'categoryId', 'color', 'notes', 'dependsOn',
];
