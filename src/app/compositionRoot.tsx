import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createChronosService } from '@/application/chronosService';
import type { DocumentRepository } from '@/application/ports';
import type { HexColor } from '@/domain/model/category';
import { applyCssTokens } from '@/design-system/applyCssTokens';
import { categorySwatches } from '@/design-system/tokens';
import { createEngine } from '@/graphics/createEngine';
import { requestPersistentStorage } from '@/infrastructure/browser/persistence';
import { systemClock, cryptoIds } from '@/infrastructure/clock/systemClock';
import { openDatabase } from '@/infrastructure/indexeddb/database';
import { createIdbRepository } from '@/infrastructure/indexeddb/idbRepository';
import { createMemoryRepository } from '@/infrastructure/memory/memoryRepository';
import { LOCALE, t } from '@/localization/i18n';
import { applyCssMotion } from '@/motion/css';
import { AppShell } from '@/presentation/AppShell';
import { run } from '@/presentation/features/shared/feedback';
import { AppContext, type AppServices } from '@/presentation/state/hooks';
import { createViewStore, showToast } from '@/presentation/state/viewStore';
import { buildDemoChangeSet } from './demoData';

/**
 * Composition Root: the only place that knows every concrete implementation.
 * storage → application service → graphics engine → React UI.
 */
export async function bootstrap(container: HTMLElement): Promise<void> {
  document.documentElement.lang = LOCALE.lang;
  document.documentElement.dir = LOCALE.dir;
  applyCssTokens();
  applyCssMotion();

  let repository: DocumentRepository;
  let storageWarning: string | null = null;
  try {
    const db = await openDatabase(indexedDB, { onVersionChange: () => alert(t.errors.newVersion) });
    repository = createIdbRepository(db, { onCorruptRecord: (store, id) => console.warn(`CHRONOS: skipped corrupt record ${store}/${String(id)}`) });
  } catch (e) {
    console.warn('CHRONOS: IndexedDB unavailable, using memory storage', e);
    repository = createMemoryRepository();
    storageWarning = t.errors.storageUnavailable;
  }

  const service = createChronosService({ repository, clock: systemClock, ids: cryptoIds });
  await service.init({
    mainTimelineName: t.mainTimeline,
    categories: t.defaultCategories.map((name, i) => ({ name, color: (categorySwatches[i] ?? categorySwatches[0]) as HexColor })),
  });

  let persistence: Promise<Awaited<ReturnType<typeof requestPersistentStorage>>> | null = null;
  const services: AppServices = {
    service,
    view: createViewStore(),
    engine: createEngine(),
    persistence: () => (persistence ??= requestPersistentStorage()),
  };
  void services.persistence();

  const loadDemo = () => void run(services.view, service.loadDemo(buildDemoChangeSet)).then((r) => {
    if (r.ok) { showToast(services.view, t.toast.created); services.engine.goToday(); }
  });

  if (new URLSearchParams(location.search).has('debug') || import.meta.env.DEV) {
    Object.assign(window, { __chronos: { service, view: services.view, engine: services.engine } });
  }

  createRoot(container).render(
    <StrictMode>
      <AppContext.Provider value={services}>
        <AppShell onLoadDemo={loadDemo} storageWarning={storageWarning} />
      </AppContext.Provider>
    </StrictMode>,
  );
}
