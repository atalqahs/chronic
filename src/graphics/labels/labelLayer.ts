import { placeLabels, type LabelCandidate } from '../layout/labelPlacement';

export interface LabelRequest {
  readonly id: string;
  readonly kind: 'today' | 'marker' | 'cluster' | 'tick';
  readonly title: string;
  readonly sub: string;
  /** Screen position of the anchor (px). */
  readonly x: number;
  readonly y: number;
  readonly priority: number;
  readonly selected?: boolean;
  readonly color?: string;
}

const CHAR_W = { today: 8, marker: 7.2, cluster: 7, tick: 6.4 } as const;
const HEIGHT = { today: 40, marker: 36, cluster: 22, tick: 16 } as const;

/**
 * DOM label overlay (ADR-006): crisp Arabic text with correct shaping, positioned with
 * transforms each frame by the engine (no React). Collision-free via layout/labelPlacement.
 * Text is set with textContent only (never innerHTML).
 */
export function createLabelLayer(host: HTMLElement) {
  const root = document.createElement('div');
  root.className = 'chr-labels';
  root.setAttribute('aria-hidden', 'true');
  host.appendChild(root);
  const pool = new Map<string, { el: HTMLDivElement; title: HTMLSpanElement; sub: HTMLSpanElement; key: string; w: number }>();

  let placedRects: LabelCandidate[] = [];

  function element(req: LabelRequest) {
    let entry = pool.get(req.id);
    const key = `${req.kind}|${req.title}|${req.sub}|${req.color ?? ''}`;
    if (!entry) {
      const el = document.createElement('div');
      const title = document.createElement('span');
      const sub = document.createElement('span');
      title.className = 'chr-label__title';
      sub.className = 'chr-label__sub';
      el.append(title, sub);
      el.dataset['id'] = req.id;
      root.appendChild(el);
      entry = { el, title, sub, key: '', w: 0 };
      pool.set(req.id, entry);
    }
    if (entry.key !== key) {
      entry.el.className = `chr-label chr-label--${req.kind}`;
      entry.title.textContent = req.title;
      entry.sub.textContent = req.sub;
      if (req.color) entry.el.style.setProperty('--label-accent', req.color);
      entry.key = key;
      entry.w = 0;
    }
    return entry;
  }

  return {
    /** Places the requests without overlaps; hides everything else. */
    render(requests: readonly LabelRequest[], viewport: { w: number; h: number }, maxLabels: number, obstacles: readonly LabelCandidate[] = []) {
      const candidates: LabelCandidate[] = requests.map((r) => {
        const w = Math.max(r.title.length, r.sub.length) * CHAR_W[r.kind] + 16;
        return { id: r.id, x: r.x, y: r.y - HEIGHT[r.kind] / 2 - 10, w: Math.min(w, 220), h: HEIGHT[r.kind], priority: r.priority + (r.selected ? 1000 : 0) };
      });
      placedRects = placeLabels(candidates, { maxLabels, viewport, obstacles });
      const placed = new Map(placedRects.map((c) => [c.id, c]));
      const byId = new Map(requests.map((r) => [r.id, r]));
      for (const [id, c] of placed) {
        const req = byId.get(id);
        if (!req) continue;
        const entry = element(req);
        entry.el.classList.toggle('is-selected', Boolean(req.selected));
        entry.el.style.transform = `translate3d(${(c.x - c.w / 2).toFixed(1)}px, ${(c.y - c.h / 2).toFixed(1)}px, 0)`;
        entry.el.style.width = `${c.w}px`;
        entry.el.classList.add('is-visible');
      }
      for (const [id, entry] of pool) {
        if (placed.has(id)) continue;
        entry.el.classList.remove('is-visible');
        if (!byId.has(id)) { entry.el.remove(); pool.delete(id); }
      }
    },
    /** Labels are visual only (pointer-events: none); taps on them are resolved here. */
    hitTest(x: number, y: number): string | null {
      const hit = placedRects.find((c) => Math.abs(x - c.x) * 2 <= c.w + 8 && Math.abs(y - c.y) * 2 <= c.h + 8);
      return hit ? hit.id : null;
    },
    clear() { for (const e of pool.values()) e.el.remove(); pool.clear(); },
    dispose() {
      root.remove();
      pool.clear();
    },
  };
}
