/** Semantic level of detail: what deserves to be visible at a zoom level (planning §3). */
export interface LodCandidate {
  readonly kind: 'event' | 'milestone' | 'period';
  readonly importance: number;
  /** Duration in days (periods), 0 otherwise. */
  readonly span: number;
}

export function isVisibleAtZoom(m: LodCandidate, zoom: number): boolean {
  if (m.kind === 'milestone') return true;
  if (zoom < 1.5) return true;
  if (zoom < 2.5) return m.kind === 'period' || m.importance >= 2;
  if (zoom < 3.5) return (m.kind === 'period' && m.span >= 14) || m.importance >= 3;
  return (m.kind === 'period' && m.span >= 90) || m.importance >= 4;
}
