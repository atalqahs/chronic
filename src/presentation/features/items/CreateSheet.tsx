import type { ItemKind } from '@/domain/model/item';
import { t } from '@/localization/i18n';
import { Icon, type IconName } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { useApp } from '../../state/hooks';
import { closeSheet, openSheet } from '../../state/viewStore';

const KIND_ICON: Record<ItemKind, IconName> = { event: 'dot', milestone: 'flag', period: 'span' };

export function CreateSheet() {
  const { view } = useApp();
  return (
    <Sheet title={t.create.title} label={t.create.title} onClose={() => closeSheet(view)}>
      <div className="chr-menu">
        {(['event', 'milestone', 'period'] as const).map((kind) => (
          <button key={kind} type="button" className="chr-menu__item" onClick={() => openSheet(view, { type: 'edit', id: null, kind })}>
            <Icon name={KIND_ICON[kind]} />
            <span>{t.kindsCreate[kind]}</span>
          </button>
        ))}
        <button type="button" className="chr-menu__item" onClick={() => openSheet(view, { type: 'timelines' })}>
          <Icon name="branch" />
          <span>{t.create.sandbox}</span>
        </button>
        <p className="chr-muted chr-menu__hint">{t.timelines.noSubs}</p>
      </div>
    </Sheet>
  );
}
