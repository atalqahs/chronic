import type { Dependency, DependencyKind, ItemId, TimelineItem } from '@/domain/model/item';
import { formatDate, t } from '@/localization/i18n';
import { IconButton } from '../../components/Button';

export function DependencyEditor({ value, onChange, candidates, error }: {
  value: readonly Dependency[]; onChange: (next: Dependency[]) => void; candidates: readonly TimelineItem[]; error?: string | undefined;
}) {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const available = candidates.filter((c) => !value.some((d) => d.itemId === c.id));
  const update = (i: number, patch: Partial<Dependency>) => onChange(value.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  return (
    <div className="chr-deps">
      <span className="chr-field__label">{t.form.dependencies}</span>
      {value.map((d, i) => (
        <div key={d.itemId} className="chr-deps__row">
          <select value={d.kind} onChange={(e) => update(i, { kind: e.target.value as DependencyKind })} aria-label={t.form.dependencies}>
            <option value="finish-start">{t.form.depFinishStart}</option>
            <option value="start-start">{t.form.depStartStart}</option>
          </select>
          <span className="chr-deps__target">{byId.get(d.itemId)?.title ?? '—'}</span>
          <input type="number" inputMode="numeric" className="chr-deps__lag" value={d.lagDays} aria-label={t.form.lag}
            onChange={(e) => update(i, { lagDays: Math.trunc(Number(e.target.value) || 0) })} />
          <IconButton icon="close" label={t.actions.delete} className="chr-iconbtn--small" onClick={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      {available.length > 0 && (
        <select className="chr-deps__add" value="" aria-label={t.form.addDependency}
          onChange={(e) => e.target.value && onChange([...value, { itemId: e.target.value as ItemId, kind: 'finish-start', lagDays: 0 }])}>
          <option value="">+ {t.form.addDependency}</option>
          {available.map((c) => <option key={c.id} value={c.id}>{c.title} — {formatDate(c.date, c.precision)}</option>)}
        </select>
      )}
      {error && <p className="chr-field__error" role="alert">{error}</p>}
    </div>
  );
}
