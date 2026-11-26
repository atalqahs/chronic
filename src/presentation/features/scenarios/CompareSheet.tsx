import type { TimelineId } from '@/domain/model/timeline';
import { formatDate, t } from '@/localization/i18n';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument } from '../../state/hooks';
import { openSheet } from '../../state/viewStore';

/** Side-by-side comparison of scenarios against their shared base. */
export function CompareSheet({ scenarioIds }: { scenarioIds: readonly TimelineId[] }) {
  const { service, view } = useApp();
  const doc = useDocument((s) => s.document);
  const rows = service.scenarios.compare(scenarioIds);
  return (
    <Sheet tall title={t.scenario.compareTitle} label={t.scenario.compareTitle} onClose={() => openSheet(view, { type: 'timelines' })}>
      <div className="chr-compare" role="table" style={{ '--cols': scenarioIds.length + 2 } as React.CSSProperties}>
        <div className="chr-compare__row chr-compare__head" role="row">
          <span role="columnheader" />
          <span role="columnheader">{t.scenario.base}</span>
          {scenarioIds.map((id) => <span key={id} role="columnheader">{doc.timelines[id]?.name}</span>)}
        </div>
        {rows.map((r) => (
          <div key={r.originId ?? r.title + Object.keys(r.cells).join()} className="chr-compare__row" role="row">
            <span role="rowheader" className="chr-compare__title">{r.title}</span>
            <span role="cell" className="chr-mono">{r.base ? formatDate(r.base.date) : t.scenario.absent}</span>
            {scenarioIds.map((id) => {
              const c = r.cells[id];
              return (
                <span key={id} role="cell" className={`chr-mono chr-compare__cell is-${c?.state ?? 'absent'}`}>
                  {c?.date ? formatDate(c.date) : t.scenario.absent}
                  <small>{c ? t.scenario[c.state] : ''}</small>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="chr-inline-actions">
        {scenarioIds.map((id) => (
          <button key={id} type="button" className="chr-btn chr-btn--quiet" onClick={() => openSheet(view, { type: 'review', scenarioId: id })}>
            {t.scenario.review} · {doc.timelines[id]?.name}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
