import { MAIN_TIMELINE_ID } from '@/domain/model/timeline';
import { fromDayNumber } from '@/domain/time/calendarDate';
import { formatDate, t } from '@/localization/i18n';
import { Icon } from '../../components/Icon';
import { useApp, useDocument, useView } from '../../state/hooks';
import { useTimelineNavigation } from '../timelines/useTimelineNavigation';

export function TopBar() {
  const camera = useView((s) => s.camera);
  const timelineId = useView((s) => s.timelineId);
  const timeline = useDocument((s) => s.document.timelines[timelineId]);
  const { goTo } = useTimelineNavigation();
  const { view } = useApp();
  const focus = camera ? formatDate(fromDayNumber(Math.round(camera.focusDay))) : '';
  const parentId = timeline?.kind === 'sub' ? timeline.parentTimelineId : timeline?.kind === 'sandbox' ? timeline.baseTimelineId : null;

  return (
    <header className="chr-topbar">
      <div className="chr-topbar__brand">
        <span className="chr-wordmark" dir="ltr">CHRONOS</span>
        {timeline && timeline.id !== MAIN_TIMELINE_ID && (
          <button type="button" className="chr-crumb" onClick={() => view.setState((s) => ({ ...s, sheet: { type: 'timelines' } }))}>
            {timeline.name}
          </button>
        )}
      </div>
      <div className="chr-topbar__focus" aria-live="off">
        <span className="chr-mono">{focus}</span>
        {camera && <span className="chr-topbar__level">{t.zoom[camera.level]}</span>}
      </div>
      {parentId && (
        <button type="button" className="chr-backbtn" onClick={() => goTo(parentId === MAIN_TIMELINE_ID ? MAIN_TIMELINE_ID : parentId, 'exit')}>
          <Icon name="back" size={16} />
          <span>{parentId === MAIN_TIMELINE_ID ? t.actions.backToMain : t.actions.back}</span>
        </button>
      )}
    </header>
  );
}
