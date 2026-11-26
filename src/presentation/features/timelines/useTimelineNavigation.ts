import { useCallback } from 'react';
import type { TimelineId } from '@/domain/model/timeline';
import { useApp } from '../../state/hooks';

/** Switches the displayed timeline with the engine's cinematic dive (scene swaps at the dark midpoint). */
export function useTimelineNavigation() {
  const { engine, view } = useApp();
  const goTo = useCallback((timelineId: TimelineId, direction: 'enter' | 'exit' = 'enter') => {
    if (view.getState().timelineId === timelineId) return;
    void engine.transition(direction, () => {
      view.setState((s) => ({ ...s, timelineId, selectedId: null, sheet: { type: 'none' } }));
    });
  }, [engine, view]);
  return { goTo };
}
