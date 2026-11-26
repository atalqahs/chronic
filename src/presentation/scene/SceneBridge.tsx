import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { CalendarDate } from '@/domain/time/calendarDate';
import { prefersReducedMotion } from '@/motion/preferences';
import { buildSceneModel } from './buildSceneModel';
import { useApp, useDocument, useView } from '../state/hooks';

/**
 * Connects state to the engine: rebuilds the SceneModel when inputs change (memoized) and
 * forwards engine events to the view store. No per-frame React updates.
 */
export function SceneBridge() {
  const { engine, view, service } = useApp();
  const doc = useDocument((s) => s.document);
  const settings = useDocument((s) => s.settings);
  const timelineId = useView((s) => s.timelineId);
  const selectedId = useView((s) => s.selectedId);
  const filter = useView((s) => s.filter);
  const sheetOpen = useView((s) => s.sheet.type !== 'none');
  const today = useTodayDate(service.today);

  const model = useMemo(() => buildSceneModel({ doc, timelineId, selectedId, filter, today }), [doc, timelineId, selectedId, filter, today]);
  useEffect(() => engine.setScene(model), [engine, model]);

  useEffect(() => {
    engine.setOptions({ quality: settings.quality, reducedMotion: prefersReducedMotion(settings.reducedMotion), ambientMotion: settings.ambientMotion });
  }, [engine, settings]);
  useEffect(() => engine.setOptions({ dimmed: sheetOpen }), [engine, sheetOpen]);

  useEffect(() => {
    const offs = [
      engine.on('select', ({ id }) => view.setState((s) => ({ ...s, selectedId: id, sheet: id ? { type: 'details', id } : s.sheet.type === 'details' ? { type: 'none' } : s.sheet }))),
      engine.on('view', (camera) => view.setState((s) => ({ ...s, camera }))),
      engine.on('perf', (perf) => view.setState((s) => ({ ...s, perf }))),
      engine.on('contextLost', ({ lost }) => view.setState((s) => ({ ...s, sceneError: lost ? 'contextLost' : null }))),
    ];
    return () => offs.forEach((off) => off());
  }, [engine, view]);
  return null;
}

const subscribeToDayChanges = (notify: () => void) => {
  const id = setInterval(notify, 60_000);
  const onVisible = () => { if (!document.hidden) notify(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
};

/** Today's local date; re-read every minute and when the app returns to the foreground (TODAY moves at midnight). */
function useTodayDate(read: () => CalendarDate): CalendarDate {
  return useSyncExternalStore(subscribeToDayChanges, read);
}
