import type { TimelineId } from '@/domain/model/timeline';
import { planApply, requiredKeys, type ApplyPlan, type ApplyBlocker } from '@/domain/scenarios/apply';
import { compareScenarios, diffScenario, type ChangeKey } from '@/domain/scenarios/diff';
import { err, ok, type Result } from '@/shared/result';
import type { ServiceError } from '../errors';
import type { UseCaseContext } from './context';

export function createScenarioUseCases(ctx: UseCaseContext) {
  const plan = (scenarioId: TimelineId, selection: 'all' | readonly ChangeKey[]): Result<ApplyPlan, readonly ApplyBlocker[]> =>
    planApply(ctx.doc(), scenarioId, selection, { newId: () => ctx.ids.next(), now: ctx.clock.now(), today: ctx.clock.today() });

  return {
    diff: (scenarioId: TimelineId) => diffScenario(ctx.doc(), scenarioId),
    compare: (scenarioIds: readonly TimelineId[]) => compareScenarios(ctx.doc(), scenarioIds),
    /** Read-only preview: nothing is written until `apply` is called with explicit confirmation. */
    preview: plan,
    requiredKeys: (scenarioId: TimelineId, keys: readonly ChangeKey[]) => requiredKeys(ctx.doc(), scenarioId, keys),
    async apply(scenarioId: TimelineId, selection: 'all' | readonly ChangeKey[]): Promise<Result<void, ServiceError>> {
      const p = plan(scenarioId, selection);
      if (!p.ok) return err({ code: 'apply-blocked', blockers: p.error });
      const r = await ctx.committer.commit(p.value.changeSet);
      return r.ok ? ok(undefined) : r;
    },
  };
}
export type ScenarioUseCases = ReturnType<typeof createScenarioUseCases>;
