export interface ClusterInput {
  readonly id: string;
  /** Position along the thread (world units). */
  readonly s: number;
  readonly priority: number;
}

export interface Cluster {
  readonly ids: readonly string[];
  /** Mean position of the members. */
  readonly s: number;
  readonly sMin: number;
  readonly sMax: number;
  /** Member with the highest priority (represents the group). */
  readonly leadId: string;
}

/**
 * Single linear sweep over chronologically sorted points: consecutive points closer than
 * `minGap` join the same cluster. Chronological order is preserved; nothing is moved.
 */
export function clusterByDistance(points: readonly ClusterInput[], minGap: number): Cluster[] {
  const sorted = [...points].sort((a, b) => a.s - b.s);
  const out: Cluster[] = [];
  let group: ClusterInput[] = [];
  const flush = () => {
    if (!group.length) return;
    const lead = group.reduce((best, p) => (p.priority > best.priority ? p : best));
    const s = group.reduce((sum, p) => sum + p.s, 0) / group.length;
    out.push({ ids: group.map((p) => p.id), s, sMin: group[0]?.s ?? s, sMax: group[group.length - 1]?.s ?? s, leadId: lead.id });
    group = [];
  };
  for (const p of sorted) {
    const last = group[group.length - 1];
    if (last && p.s - last.s >= minGap) flush();
    group.push(p);
  }
  flush();
  return out;
}
