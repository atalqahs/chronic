import { useMemo, useState } from 'react';
import type { TimelineId } from '@/domain/model/timeline';
import type { ChangeKey, DiffEntry } from '@/domain/scenarios/diff';
import { formatDate, t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument } from '../../state/hooks';
import { closeSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';

const entryTitle = (e: DiffEntry) => (e.kind === 'removed' ? e.base.title : e.item.title);

/** Full preview before applying a scenario; supports partial selection with dependency closure checks. */
export function ReviewSheet({ scenarioId }: { scenarioId: TimelineId }) {
  const { service, view } = useApp();
  const doc = useDocument((s) => s.document);
  const diff = useMemo(() => service.scenarios.diff(scenarioId), [service, scenarioId, doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selected, setSelected] = useState<ChangeKey[]>(() => diff.entries.map((e) => e.key));
  const all = selected.length === diff.entries.length;
  const preview = useMemo(() => (selected.length ? service.scenarios.preview(scenarioId, all ? 'all' : selected) : null),
    [service, scenarioId, selected, all, doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const blockers = preview && !preview.ok ? preview.error : [];
  const warnings = preview?.ok ? preview.value.warnings : [];
  const toggle = (k: ChangeKey) => setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));

  const apply = async () => {
    if (!window.confirm(t.scenario.confirmApply)) return;
    const r = await run(view, service.scenarios.apply(scenarioId, all ? 'all' : selected), t.scenario.applied);
    if (r.ok) closeSheet(view);
  };
  const base = diff.baseTimelineId ? doc.timelines[diff.baseTimelineId] : undefined;

  return (
    <Sheet tall label={t.scenario.previewTitle} onClose={() => closeSheet(view)}
      title={`${t.scenario.previewTitle} · ${doc.timelines[scenarioId]?.name ?? ''}`}
      footer={diff.entries.length > 0 ? (
        <Button variant="primary" icon="check" disabled={!preview?.ok} onClick={() => void apply()}>
          {all ? t.scenario.applyAll : t.scenario.applySelected(selected.length)}
        </Button>) : undefined}>
      <p className="chr-muted">{t.scenario.base}: {base?.name}</p>
      {diff.entries.length === 0 ? <p className="chr-muted">{t.scenario.noChanges}</p> : (
        <>
          <div className="chr-inline-actions">
            <Button onClick={() => setSelected(diff.entries.map((e) => e.key))}>{t.scenario.selectAll}</Button>
            <Button onClick={() => setSelected([])}>{t.scenario.selectNone}</Button>
          </div>
          <ul className="chr-diff">
            {diff.entries.map((e) => (
              <li key={e.key} className={`chr-diff__row chr-diff__row--${e.kind}`}>
                <label>
                  <input type="checkbox" checked={selected.includes(e.key)} onChange={() => toggle(e.key)} />
                  <span className="chr-diff__tag">{t.scenario[e.kind]}</span>
                  <span className="chr-diff__title">{entryTitle(e)}</span>
                </label>
                <span className="chr-mono chr-muted chr-diff__dates">
                  {e.kind === 'modified' && <>{formatDate(e.base.date)} → {formatDate(e.item.date)} {e.dateDelta !== 0 && <b>{t.scenario.dateShift(e.dateDelta)}</b>}</>}
                  {e.kind === 'added' && formatDate(e.item.date)}
                  {e.kind === 'removed' && formatDate(e.base.date)}
                </span>
              </li>
            ))}
          </ul>
          {diff.affectedDependencies.length > 0 && <p className="chr-muted">{t.scenario.affectedDeps}: {diff.affectedDependencies.length}</p>}
          {blockers.length > 0 && (
            <div className="chr-warning" role="alert">
              <ul>{blockers.map((b, i) => <li key={i}>{t.scenario.blockers[b.code]}{'key' in b ? ` — ${titleFor(diff.entries, b.key)}` : ''}</li>)}</ul>
              <Button onClick={() => setSelected(service.scenarios.requiredKeys(scenarioId, selected))}>{t.scenario.includeRequired}</Button>
            </div>
          )}
          {warnings.length > 0 && <p className="chr-warning">{t.scenario.pinnedWarning} ({warnings.length})</p>}
        </>
      )}
    </Sheet>
  );
}

const titleFor = (entries: readonly DiffEntry[], key: ChangeKey) => {
  const e = entries.find((x) => x.key === key);
  return e ? entryTitle(e) : '';
};
