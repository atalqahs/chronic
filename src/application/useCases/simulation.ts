import type { EntityChange } from '@/domain/changes/changeSet';
import { itemsOf } from '@/domain/model/document';
import type { ItemId } from '@/domain/model/item';
import { simulateShift, type ImpactResult, type ShiftMode } from '@/domain/simulation/impact';
import { err, type Result } from '@/shared/result';
import type { ServiceError } from '../errors';
import type { UseCaseContext } from './context';

export function createSimulationUseCases(ctx: UseCaseContext) {
  const simulate = (itemId: ItemId, deltaDays: number, mode: ShiftMode): ImpactResult | null => {
    const item = ctx.doc().items[itemId];
    if (!item) return null;
    return simulateShift(itemsOf(ctx.doc(), item.timelineId), itemId, deltaDays, { today: ctx.clock.today(), mode });
  };
  return {
    /** Pure what-if; never writes. */
    simulate,
    /** Explicit user approval: commits exactly the simulated dates as one undoable step. */
    async commit(itemId: ItemId, deltaDays: number, mode: ShiftMode): Promise<Result<void, ServiceError>> {
      const result = simulate(itemId, deltaDays, mode);
      if (!result) return err({ code: 'not-found' });
      const doc = ctx.doc();
      const now = ctx.clock.now();
      const changes: EntityChange[] = result.changes.flatMap((c): EntityChange[] => {
        const before = doc.items[c.itemId];
        return before ? [{ type: 'item', before, after: { ...before, date: c.to, endDate: c.endTo, updatedAt: now } }] : [];
      });
      return ctx.committer.commit({ label: { action: 'simulation.commit', subject: doc.items[itemId]?.title ?? '', count: changes.length }, changes });
    },
  };
}
export type SimulationUseCases = ReturnType<typeof createSimulationUseCases>;
