import { useState } from 'react';
import type { ServiceError } from '@/application/errors';
import type { HexColor } from '@/domain/model/category';
import { itemsOf } from '@/domain/model/document';
import type { ItemId, ItemKind } from '@/domain/model/item';
import { ITEM_STATUSES } from '@/domain/model/status';
import { fromDayNumber, toDayNumber } from '@/domain/time/calendarDate';
import { categorySwatches } from '@/design-system/tokens';
import { t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Chips, Field } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument, useView } from '../../state/hooks';
import { closeSheet, openSheet, showToast } from '../../state/viewStore';
import { describeError, fieldErrors } from '../shared/feedback';
import { DependencyEditor } from './DependencyEditor';
import { initialForm, toDraft, useItemForm } from './useItemDraft';

export function ItemForm({ id, kind }: { id: ItemId | null; kind: ItemKind }) {
  const { service, view, engine } = useApp();
  const doc = useDocument((s) => s.document);
  const timelineId = useView((s) => s.timelineId);
  const existing = id ? doc.items[id] : undefined;
  const focusDay = view.getState().camera?.focusDay ?? engine.getView().focusDay;
  const { form, set } = useItemForm(() => initialForm(existing, kind, fromDayNumber(Math.round(focusDay))));
  const [error, setError] = useState<ServiceError | null>(null);
  const errors = fieldErrors(error);
  const categories = Object.values(doc.categories).sort((a, b) => a.order - b.order);
  const siblings = itemsOf(doc, existing?.timelineId ?? timelineId).filter((i) => i.id !== id);

  const submit = async () => {
    const parsed = toDraft(form);
    if (!parsed.ok) { setError({ code: 'validation', issues: [{ field: parsed.field, code: 'invalid' }] }); return; }
    const r = id ? await service.items.update(id, parsed.draft) : await service.items.create(timelineId, parsed.draft);
    if (!r.ok) {
      setError(r.error);
      if (r.error.code !== 'validation' && r.error.code !== 'cycle') showToast(view, describeError(r.error), 'error');
      return;
    }
    const savedId = id ?? (r.value as ItemId);
    showToast(view, id ? t.toast.saved : t.toast.created);
    view.setState((s) => ({ ...s, selectedId: savedId }));
    openSheet(view, { type: 'details', id: savedId });
    engine.flyTo(toDayNumber(parsed.draft.actualDate ?? parsed.draft.date));
  };

  const isPeriod = form.kind === 'period';
  const title = existing ? `${t.actions.edit} · ${t.kinds[form.kind]}` : t.kindsCreate[form.kind];
  return (
    <Sheet title={title} label={title} tall onClose={() => (id ? openSheet(view, { type: 'details', id }) : closeSheet(view))}
      footer={<><Button variant="quiet" onClick={() => closeSheet(view)}>{t.actions.cancel}</Button><Button variant="primary" onClick={() => void submit()}>{t.actions.save}</Button></>}>
      <form className="chr-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label={t.form.title} error={errors['title']}>
          {(fid) => <input id={fid} value={form.title} maxLength={120} autoFocus={!existing} onChange={(e) => set('title', e.target.value)} enterKeyHint="done" />}
        </Field>
        <Chips label={t.form.kind} value={[form.kind]} onChange={([k]) => k && set('kind', k)}
          options={(['event', 'milestone', 'period'] as const).map((k) => ({ value: k, label: t.kinds[k] }))} />
        <div className="chr-form__row">
          <Field label={isPeriod ? t.form.startDate : t.form.date} error={errors['date']}>
            {(fid) => <input id={fid} type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />}
          </Field>
          {isPeriod && (
            <Field label={t.form.endDate} error={errors['endDate']}>
              {(fid) => <input id={fid} type="date" value={form.endDate} min={form.date} onChange={(e) => set('endDate', e.target.value)} />}
            </Field>
          )}
        </div>
        <Field label={t.form.precision}>
          {(fid) => (
            <select id={fid} value={form.precision} onChange={(e) => set('precision', e.target.value as typeof form.precision)}>
              {(['day', 'month', 'year'] as const).map((p) => <option key={p} value={p}>{t.precision[p]}</option>)}
            </select>
          )}
        </Field>
        <Chips label={t.form.status} value={[form.status]} onChange={([s]) => s && set('status', s)}
          options={ITEM_STATUSES.map((s) => ({ value: s, label: t.statuses[s] }))} />
        <div className="chr-form__row">
          <Field label={t.form.actualDate} error={errors['actualDate']}>
            {(fid) => <input id={fid} type="date" value={form.actualDate} onChange={(e) => set('actualDate', e.target.value)} />}
          </Field>
          {isPeriod && (
            <Field label={t.form.actualEndDate} error={errors['actualEndDate']}>
              {(fid) => <input id={fid} type="date" value={form.actualEndDate} onChange={(e) => set('actualEndDate', e.target.value)} />}
            </Field>
          )}
        </div>
        <div className="chr-field">
          <span className="chr-field__label">{t.form.importance}</span>
          <div className="chr-importance" role="radiogroup" aria-label={t.form.importance}>
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={form.importance === n} aria-label={String(n)}
                className={n <= form.importance ? 'is-on' : ''} onClick={() => set('importance', n)} />
            ))}
          </div>
        </div>
        <Chips label={t.form.category} value={[form.categoryId ?? '']} onChange={([c]) => set('categoryId', c ? c : null)}
          options={[{ value: '', label: t.form.noCategory }, ...categories.map((c) => ({ value: c.id, label: c.name, color: c.color }))]} />
        <div className="chr-field">
          <span className="chr-field__label">{t.form.color}</span>
          <div className="chr-swatches">
            <button type="button" className={`chr-swatch chr-swatch--none ${form.color === null ? 'is-on' : ''}`} onClick={() => set('color', null)} aria-label={t.form.useCategoryColor} />
            {categorySwatches.map((c) => (
              <button key={c} type="button" className={`chr-swatch ${form.color === c ? 'is-on' : ''}`} style={{ background: c }} aria-label={c} onClick={() => set('color', c as HexColor)} />
            ))}
          </div>
        </div>
        <DependencyEditor value={form.dependsOn} onChange={(d) => set('dependsOn', d)} candidates={siblings} error={errors['dependsOn']} />
        <Field label={t.form.notes} error={errors['notes']}>
          {(fid) => <textarea id={fid} rows={4} value={form.notes} placeholder={t.form.notesPlaceholder} onChange={(e) => set('notes', e.target.value)} />}
        </Field>
      </form>
    </Sheet>
  );
}
