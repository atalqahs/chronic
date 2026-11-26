import { ZOOM_LEVELS } from '@/graphics/contract';
import { t } from '@/localization/i18n';
import { IconButton } from '../../components/Button';
import { useApp, useView } from '../../state/hooks';

/** Vertical temporal scale: day → decade. Tap a level to glide there. */
export function ZoomRail() {
  const { engine } = useApp();
  const zoom = useView((s) => s.camera?.zoom ?? 2);
  return (
    <div className="chr-zoomrail" role="group" aria-label={t.zoom.in}>
      <IconButton icon="zoomIn" label={t.zoom.in} onClick={() => engine.zoomBy(-0.5)} className="chr-iconbtn--small" />
      <ol className="chr-zoomrail__levels">
        {ZOOM_LEVELS.map((level, i) => (
          <li key={level}>
            <button type="button" className={Math.round(zoom) === i ? 'is-current' : ''} onClick={() => engine.setZoom(i)} aria-pressed={Math.round(zoom) === i}>
              {t.zoom[level]}
            </button>
          </li>
        ))}
        <span className="chr-zoomrail__thumb" style={{ insetBlockStart: `${(zoom / 4) * 100}%` }} />
      </ol>
      <IconButton icon="zoomOut" label={t.zoom.out} onClick={() => engine.zoomBy(0.5)} className="chr-iconbtn--small" />
    </div>
  );
}
