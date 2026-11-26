import type { CameraRig } from './cameraRig';

export interface GestureCallbacks {
  onTap(x: number, y: number): void;
  onDoubleTap(x: number, y: number): void;
  onToday(): void;
  onInteract(): void;
}

const TAP_SLOP = 8;
const TAP_TIME = 280;
const DOUBLE_TAP = 320;

/**
 * Unified pointer (touch / mouse / pen), wheel and keyboard input for the rig.
 * iPhone: 1-finger vertical drag travels through time, horizontal tilts, pinch zooms.
 * Desktop: wheel travels, ctrl/⌘+wheel or trackpad pinch zooms, arrows/W/S, +/−, T.
 * Returns a disposer that removes every listener.
 */
export function attachGestures(el: HTMLElement, rig: CameraRig, cb: GestureCallbacks): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let start = { x: 0, y: 0, t: 0 };
  let moved = false;
  let lastTap = { t: 0, x: 0, y: 0 };
  let pinchDist = 0;
  let pinchMidY = 0;
  let samples: { y: number; t: number; days: number }[] = [];

  const height = () => el.clientHeight || window.innerHeight;
  const dist = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const midY = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? (a.y + b.y) / 2 : 0;
  };

  const onDown = (e: PointerEvent) => {
    el.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cb.onInteract();
    if (pointers.size === 1) {
      start = { x: e.clientX, y: e.clientY, t: performance.now() };
      moved = false;
      samples = [];
      rig.beginDrag();
    } else if (pointers.size === 2) {
      pinchDist = dist();
      pinchMidY = midY();
      moved = true;
    }
  };

  const onMove = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 1) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_SLOP) moved = true;
      if (!moved) return;
      const days = rig.dragBy(dy, dx, height());
      const now = performance.now();
      samples.push({ y: e.clientY, t: now, days });
      while (samples.length > 6) samples.shift();
    } else if (pointers.size === 2) {
      const d = dist();
      if (pinchDist > 0 && d > 0) rig.zoomBy(-Math.log2(d / pinchDist) * 1.4);
      const my = midY();
      rig.dragBy(my - pinchMidY, 0, height());
      pinchDist = d;
      pinchMidY = my;
    }
  };

  const onUp = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 1) { const [p] = [...pointers.values()]; if (p) start = { x: p.x, y: p.y, t: performance.now() }; samples = []; return; }
    if (pointers.size > 0) return;
    const now = performance.now();
    if (!moved && now - start.t < TAP_TIME) {
      rig.endDrag(0);
      if (now - lastTap.t < DOUBLE_TAP && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
        lastTap = { t: 0, x: 0, y: 0 };
        cb.onDoubleTap(e.clientX, e.clientY);
      } else {
        lastTap = { t: now, x: e.clientX, y: e.clientY };
        cb.onTap(e.clientX, e.clientY);
      }
      return;
    }
    const first = samples[0], last = samples[samples.length - 1];
    const span = first && last ? (last.t - first.t) / 1000 : 0;
    const days = samples.slice(1).reduce((sum, s) => sum + s.days, 0);
    rig.endDrag(span > 0.008 && now - (last?.t ?? 0) < 90 ? days / span : 0);
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    cb.onInteract();
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height() : 1;
    if (e.ctrlKey || e.metaKey) rig.zoomBy(e.deltaY * scale * 0.0075);
    else rig.travelWorld(e.deltaY * scale * 0.045);
  };

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    let handled = true;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') rig.travelWorld(e.shiftKey ? 30 : 8);
    else if (k === 'ArrowDown' || k === 's' || k === 'S') rig.travelWorld(e.shiftKey ? -30 : -8);
    else if (k === '+' || k === '=' || k === 'PageUp') rig.zoomBy(-0.5);
    else if (k === '-' || k === '_' || k === 'PageDown') rig.zoomBy(0.5);
    else if (k === 't' || k === 'T' || k === 'Home') cb.onToday();
    else handled = false;
    if (handled) { e.preventDefault(); cb.onInteract(); }
  };

  // iOS Safari: stop native page pinch-zoom from hijacking the gesture.
  const prevent = (e: Event) => e.preventDefault();

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('gesturestart', prevent);
  el.addEventListener('gesturechange', prevent);
  window.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    el.removeEventListener('wheel', onWheel);
    el.removeEventListener('gesturestart', prevent);
    el.removeEventListener('gesturechange', prevent);
    window.removeEventListener('keydown', onKey);
  };
}
