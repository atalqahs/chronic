import { useState } from 'react';
import { itemsOf, scenariosOf } from '@/domain/model/document';
import { MAIN_TIMELINE_ID, type TimelineId } from '@/domain/model/timeline';
import { t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Chips, Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument, useView } from '../../state/hooks';
import { closeSheet, openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';
import { useTimelineNavigation } from './useTimelineNavigation';

/** Navigation hub: main ↔ sub-timelines, scenarios of the current subject, and timeline notes. */
export function TimelinesSheet() {
  const { service, view } = useApp();
  const doc = useDocument((s) => s.document);
  const currentId = useView((s) => s.timelineId);
  const { goTo } = useTimelineNavigation();
  const current = doc.timelines[currentId];
  const baseId: TimelineId = current?.kind === 'sandbox' ? (current.baseTimelineId ?? MAIN_TIMELINE_ID) : currentId;
  const scenarios = scenariosOf(doc, baseId);
  const subs = Object.values(doc.timelines).filter((tl) => tl.kind === 'sub');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'copy' | 'empty'>('copy');
  const [compare, setCompare] = useState<TimelineId[]>([]);
  const [notes, setNotes] = useState(current?.notes ?? '');

  const create = async () => {
    const r = await run(view, service.timelines.createSandbox(baseId, name.trim() || t.timelines.defaultScenarioName(scenarios.length + 1), mode === 'copy'));
    if (r.ok) goTo(r.value, 'enter');
  };
  const remove = async (id: TimelineId) => {
    if (!window.confirm(t.timelines.deleteConfirm)) return;
    const r = await run(view, service.timelines.remove(id), t.toast.deleted);
    if (r.ok && id === currentId) goTo(MAIN_TIMELINE_ID, 'exit');
  };
  const row = (id: TimelineId, label: string, extra?: React.ReactNode) => (
    <li key={id} className={id === currentId ? 'is-current' : ''}>
      <button type="button" className="chr-tl__open" onClick={() => goTo(id, id === MAIN_TIMELINE_ID ? 'exit' : 'enter')}>
        <span>{label}</span><small className="chr-muted">{t.timelines.items(itemsOf(doc, id).length)}</small>
      </button>
      {extra}
    </li>
  );

  return (
    <Sheet title={t.timelines.title} label={t.timelines.title} tall onClose={() => closeSheet(view)}>
      <ul className="chr-tl">{row(MAIN_TIMELINE_ID, doc.timelines[MAIN_TIMELINE_ID]?.name ?? t.mainTimeline)}</ul>

      <h3 className="chr-h3">{t.timelines.subs}</h3>
      {subs.length === 0 ? <p className="chr-muted">{t.timelines.noSubs}</p> : (
        <ul className="chr-tl">{subs.map((s) => row(s.id, s.name, <button type="button" className="chr-tl__del" aria-label={t.actions.delete} onClick={() => void remove(s.id)}><Icon name="trash" size={16} /></button>))}</ul>
      )}

      <h3 className="chr-h3">{t.timelines.scenarios} · {doc.timelines[baseId]?.name}</h3>
      {scenarios.length === 0 ? <p className="chr-muted">{t.timelines.noScenarios}</p> : (
        <ul className="chr-tl">
          {scenarios.map((s) => row(s.id, s.name, <>
            <input type="checkbox" className="chr-tl__check" aria-label={t.actions.compare} checked={compare.includes(s.id)}
              onChange={(e) => setCompare((c) => (e.target.checked ? [...c, s.id] : c.filter((x) => x !== s.id)))} />
            <button type="button" className="chr-tl__del" aria-label={t.actions.delete} onClick={() => void remove(s.id)}><Icon name="trash" size={16} /></button>
          </>))}
        </ul>
      )}
      {scenarios.length > 0 && (
        <div className="chr-inline-actions">
          <Button icon="compare" disabled={compare.length < 1} onClick={() => openSheet(view, { type: 'compare', scenarioIds: compare })}>{t.actions.compare}</Button>
        </div>
      )}

      <div className="chr-card-quiet">
        <Field label={t.timelines.scenarioName}>{(id) => <input id={id} value={name} placeholder={t.timelines.defaultScenarioName(scenarios.length + 1)} onChange={(e) => setName(e.target.value)} />}</Field>
        <Chips label={t.timelines.newScenario} value={[mode]} onChange={([m]) => m && setMode(m)}
          options={[{ value: 'copy', label: t.timelines.fromCurrent }, { value: 'empty', label: t.timelines.fromScratch }]} />
        <Button icon="branch" variant="primary" onClick={() => void create()}>{t.timelines.newScenario}</Button>
      </div>

      {current && (
        <div className="chr-card-quiet">
          <Field label={`${t.timelines.notes} · ${current.name}`}>
            {(id) => <textarea id={id} rows={3} value={notes} placeholder={t.form.notesPlaceholder} onChange={(e) => setNotes(e.target.value)} />}
          </Field>
          <Button disabled={notes === current.notes} onClick={() => void run(view, service.timelines.update(current.id, { notes }), t.toast.saved)}>{t.actions.save}</Button>
        </div>
      )}
    </Sheet>
  );
}
