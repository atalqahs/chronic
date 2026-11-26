import { useEffect, useRef } from 'react';
import { itemsOf } from '@/domain/model/document';
import { t } from '@/localization/i18n';
import { Button } from './components/Button';
import { Toast } from './components/Toast';
import { Dock } from './features/hud/Dock';
import { ScenarioBanner } from './features/hud/ScenarioBanner';
import { TopBar } from './features/hud/TopBar';
import { ZoomRail } from './features/hud/ZoomRail';
import { SheetHost } from './features/SheetHost';
import { SceneBridge } from './scene/SceneBridge';
import { useApp, useDocument, useView } from './state/hooks';
import { openSheet } from './state/viewStore';

function EngineHost() {
  const { engine, view } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    try {
      engine.mount(ref.current);
      requestAnimationFrame(() => engine.playIntro());
    } catch {
      view.setState((s) => ({ ...s, sceneError: 'webgl' }));
    }
  }, [engine, view]);
  return <div ref={ref} className="chr-stage" data-testid="stage" />;
}

function EmptyState({ onLoadDemo }: { onLoadDemo: () => void }) {
  const { view } = useApp();
  const timelineId = useView((s) => s.timelineId);
  const empty = useDocument((s) => itemsOf(s.document, timelineId).length === 0);
  const idle = useView((s) => s.sheet.type === 'none');
  if (!empty || !idle) return null;
  return (
    <div className="chr-empty">
      <p className="chr-empty__title">{t.empty.title}</p>
      <p className="chr-empty__body">{t.empty.body}</p>
      <div className="chr-inline-actions">
        <Button variant="primary" icon="plus" onClick={() => openSheet(view, { type: 'create' })}>{t.actions.create}</Button>
        <Button onClick={onLoadDemo}>{t.empty.demo}</Button>
      </div>
    </div>
  );
}

function SceneNotice() {
  const error = useView((s) => s.sceneError);
  const storageError = useDocument((s) => s.lastError);
  if (!error && !storageError) return null;
  return <div className="chr-notice" role="alert">{error === 'webgl' ? t.errors.webgl : error === 'contextLost' ? t.errors.contextLost : t.errors.storage}</div>;
}

export function AppShell({ onLoadDemo, storageWarning }: { onLoadDemo: () => void; storageWarning: string | null }) {
  return (
    <div className="chr-app">
      <EngineHost />
      <SceneBridge />
      <div className="chr-hud">
        <TopBar />
        <ScenarioBanner />
        <ZoomRail />
        <EmptyState onLoadDemo={onLoadDemo} />
        <Dock />
      </div>
      <SheetHost onLoadDemo={onLoadDemo} />
      <SceneNotice />
      {storageWarning && <div className="chr-notice chr-notice--top" role="alert">{storageWarning}</div>}
      <Toast />
    </div>
  );
}
