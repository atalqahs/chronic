import { useMemo, useState } from 'react';
import type { ItemId } from '@/domain/model/item';
import type { ShiftMode } from '@/domain/simulation/impact';
import { formatDate, t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Chips } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument } from '../../state/hooks';
import { openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';

/** What-if: advance/delay an item and see the cascade. Nothing is written until "commit". */
export function ImpactSheet({ id }: { id: ItemId }) {
  const { service, view } = useApp();
  const doc = useDocument((s) => s.document);
  const [delta, setDelta] = useState(30);
  const [mode, setMode] = useState<ShiftMode>('push');
  const result = useMemo(() => service.simulation.simulate(id, delta, mode), [service, id, delta, mode, doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const item = doc.items[id];
  if (!item || !result) return null;
  const title = (iid: string) => doc.items[iid]?.title ?? iid;

  const commit = async () => {
    const r = await run(view, service.simulation.commit(id, delta, mode), t.impact.committed);
    if (r.ok) openSheet(view, { type: 'details', id });
  };

  return (
    <Sheet tall title={`${t.impact.title} · ${item.title}`} label={t.impact.title} onClose={() => openSheet(view, { type: 'details', id })}
      footer={<Button variant="primary" icon="check" disabled={delta === 0 || result.changes.length === 0} onClick={() => void commit()}>{t.impact.commit}</Button>}>
      <p className="chr-muted">{t.impact.note}</p>
      <div className="chr-shift">
        <Button onClick={() => setDelta((d) => d - 7)}>−7</Button>
        <label className="chr-shift__value">
          <input type="number" inputMode="numeric" value={delta} aria-label={t.impact.shiftBy} onChange={(e) => setDelta(Math.trunc(Number(e.target.value) || 0))} />
          <span>{delta < 0 ? t.impact.advance : t.impact.delay}</span>
        </label>
        <Button onClick={() => setDelta((d) => d + 7)}>+7</Button>
      </div>
      <input type="range" min={-365} max={365} value={delta} aria-label={t.impact.shiftBy} className="chr-range" onChange={(e) => setDelta(Number(e.target.value))} />
      <Chips label={t.impact.title} value={[mode]} onChange={([m]) => m && setMode(m)}
        options={[{ value: 'push', label: t.impact.modePush }, { value: 'preserve-gaps', label: t.impact.modePreserve }]} />
      <h3 className="chr-h3">{t.impact.affected}</h3>
      {result.changes.length <= 1 && <p className="chr-muted">{t.impact.none}</p>}
      <table className="chr-table">
        <thead><tr><th /><th>{t.impact.current}</th><th>{t.impact.proposed}</th><th>{t.impact.delta}</th></tr></thead>
        <tbody>
          {result.changes.map((c) => (
            <tr key={c.itemId} className={c.reason === 'direct' ? 'is-direct' : ''}>
              <td>{title(c.itemId)}</td>
              <td className="chr-mono">{formatDate(c.from)}</td>
              <td className="chr-mono">{formatDate(c.to)}</td>
              <td className="chr-mono">{t.scenario.dateShift(c.delta)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {result.conflicts.length > 0 && (
        <div className="chr-warning" role="alert">
          <h3>{t.impact.conflicts}</h3>
          <ul>{result.conflicts.map((c, i) => (
            <li key={i}>{title(c.itemId)} — {c.kind === 'pinned' ? t.impact.pinned : c.kind === 'missing' ? t.impact.missing : t.impact.violation} ({title(c.dependsOnId)})</li>
          ))}</ul>
        </div>
      )}
      {result.affectedDependencies.length > 0 && <p className="chr-muted">{t.scenario.affectedDeps}: {result.affectedDependencies.length}</p>}
    </Sheet>
  );
}
