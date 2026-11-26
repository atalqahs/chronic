import { itemsOf, subTimelineOf } from '@/domain/model/document';
import type { ItemId } from '@/domain/model/item';
import { findConflicts } from '@/domain/rules/dependencies';
import { daysBetween } from '@/domain/time/calendarDate';
import { formatDate, t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument } from '../../state/hooks';
import { closeSheet, openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';
import { useTimelineNavigation } from '../timelines/useTimelineNavigation';
import { markerColor } from '../../scene/buildSceneModel';

export function ItemDetails({ id }: { id: ItemId }) {
  const { service, view } = useApp();
  const doc = useDocument((s) => s.document);
  const { goTo } = useTimelineNavigation();
  const item = doc.items[id];
  if (!item) return null;
  const timeline = doc.timelines[item.timelineId];
  const siblings = itemsOf(doc, item.timelineId);
  const byId = new Map(siblings.map((i) => [i.id, i]));
  const dependents = siblings.filter((i) => i.dependsOn.some((d) => d.itemId === id));
  const conflicts = findConflicts(siblings).filter((c) => c.itemId === id);
  const sub = subTimelineOf(doc, id);
  const category = item.categoryId ? doc.categories[item.categoryId] : undefined;
  const variance = item.actualDate ? daysBetween(item.date, item.actualDate) : null;
  const close = () => { view.setState((s) => ({ ...s, selectedId: null })); closeSheet(view); };

  const remove = async () => {
    if (!window.confirm(t.details.deleteConfirm)) return;
    const r = await run(view, service.items.remove(id), t.toast.deleted);
    if (r.ok) close();
  };
  const createSub = async () => {
    const r = await run(view, service.timelines.createSub(id, t.details.subName(item.title)));
    if (r.ok) goTo(r.value, 'enter');
  };

  return (
    <Sheet label={item.title} onClose={close} title={
      <span className="chr-details__title" style={{ '--accent': markerColor(item, doc.categories) } as React.CSSProperties}>
        <i className={`chr-kind chr-kind--${item.kind}`} />{item.title}
      </span>}
      footer={<>
        <Button icon="trash" variant="danger" onClick={() => void remove()} aria-label={t.actions.delete} />
        <Button icon="pulse" onClick={() => openSheet(view, { type: 'impact', id })}>{t.actions.simulate}</Button>
        <Button icon="edit" variant="primary" onClick={() => openSheet(view, { type: 'edit', id, kind: item.kind })}>{t.actions.edit}</Button>
      </>}>
      <dl className="chr-facts">
        <div><dt>{t.form.kind}</dt><dd>{t.kinds[item.kind]}{timeline?.kind === 'sandbox' ? ` · ${t.timelines.sandboxBadge}` : ''}</dd></div>
        <div><dt>{t.form.status}</dt><dd><span className={`chr-status chr-status--${item.status}`}>{t.statuses[item.status]}</span></dd></div>
        <div><dt>{t.form.planned}</dt><dd className="chr-mono">{formatDate(item.date, item.precision)}{item.endDate ? ` ← ${formatDate(item.endDate, item.precision)}` : ''}</dd></div>
        {item.actualDate && (
          <div><dt>{t.form.actual}</dt><dd className="chr-mono">{formatDate(item.actualDate)}{item.actualEndDate ? ` ← ${formatDate(item.actualEndDate)}` : ''}
            {variance !== null && <small className="chr-variance"> {t.form.variance(variance)}</small>}</dd></div>
        )}
        <div><dt>{t.form.importance}</dt><dd><span className="chr-importance chr-importance--static">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= item.importance ? 'is-on' : ''} />)}</span></dd></div>
        {category && <div><dt>{t.form.category}</dt><dd><i className="chr-chip__swatch" style={{ background: category.color }} /> {category.name}</dd></div>}
      </dl>

      {(item.dependsOn.length > 0 || dependents.length > 0) && (
        <section className="chr-section">
          {item.dependsOn.length > 0 && <>
            <h3>{t.details.dependsOn}</h3>
            <ul className="chr-list">{item.dependsOn.map((d) => <li key={d.itemId}>{byId.get(d.itemId)?.title ?? '—'} <small className="chr-muted">{d.kind === 'finish-start' ? t.form.depFinishStart : t.form.depStartStart}{d.lagDays ? ` +${d.lagDays}` : ''}</small></li>)}</ul>
          </>}
          {dependents.length > 0 && <>
            <h3>{t.details.dependents}</h3>
            <ul className="chr-list">{dependents.map((d) => <li key={d.id}>{d.title}</li>)}</ul>
          </>}
          {conflicts.length > 0 && <p className="chr-warning" role="alert">{t.details.conflicts}: {conflicts.map((c) => byId.get(c.dependsOnId)?.title ?? c.dependsOnId).join('، ')}</p>}
        </section>
      )}

      <section className="chr-section">
        <h3>{t.form.notes}</h3>
        <p className={`chr-notes ${item.notes ? '' : 'chr-muted'}`}>{item.notes || t.details.noNotes}</p>
      </section>

      {timeline?.kind !== 'sandbox' && (
        <section className="chr-section">
          <h3>{t.details.subTimeline}</h3>
          {sub
            ? <Button icon="enter" variant="primary" onClick={() => goTo(sub.id, 'enter')}>{t.details.openSub} · {itemsOf(doc, sub.id).length}</Button>
            : <Button icon="branch" onClick={() => void createSub()}>{t.details.createSub}</Button>}
        </section>
      )}
    </Sheet>
  );
}
