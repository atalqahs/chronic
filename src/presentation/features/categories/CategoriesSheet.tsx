import { useMemo, useState } from 'react';
import type { HexColor } from '@/domain/model/category';
import { categorySwatches } from '@/design-system/tokens';
import { t } from '@/localization/i18n';
import { Button, IconButton } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useApp, useDocument } from '../../state/hooks';
import { openSheet } from '../../state/viewStore';
import { run } from '../shared/feedback';

function SwatchPicker({ value, onChange }: { value: string; onChange: (c: HexColor) => void }) {
  return (
    <div className="chr-swatches">
      {categorySwatches.map((c) => (
        <button key={c} type="button" className={`chr-swatch ${value === c ? 'is-on' : ''}`} style={{ background: c }} aria-label={c} onClick={() => onChange(c as HexColor)} />
      ))}
    </div>
  );
}

export function CategoriesSheet() {
  const { service, view } = useApp();
  const record = useDocument((s) => s.document.categories);
  const categories = useMemo(() => Object.values(record).sort((a, b) => a.order - b.order), [record]);
  const [name, setName] = useState('');
  const [color, setColor] = useState<HexColor>(categorySwatches[0] as HexColor);

  return (
    <Sheet tall title={t.categories.title} label={t.categories.title} onClose={() => openSheet(view, { type: 'settings' })}>
      <ul className="chr-cats">
        {categories.map((c) => (
          <li key={c.id}>
            <input className="chr-cats__name" defaultValue={c.name} aria-label={t.categories.name}
              onBlur={(e) => e.target.value.trim() !== c.name && void run(view, service.categories.update(c.id, { name: e.target.value }), t.toast.saved)} />
            <SwatchPicker value={c.color} onChange={(col) => void run(view, service.categories.update(c.id, { color: col }))} />
            <IconButton icon="trash" label={t.actions.delete} className="chr-iconbtn--small"
              onClick={() => window.confirm(t.categories.deleteConfirm) && void run(view, service.categories.remove(c.id), t.toast.deleted)} />
          </li>
        ))}
      </ul>
      <div className="chr-card-quiet">
        <input value={name} placeholder={t.categories.name} aria-label={t.categories.name} onChange={(e) => setName(e.target.value)} />
        <SwatchPicker value={color} onChange={setColor} />
        <Button icon="plus" variant="primary" disabled={!name.trim()} onClick={async () => {
          const r = await run(view, service.categories.create(name, color), t.toast.created);
          if (r.ok) setName('');
        }}>{t.categories.add}</Button>
      </div>
    </Sheet>
  );
}
