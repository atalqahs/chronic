import type { EntityChange } from '@/domain/changes/changeSet';
import { itemsOf, subTimelineOf } from '@/domain/model/document';
import type { ItemDraft, ItemId, TimelineItem } from '@/domain/model/item';
import type { TimelineId } from '@/domain/model/timeline';
import { wouldCreateCycle } from '@/domain/rules/dependencies';
import { validateItem } from '@/domain/rules/validation';
import { err, ok, type Result } from '@/shared/result';
import type { ServiceError } from '../errors';
import type { UseCaseContext } from './context';
import { timelineCascade } from './timelines';

function check(ctx: UseCaseContext, item: TimelineItem): Result<TimelineItem, ServiceError> {
  const v = validateItem(item);
  if (!v.ok) return err({ code: 'validation', issues: v.error });
  const siblings = itemsOf(ctx.doc(), item.timelineId).filter((i) => i.id !== item.id);
  if (item.dependsOn.some((d) => !siblings.some((s) => s.id === d.itemId)))
    return err({ code: 'validation', issues: [{ field: 'dependsOn', code: 'invalid' }] });
  const cycle = wouldCreateCycle([...siblings, item], item.id, item.dependsOn);
  if (cycle) return err({ code: 'cycle', path: cycle });
  return ok(item);
}

export function createItemUseCases(ctx: UseCaseContext) {
  return {
    async create(timelineId: TimelineId, draft: ItemDraft): Promise<Result<ItemId, ServiceError>> {
      if (!ctx.doc().timelines[timelineId]) return err({ code: 'not-found' });
      const now = ctx.clock.now();
      const item: TimelineItem = { ...draft, id: ctx.ids.next(), timelineId, originId: null, createdAt: now, updatedAt: now };
      const checked = check(ctx, item);
      if (!checked.ok) return checked;
      const r = await ctx.committer.commit({ label: { action: 'item.create', subject: item.title }, changes: [{ type: 'item', before: null, after: item }] });
      return r.ok ? ok(item.id) : r;
    },

    async update(id: ItemId, patch: Partial<ItemDraft>): Promise<Result<void, ServiceError>> {
      const before = ctx.doc().items[id];
      if (!before) return err({ code: 'not-found' });
      const after: TimelineItem = { ...before, ...patch, updatedAt: ctx.clock.now() };
      const checked = check(ctx, after);
      if (!checked.ok) return checked;
      return ctx.committer.commit({ label: { action: 'item.update', subject: after.title }, changes: [{ type: 'item', before, after }] });
    },

    /** Deletes the item, unlinks dependents and cascades its sub-timeline — one undoable step. */
    async remove(id: ItemId): Promise<Result<void, ServiceError>> {
      const doc = ctx.doc();
      const item = doc.items[id];
      if (!item) return err({ code: 'not-found' });
      const now = ctx.clock.now();
      const changes: EntityChange[] = [];
      for (const other of itemsOf(doc, item.timelineId)) {
        if (other.id === id || !other.dependsOn.some((d) => d.itemId === id)) continue;
        changes.push({ type: 'item', before: other, after: { ...other, dependsOn: other.dependsOn.filter((d) => d.itemId !== id), updatedAt: now } });
      }
      const sub = subTimelineOf(doc, id);
      if (sub) changes.push(...timelineCascade(doc, sub.id));
      changes.push({ type: 'item', before: item, after: null });
      return ctx.committer.commit({ label: { action: 'item.delete', subject: item.title }, changes });
    },
  };
}
export type ItemUseCases = ReturnType<typeof createItemUseCases>;
