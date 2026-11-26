import type { EntityChange } from '@/domain/changes/changeSet';
import { itemsOf, subTimelineOf, type ChronosDocument } from '@/domain/model/document';
import type { ItemId } from '@/domain/model/item';
import { MAIN_TIMELINE_ID, type Timeline, type TimelineId } from '@/domain/model/timeline';
import { validateTimeline } from '@/domain/rules/validation';
import { forkTimeline } from '@/domain/scenarios/fork';
import { err, ok, type Result } from '@/shared/result';
import type { ServiceError } from '../errors';
import type { UseCaseContext } from './context';

/** Deletion changes for a timeline, its items, its sub-timelines and the scenarios based on it. */
export function timelineCascade(doc: ChronosDocument, id: TimelineId): EntityChange[] {
  const timeline = doc.timelines[id];
  if (!timeline) return [];
  const changes: EntityChange[] = [];
  for (const t of Object.values(doc.timelines)) {
    if ((t.kind === 'sub' && t.parentTimelineId === id) || (t.kind === 'sandbox' && t.baseTimelineId === id)) {
      changes.push(...timelineCascade(doc, t.id));
    }
  }
  for (const item of itemsOf(doc, id)) changes.push({ type: 'item', before: item, after: null });
  changes.push({ type: 'timeline', before: timeline, after: null });
  return changes;
}

export function createTimelineUseCases(ctx: UseCaseContext) {
  const make = (t: Omit<Timeline, 'id' | 'createdAt' | 'updatedAt' | 'notes'>): Timeline => {
    const now = ctx.clock.now();
    return { ...t, id: ctx.ids.next(), notes: '', createdAt: now, updatedAt: now };
  };

  return {
    async createSub(anchorItemId: ItemId, name: string): Promise<Result<TimelineId, ServiceError>> {
      const doc = ctx.doc();
      const anchor = doc.items[anchorItemId];
      if (!anchor) return err({ code: 'not-found' });
      if (doc.timelines[anchor.timelineId]?.kind === 'sandbox') return err({ code: 'forbidden', reason: 'sandbox-parent' });
      if (subTimelineOf(doc, anchorItemId)) return err({ code: 'forbidden', reason: 'sub-exists' });
      const t = make({ kind: 'sub', name, parentTimelineId: anchor.timelineId, anchorItemId, baseTimelineId: null });
      const v = validateTimeline(t);
      if (!v.ok) return err({ code: 'validation', issues: v.error });
      const r = await ctx.committer.commit({ label: { action: 'timeline.createSub', subject: name }, changes: [{ type: 'timeline', before: null, after: t }] });
      return r.ok ? ok(t.id) : r;
    },

    /** New scenario: fork of `baseTimelineId`, or empty when `copyItems` is false. */
    async createSandbox(baseTimelineId: TimelineId, name: string, copyItems: boolean): Promise<Result<TimelineId, ServiceError>> {
      const doc = ctx.doc();
      const base = doc.timelines[baseTimelineId];
      if (!base) return err({ code: 'not-found' });
      if (base.kind === 'sandbox') return err({ code: 'forbidden', reason: 'invalid-base' });
      if (name.trim() === '') return err({ code: 'validation', issues: [{ field: 'name', code: 'required' }] });
      const fork = forkTimeline(doc, {
        baseTimelineId: copyItems ? baseTimelineId : null, subjectTimelineId: baseTimelineId,
        name, newId: () => ctx.ids.next(), now: ctx.clock.now(),
      });
      const r = await ctx.committer.commit(fork.changeSet);
      return r.ok ? ok(fork.timelineId) : r;
    },

    async update(id: TimelineId, patch: Partial<Pick<Timeline, 'name' | 'notes'>>): Promise<Result<void, ServiceError>> {
      const before = ctx.doc().timelines[id];
      if (!before) return err({ code: 'not-found' });
      const after: Timeline = { ...before, ...patch, updatedAt: ctx.clock.now() };
      const v = validateTimeline(after);
      if (!v.ok) return err({ code: 'validation', issues: v.error });
      return ctx.committer.commit({ label: { action: 'timeline.update', subject: after.name }, changes: [{ type: 'timeline', before, after }] });
    },

    async remove(id: TimelineId): Promise<Result<void, ServiceError>> {
      const doc = ctx.doc();
      const t = doc.timelines[id];
      if (!t) return err({ code: 'not-found' });
      if (id === MAIN_TIMELINE_ID) return err({ code: 'forbidden', reason: 'main-timeline' });
      return ctx.committer.commit({ label: { action: 'timeline.delete', subject: t.name }, changes: timelineCascade(doc, id) });
    },
  };
}
export type TimelineUseCases = ReturnType<typeof createTimelineUseCases>;
