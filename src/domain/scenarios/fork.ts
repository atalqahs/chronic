import type { ChangeSet, EntityChange } from '../changes/changeSet';
import { itemsOf, type ChronosDocument } from '../model/document';
import type { ItemId } from '../model/item';
import type { Timeline, TimelineId } from '../model/timeline';

export interface ForkInput {
  /** null = sandbox started from scratch. */
  readonly baseTimelineId: TimelineId | null;
  readonly name: string;
  readonly newId: () => string;
  readonly now: number;
  /** Optional subset of base items to copy (default: all). */
  readonly itemIds?: readonly ItemId[];
  /** Explicit base for an empty sandbox (subject) when starting from scratch. */
  readonly subjectTimelineId?: TimelineId;
}

/**
 * Copy-on-fork (ADR-009): the sandbox owns full copies of the base items, each carrying
 * `originId`; dependencies are remapped to the copies. The base is never touched.
 */
export function forkTimeline(doc: ChronosDocument, input: ForkInput): { timelineId: TimelineId; changeSet: ChangeSet } {
  const timelineId = input.newId();
  const base = input.baseTimelineId ?? input.subjectTimelineId ?? null;
  const timeline: Timeline = {
    id: timelineId, kind: 'sandbox', name: input.name, notes: '',
    parentTimelineId: null, anchorItemId: null, baseTimelineId: base,
    createdAt: input.now, updatedAt: input.now,
  };
  const source = input.baseTimelineId === null ? [] : itemsOf(doc, input.baseTimelineId)
    .filter((i) => !input.itemIds || input.itemIds.includes(i.id));
  const copies = source.map((item) => ({ item, id: input.newId() }));
  const idMap = new Map(copies.map((c) => [c.item.id, c.id]));
  const changes: EntityChange[] = [{ type: 'timeline', before: null, after: timeline }];
  for (const { item, id } of copies) {
    changes.push({
      type: 'item', before: null,
      after: {
        ...item,
        id,
        timelineId,
        originId: item.id,
        dependsOn: item.dependsOn.flatMap((d) => {
          const mapped = idMap.get(d.itemId);
          return mapped ? [{ ...d, itemId: mapped }] : [];
        }),
        createdAt: input.now,
        updatedAt: input.now,
      },
    });
  }
  return { timelineId, changeSet: { label: { action: 'timeline.createSandbox', subject: input.name }, changes } };
}
