import { canRedo, canUndo } from '@/application/documentStore';
import { t } from '@/localization/i18n';
import { IconButton } from '../../components/Button';
import { useApp, useDocument, useView } from '../../state/hooks';
import { openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';
import { isFilterActive } from '@/domain/query/search';

export function Dock() {
  const { engine, view, service } = useApp();
  const undoable = useDocument(canUndo);
  const redoable = useDocument(canRedo);
  const sheet = useView((s) => s.sheet.type);
  const filtered = useView((s) => isFilterActive(s.filter));

  return (
    <nav className="chr-dock" aria-label="CHRONOS">
      <div className="chr-dock__history">
        <IconButton icon="undo" label={t.actions.undo} disabled={!undoable} onClick={() => void run(view, service.history.undo(), t.toast.undone)} className="chr-iconbtn--small" />
        <IconButton icon="redo" label={t.actions.redo} disabled={!redoable} onClick={() => void run(view, service.history.redo(), t.toast.redone)} className="chr-iconbtn--small" />
      </div>
      <div className="chr-dock__main">
        <IconButton icon="layers" label={t.dock.timelines} active={sheet === 'timelines'} onClick={() => openSheet(view, { type: 'timelines' })} />
        <IconButton icon="search" label={t.dock.search} active={sheet === 'search' || filtered} onClick={() => openSheet(view, { type: 'search' })} />
        <button type="button" className="chr-today" onClick={() => engine.goToday()} aria-label={t.actions.goToday}>
          <span className="chr-today__orb" />
          <span className="chr-today__label">{t.today}</span>
        </button>
        <IconButton icon="plus" label={t.dock.create} active={sheet === 'create'} onClick={() => openSheet(view, { type: 'create' })} />
        <IconButton icon="settings" label={t.actions.settings} active={sheet === 'settings'} onClick={() => openSheet(view, { type: 'settings' })} />
      </div>
    </nav>
  );
}
