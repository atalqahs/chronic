import { useEffect, useState } from 'react';
import type { QualitySetting, ReducedMotionSetting } from '@/application/settings';
import { t } from '@/localization/i18n';
import { Button } from '../../components/Button';
import { Chips } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument, useView } from '../../state/hooks';
import type { PersistenceStatus } from '../../state/persistence';
import { closeSheet, openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';

export function SettingsSheet({ onLoadDemo }: { onLoadDemo: () => void }) {
  const { service, view, persistence } = useApp();
  const settings = useDocument((s) => s.settings);
  const perf = useView((s) => s.perf);
  const [storage, setStorage] = useState<PersistenceStatus | null>(null);
  useEffect(() => { void persistence().then(setStorage); }, [persistence]);
  const update = (patch: Parameters<typeof service.settings.update>[0]) => void run(view, service.settings.update(patch));

  return (
    <Sheet tall title={t.settings.title} label={t.settings.title} onClose={() => closeSheet(view)}>
      <h3 className="chr-h3">{t.settings.quality}</h3>
      <Chips label={t.settings.quality} value={[settings.quality]} onChange={([q]) => q && update({ quality: q })}
        options={(['auto', 'low', 'medium', 'high', 'ultra'] as QualitySetting[]).map((q) => ({ value: q, label: t.settings.qualityOptions[q] }))} />
      {perf && <p className="chr-muted chr-mono">{t.settings.fps(perf.fps, t.settings.qualityOptions[perf.quality])}</p>}
      <h3 className="chr-h3">{t.settings.reducedMotion}</h3>
      <Chips label={t.settings.reducedMotion} value={[settings.reducedMotion]} onChange={([r]) => r && update({ reducedMotion: r })}
        options={(['system', 'on', 'off'] as ReducedMotionSetting[]).map((r) => ({ value: r, label: t.settings.reducedOptions[r] }))} />
      <h3 className="chr-h3">{t.settings.ambientMotion}</h3>
      <Chips label={t.settings.ambientMotion} value={[settings.ambientMotion ? 'on' : 'off']} onChange={([v]) => update({ ambientMotion: v === 'on' })}
        options={[{ value: 'on', label: t.settings.on }, { value: 'off', label: t.settings.off }]} />

      <div className="chr-menu">
        <button type="button" className="chr-menu__item" onClick={() => openSheet(view, { type: 'categories' })}>{t.settings.categories}</button>
        <button type="button" className="chr-menu__item" onClick={() => openSheet(view, { type: 'history' })}>{t.settings.history}</button>
      </div>

      <h3 className="chr-h3">{t.settings.storage}</h3>
      <p className="chr-muted">{t.settings.privacy}</p>
      {storage && <p className="chr-muted">{storage === 'persisted' ? t.settings.persisted : storage === 'best-effort' ? t.settings.bestEffort : t.settings.unsupported}</p>}
      <p className="chr-muted">{t.settings.iosNote}</p>
      <div className="chr-card-quiet">
        <p className="chr-muted">{t.settings.demoHint}</p>
        <Button onClick={onLoadDemo}>{t.settings.demo}</Button>
      </div>
    </Sheet>
  );
}
