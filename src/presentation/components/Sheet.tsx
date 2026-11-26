import { useGSAP } from '@gsap/react';
import { useRef, type ReactNode } from 'react';
import { gsap } from '@/motion/gsap';
import { durations, eases } from '@/motion/tokens';
import { t } from '@/localization/i18n';
import { IconButton } from './Button';

/**
 * Bottom sheet on iPhone, side panel on wide screens (same component, CSS decides).
 * Enters with the sheet motion token; drag the handle down to dismiss.
 */
export function Sheet({ title, onClose, children, footer, tall = false, label }: {
  title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; tall?: boolean; label: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);

  useGSAP(() => {
    gsap.from(ref.current, { yPercent: 18, autoAlpha: 0, duration: durations.sheet, ease: eases.sheet });
  }, { scope: ref });

  const onDown = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, dy: 0 };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    ref.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onUp = () => {
    if (!drag.current || !ref.current) return;
    const close = drag.current.dy > 90;
    drag.current = null;
    if (close) onClose();
    else gsap.to(ref.current, { y: 0, duration: durations.quick, ease: eases.quick, clearProps: 'transform' });
  };

  return (
    <section ref={ref} className={`chr-sheet ${tall ? 'chr-sheet--tall' : ''}`} role="dialog" aria-label={label}>
      <div className="chr-sheet__handle" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <span />
      </div>
      <header className="chr-sheet__header">
        <h2 className="chr-sheet__title">{title}</h2>
        <IconButton icon="close" label={t.actions.close} onClick={onClose} className="chr-iconbtn--small" />
      </header>
      <div className="chr-sheet__body">{children}</div>
      {footer && <footer className="chr-sheet__footer">{footer}</footer>}
    </section>
  );
}
