import { t } from '@/localization/i18n';
import { useApp, useDocument, useView } from '../../state/hooks';
import { openSheet } from '../../state/viewStore';

export function ScenarioBanner() {
  const { view } = useApp();
  const timelineId = useView((s) => s.timelineId);
  const timeline = useDocument((s) => s.document.timelines[timelineId]);
  if (timeline?.kind !== 'sandbox') return null;
  return (
    <div className="chr-banner" role="status">
      <span className="chr-banner__dot" />
      <span className="chr-banner__text">{t.scenario.banner}</span>
      {timeline.baseTimelineId && (
        <button type="button" className="chr-banner__action" onClick={() => openSheet(view, { type: 'review', scenarioId: timeline.id })}>
          {t.scenario.review}
        </button>
      )}
    </div>
  );
}
