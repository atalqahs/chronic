import type { ItemId, ItemKind } from '@/domain/model/item';
import { MAIN_TIMELINE_ID, type TimelineId } from '@/domain/model/timeline';
import { EMPTY_FILTER, type ItemFilter } from '@/domain/query/search';
import type { PerfSample, ViewState as EngineView } from '@/graphics/contract';
import { createObservable, type Observable } from '@/shared/observable';

export type Sheet =
  | { readonly type: 'none' }
  | { readonly type: 'create' }
  | { readonly type: 'details'; readonly id: ItemId }
  | { readonly type: 'edit'; readonly id: ItemId | null; readonly kind: ItemKind }
  | { readonly type: 'search' }
  | { readonly type: 'timelines' }
  | { readonly type: 'review'; readonly scenarioId: TimelineId }
  | { readonly type: 'compare'; readonly scenarioIds: readonly TimelineId[] }
  | { readonly type: 'impact'; readonly id: ItemId }
  | { readonly type: 'categories' }
  | { readonly type: 'history' }
  | { readonly type: 'settings' };

export interface Toast { readonly id: number; readonly text: string; readonly tone: 'info' | 'error' }

export interface ViewState {
  readonly timelineId: TimelineId;
  readonly selectedId: ItemId | null;
  readonly sheet: Sheet;
  readonly filter: ItemFilter;
  readonly camera: EngineView | null;
  readonly perf: PerfSample | null;
  readonly toast: Toast | null;
  readonly sceneError: 'webgl' | 'contextLost' | null;
}

export type ViewStore = Observable<ViewState>;

export const createViewStore = (): ViewStore =>
  createObservable<ViewState>({
    timelineId: MAIN_TIMELINE_ID, selectedId: null, sheet: { type: 'none' }, filter: EMPTY_FILTER,
    camera: null, perf: null, toast: null, sceneError: null,
  });

let toastSeq = 0;
export const showToast = (store: ViewStore, text: string, tone: Toast['tone'] = 'info'): void =>
  store.setState((s) => ({ ...s, toast: { id: ++toastSeq, text, tone } }));

export const openSheet = (store: ViewStore, sheet: Sheet): void => store.setState((s) => ({ ...s, sheet }));
export const closeSheet = (store: ViewStore): void => store.setState((s) => ({ ...s, sheet: { type: 'none' } }));
