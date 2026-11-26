import { canRedo, canUndo } from '@/application/documentStore';
import { t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument } from '../../state/hooks';
import { openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';

const timeFormat = new Intl.DateTimeFormat('ar-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });

export function HistorySheet() {
  const { service, view } = useApp();
  const history = useDocument((s) => s.history);
  const cursor = useDocument((s) => s.cursor);
  const undoable = useDocument(canUndo);
  const redoable = useDocument(canRedo);
  return (
    <Sheet tall title={t.history.title} label={t.history.title} onClose={() => openSheet(view, { type: 'settings' })}
      footer={<>
        <Button icon="undo" disabled={!undoable} onClick={() => void run(view, service.history.undo(), t.toast.undone)}>{t.actions.undo}</Button>
        <Button icon="redo" disabled={!redoable} onClick={() => void run(view, service.history.redo(), t.toast.redone)}>{t.actions.redo}</Button>
      </>}>
      {history.length === 0 ? <p className="chr-muted">{t.history.empty}</p> : (
        <ol className="chr-history">
          {[...history].reverse().map((h) => (
            <li key={h.seq} className={`${h.seq > cursor ? 'is-undone' : ''} ${h.seq === cursor ? 'is-current' : ''}`}>
              <span>{t.history.actions[h.changeSet.label.action]}{h.changeSet.label.subject ? ` — ${h.changeSet.label.subject}` : ''}</span>
              <small className="chr-muted">{timeFormat.format(h.at)}{h.seq > cursor ? ` · ${t.history.undone}` : h.seq === cursor ? ` · ${t.history.current}` : ''}</small>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}
