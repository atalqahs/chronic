import type { Category } from '@/domain/model/category';
import { itemsOf, subTimelineOf, type ChronosDocument } from '@/domain/model/document';
import type { ItemId, TimelineItem } from '@/domain/model/item';
import type { TimelineId } from '@/domain/model/timeline';
import { matchesFilter, normalizeText, type ItemFilter } from '@/domain/query/search';
import { toDayNumber, type CalendarDate } from '@/domain/time/calendarDate';
import { hexToNumber, palette, statusAppearance } from '@/design-system/tokens';
import type { SceneLink, SceneMarker, SceneModel } from '@/graphics/contract';
import { formatDate, t } from '@/localization/i18n';

export interface SceneInputs {
  readonly doc: ChronosDocument;
  readonly timelineId: TimelineId;
  readonly selectedId: ItemId | null;
  readonly filter: ItemFilter;
  readonly today: CalendarDate;
}

const DEFAULT_COLOR = palette.steelBlue;

export function markerColor(item: TimelineItem, categories: Readonly<Record<string, Category>>): string {
  return item.color ?? (item.categoryId ? categories[item.categoryId]?.color : undefined) ?? DEFAULT_COLOR;
}

function toMarker(item: TimelineItem, doc: ChronosDocument): SceneMarker {
  const appearance = statusAppearance[item.status];
  const shown = item.actualDate ?? item.date;
  return {
    id: item.id,
    kind: item.kind,
    day: toDayNumber(shown),
    endDay: item.kind === 'period' ? toDayNumber(item.actualEndDate ?? item.endDate ?? shown) : null,
    plannedDay: item.actualDate && item.actualDate !== item.date ? toDayNumber(item.date) : null,
    color: hexToNumber(markerColor(item, doc.categories)),
    intensity: appearance.factor * (0.85 + item.importance * 0.06),
    style: appearance.style,
    importance: item.importance,
    title: item.title,
    dateLabel: item.kind === 'period' && item.endDate
      ? `${formatDate(item.date, item.precision)} ← ${formatDate(item.endDate, item.precision)}`
      : formatDate(shown, item.precision),
    hasSubTimeline: subTimelineOf(doc, item.id) !== undefined,
  };
}

/**
 * Domain → graphics adapter. Filtering hides markers in the scene only; data is never altered.
 * The selected item stays visible even if a filter would hide it.
 */
export function buildSceneModel({ doc, timelineId, selectedId, filter, today }: SceneInputs): SceneModel {
  const text = normalizeText(filter.text);
  const items = itemsOf(doc, timelineId).filter((i) => i.id === selectedId || matchesFilter(i, filter, text));
  const markers = items.map((i) => toMarker(i, doc));
  const visible = new Set(items.map((i) => i.id));
  const links: SceneLink[] = [];
  const selected = selectedId ? doc.items[selectedId] : undefined;
  if (selected) {
    for (const d of selected.dependsOn) if (visible.has(d.itemId)) links.push({ fromId: d.itemId, toId: selected.id });
    for (const other of items) if (other.dependsOn.some((d) => d.itemId === selected.id)) links.push({ fromId: selected.id, toId: other.id });
  }
  return {
    today: toDayNumber(today),
    todayLabel: t.todayMarker,
    todayDateLabel: formatDate(today),
    variant: doc.timelines[timelineId]?.kind === 'sandbox' ? 'sandbox' : 'actual',
    markers,
    selectedId,
    links,
    monthNames: t.months,
  };
}
