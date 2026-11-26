export interface LabelCandidate {
  readonly id: string;
  /** Screen-space center of the label box (px). */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly priority: number;
}

const overlaps = (a: LabelCandidate, b: LabelCandidate, pad: number): boolean =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w + pad * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + pad * 2;

/** Greedy collision-free placement: highest priority first, reject overlaps, cap the count. */
export function placeLabels(
  candidates: readonly LabelCandidate[],
  opts: { maxLabels: number; viewport: { w: number; h: number }; padding?: number; margin?: number; obstacles?: readonly LabelCandidate[] },
): LabelCandidate[] {
  const pad = opts.padding ?? 4;
  const margin = opts.margin ?? 6;
  const placed: LabelCandidate[] = [];
  const blocked = [...(opts.obstacles ?? [])];
  const ordered = [...candidates].sort((a, b) => b.priority - a.priority);
  for (const c of ordered) {
    if (placed.length >= opts.maxLabels) break;
    if (c.x - c.w / 2 < margin || c.x + c.w / 2 > opts.viewport.w - margin) continue;
    if (c.y - c.h / 2 < margin || c.y + c.h / 2 > opts.viewport.h - margin) continue;
    if (placed.some((p) => overlaps(p, c, pad)) || blocked.some((b) => overlaps(b, c, 0))) continue;
    placed.push(c);
  }
  return placed;
}
