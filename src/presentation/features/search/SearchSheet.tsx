import { useMemo, useState } from 'react';
import { ITEM_KINDS } from '@/domain/model/item';
import { ITEM_STATUSES } from '@/domain/model/status';
import { EMPTY_FILTER, filterItems, isFilterActive } from '@/domain/query/search';
import { parseCalendarDate, toDayNumber } from '@/domain/time/calendarDate';
import { formatDate, t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Chips, Field } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument, useView } from '../../state/hooks';
import { closeSheet } from '../../state/viewStore';

/** Search across titles/notes plus non-destructive filters; picking a result flies the camera there. */
export function SearchSheet() {
  const { view, engine } = useApp();
  const doc = useDocument((s) => s.document);
  const filter = useView((s) => s.filter);
  const timelineId = useView((s) => s.timelineId);
  const [allTimelines, setAll] = useState(false);
  const setFilter = (patch: Partial<typeof filter>) => view.setState((s) => ({ ...s, filter: { ...s.filter, ...patch } }));
  const categories = Object.values(doc.categories).sort((a, b) => a.order - b.order);

  const results = useMemo(() => {
    const pool = Object.values(doc.items).filter((i) => (allTimelines ? true : i.timelineId === timelineId));
    return filterItems(pool, filter).slice(0, 200);
  }, [doc, filter, allTimelines, timelineId]);

  const pick = (id: string) => {
    const item = doc.items[id];
    if (!item) return;
    const go = () => {
      view.setState((s) => ({ ...s, selectedId: id, sheet: { type: 'details', id } }));
      engine.flyTo(toDayNumber(item.actualDate ?? item.date));
    };
    if (item.timelineId !== view.getState().timelineId) {
      void engine.transition('enter', () => view.setState((s) => ({ ...s, timelineId: item.timelineId }))).then(go);
    } else go();
  };

  const dateValue = (v: string) => { const r = parseCalendarDate(v); return r.ok ? r.value : null; };
  return (
    <Sheet title={t.actions.search} label={t.actions.search} tall onClose={() => closeSheet(view)}
      footer={isFilterActive(filter) ? <Button onClick={() => view.setState((s) => ({ ...s, filter: EMPTY_FILTER }))}>{t.search.reset}</Button> : undefined}>
      <input className="chr-search" type="search" value={filter.text} placeholder={t.search.placeholder} autoFocus
        onChange={(e) => setFilter({ text: e.target.value })} aria-label={t.search.placeholder} enterKeyHint="search" />
      <Chips label={t.search.kinds} multiple value={filter.kinds ?? []} onChange={(v) => setFilter({ kinds: v.length ? v : null })}
        options={ITEM_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))} />
      <Chips label={t.search.statuses} multiple value={filter.statuses ?? []} onChange={(v) => setFilter({ statuses: v.length ? v : null })}
        options={ITEM_STATUSES.map((s) => ({ value: s, label: t.statuses[s] }))} />
      {categories.length > 0 && (
        <Chips label={t.search.categories} multiple value={(filter.categoryIds ?? []).filter((c): c is string => c !== null)}
          onChange={(v) => setFilter({ categoryIds: v.length ? v : null })} options={categories.map((c) => ({ value: c.id, label: c.name, color: c.color }))} />
      )}
      <div className="chr-form__row">
        <Field label={t.search.from}>{(id) => <input id={id} type="date" value={filter.from ?? ''} onChange={(e) => setFilter({ from: dateValue(e.target.value) })} />}</Field>
        <Field label={t.search.to}>{(id) => <input id={id} type="date" value={filter.to ?? ''} onChange={(e) => setFilter({ to: dateValue(e.target.value) })} />}</Field>
      </div>
      <Chips label={t.search.allTimelines} value={[allTimelines ? 'all' : 'here']} onChange={([v]) => setAll(v === 'all')}
        options={[{ value: 'here', label: t.search.thisTimeline }, { value: 'all', label: t.search.allTimelines }]} />
      <p className="chr-muted chr-results__count">{t.search.results(results.length)}</p>
      <ul className="chr-results">
        {results.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => pick(i.id)}>
              <i className={`chr-kind chr-kind--${i.kind}`} />
              <span className="chr-results__title">{i.title}</span>
              <span className="chr-mono chr-muted">{formatDate(i.actualDate ?? i.date, i.precision)}</span>
              {allTimelines && i.timelineId !== timelineId && <small className="chr-muted">{doc.timelines[i.timelineId]?.name}</small>}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
