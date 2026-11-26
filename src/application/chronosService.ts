import type { ChangeSet } from '@/domain/changes/changeSet';
import type { ChronosDocument } from '@/domain/model/document';
import type { Category, HexColor } from '@/domain/model/category';
import { MAIN_TIMELINE_ID, type Timeline } from '@/domain/model/timeline';
import type { CalendarDate } from '@/domain/time/calendarDate';
import { err, ok, type Result } from '@/shared/result';
import { createCommitter } from './committer';
import { createDocumentStore, type DocumentStore } from './documentStore';
import type { ServiceError } from './errors';
import type { Clock, DocumentRepository, IdGenerator } from './ports';
import { sanitizeSettings, type Settings } from './settings';
import { createCategoryUseCases } from './useCases/categories';
import type { UseCaseContext } from './useCases/context';
import { createItemUseCases } from './useCases/items';
import { createScenarioUseCases } from './useCases/scenarios';
import { createSimulationUseCases } from './useCases/simulation';
import { createTimelineUseCases } from './useCases/timelines';

/** Locale-dependent first-run content, supplied by the composition root. */
export interface InitialContent {
  readonly mainTimelineName: string;
  readonly categories: readonly { readonly name: string; readonly color: HexColor }[];
}

export interface DemoBuildInput {
  readonly doc: ChronosDocument;
  readonly today: CalendarDate;
  readonly now: number;
  readonly newId: () => string;
}

export interface ChronosServiceDeps {
  readonly repository: DocumentRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export function createChronosService({ repository, clock, ids }: ChronosServiceDeps) {
  const store: DocumentStore = createDocumentStore();
  const committer = createCommitter(store, repository, clock);
  const ctx: UseCaseContext = { store, committer, clock, ids, doc: () => store.getState().document };

  async function init(initial: InitialContent): Promise<Result<void, ServiceError>> {
    try {
      const persisted = await repository.load();
      store.setState((s) => ({
        ...s, status: 'ready', document: persisted.document, history: persisted.history, cursor: persisted.cursor,
        settings: sanitizeSettings(persisted.settings),
      }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      store.setState((s) => ({ ...s, status: 'error', lastError: message }));
      return err({ code: 'storage', message });
    }
    if (!ctx.doc().timelines[MAIN_TIMELINE_ID]) return committer.commit(initialChangeSet(initial, clock.now(), () => ids.next()));
    return ok(undefined);
  }

  return {
    store,
    init,
    items: createItemUseCases(ctx),
    timelines: createTimelineUseCases(ctx),
    categories: createCategoryUseCases(ctx),
    scenarios: createScenarioUseCases(ctx),
    simulation: createSimulationUseCases(ctx),
    history: { undo: committer.undo, redo: committer.redo },
    today: () => clock.today(),
    settings: {
      async update(patch: Partial<Settings>): Promise<Result<void, ServiceError>> {
        const next = sanitizeSettings({ ...store.getState().settings, ...patch });
        store.setState((s) => ({ ...s, settings: next }));
        try {
          await repository.saveSettings(next);
          return ok(undefined);
        } catch (e) {
          return err({ code: 'storage', message: e instanceof Error ? e.message : String(e) });
        }
      },
    },
    /** Loads fake demonstration data as one undoable step. */
    loadDemo(build: (input: DemoBuildInput) => ChangeSet): Promise<Result<void, ServiceError>> {
      return committer.commit(build({ doc: ctx.doc(), today: clock.today(), now: clock.now(), newId: () => ids.next() }));
    },
  };
}

export type ChronosService = ReturnType<typeof createChronosService>;

function initialChangeSet(initial: InitialContent, now: number, newId: () => string): ChangeSet {
  const main: Timeline = {
    id: MAIN_TIMELINE_ID, kind: 'main', name: initial.mainTimelineName, notes: '',
    parentTimelineId: null, anchorItemId: null, baseTimelineId: null, createdAt: now, updatedAt: now,
  };
  const categories: Category[] = initial.categories.map((c, order) => ({ id: newId(), name: c.name, color: c.color, order, createdAt: now, updatedAt: now }));
  return {
    label: { action: 'seed.initial' },
    changes: [{ type: 'timeline', before: null, after: main }, ...categories.map((c) => ({ type: 'category' as const, before: null, after: c }))],
  };
}
