import { describe, expect, it } from 'vitest';
import { unitsPerDay, zoomLevelName, zoomForLevel } from '@/graphics/layout/timeScale';
import { isVisibleAtZoom } from '@/graphics/layout/lod';
import { clusterByDistance } from '@/graphics/layout/clustering';
import { placeLabels } from '@/graphics/layout/labelPlacement';
import { rulerTicks } from '@/graphics/layout/ruler';

describe('timeScale', () => {
  it('maps named levels to anchors and is strictly decreasing (zoom out = more days per unit)', () => {
    expect(unitsPerDay(0)).toBeCloseTo(6);
    expect(unitsPerDay(4)).toBeCloseTo(0.0045);
    for (let z = 0; z < 4; z += 0.1) expect(unitsPerDay(z + 0.1)).toBeLessThan(unitsPerDay(z));
    expect(zoomLevelName(zoomForLevel('year'))).toBe('year');
    expect(zoomLevelName(0.4)).toBe('day');
    expect(zoomLevelName(3.6)).toBe('decade');
  });
});

describe('semantic LOD', () => {
  const m = (kind: 'event' | 'milestone' | 'period', importance: number, span = 0) => ({ kind, importance, span });
  it('shows everything when zoomed in and only milestones / high importance at decade scale', () => {
    expect(isVisibleAtZoom(m('event', 1), 0.5)).toBe(true);
    expect(isVisibleAtZoom(m('event', 3), 4)).toBe(false);
    expect(isVisibleAtZoom(m('event', 4), 4)).toBe(true);
    expect(isVisibleAtZoom(m('milestone', 1), 4)).toBe(true);
    expect(isVisibleAtZoom(m('period', 2, 30), 4)).toBe(false);
    expect(isVisibleAtZoom(m('period', 2, 400), 4)).toBe(true);
  });
});

describe('clustering', () => {
  const pts = (ss: number[]) => ss.map((s, i) => ({ id: `m${i}`, s, priority: i }));
  it('merges neighbours closer than minGap, keeps chronological order, never reorders', () => {
    const c = clusterByDistance(pts([0, 0.5, 0.9, 5, 5.2, 20]), 1.4);
    expect(c.map((g) => g.ids)).toEqual([['m0', 'm1', 'm2'], ['m3', 'm4'], ['m5']]);
    expect(c[0]!.s).toBeCloseTo((0 + 0.5 + 0.9) / 3);
    expect(c.every((g, i) => i === 0 || g.s > c[i - 1]!.s)).toBe(true);
  });
  it('keeps same-day items together and singletons separate', () => {
    const c = clusterByDistance(pts([3, 3, 3]), 1.4);
    expect(c).toHaveLength(1);
    expect(c[0]!.ids).toHaveLength(3);
    expect(clusterByDistance(pts([0, 10]), 1.4)).toHaveLength(2);
  });
  it('lets the highest-priority member lead the cluster', () => {
    const c = clusterByDistance([{ id: 'a', s: 0, priority: 1 }, { id: 'b', s: 0.2, priority: 9 }], 1);
    expect(c[0]!.leadId).toBe('b');
  });
});

describe('label placement', () => {
  it('places by priority and never overlaps', () => {
    const placed = placeLabels([
      { id: 'low', x: 100, y: 100, w: 80, h: 20, priority: 1 },
      { id: 'high', x: 110, y: 105, w: 80, h: 20, priority: 5 },
      { id: 'far', x: 300, y: 100, w: 80, h: 20, priority: 0 },
    ], { maxLabels: 10, viewport: { w: 400, h: 400 } });
    expect(placed.map((p) => p.id).sort()).toEqual(['far', 'high']);
  });
  it('respects the maximum count and the viewport', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `l${i}`, x: i * 100, y: 50, w: 60, h: 16, priority: i }));
    const placed = placeLabels(many, { maxLabels: 3, viewport: { w: 1000, h: 400 } });
    expect(placed).toHaveLength(3);
    expect(placed.every((p) => p.x + p.w / 2 <= 1000)).toBe(true);
  });
});

describe('ruler ticks', () => {
  it('uses month boundaries at month zoom with years as majors', () => {
    const ticks = rulerTicks(19_700, 19_800, 2); // ~2023-12 .. 2024-03
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.every((t) => t.unit === 'month' || t.unit === 'year')).toBe(true);
    expect(ticks.some((t) => t.major)).toBe(true);
  });
  it('uses year boundaries at year zoom and caps the count', () => {
    const ticks = rulerTicks(0, 365 * 200, 3);
    expect(ticks.every((t) => t.unit === 'year' || t.unit === 'decade')).toBe(true);
    expect(ticks.length).toBeLessThanOrEqual(400);
  });
});

describe('label obstacles', () => {
  it('never places a label over an obstacle such as the TODAY orb', () => {
    const placed = placeLabels([{ id: 'a', x: 100, y: 100, w: 60, h: 20, priority: 9 }, { id: 'b', x: 300, y: 100, w: 60, h: 20, priority: 1 }],
      { maxLabels: 5, viewport: { w: 400, h: 400 }, obstacles: [{ id: 'orb', x: 100, y: 100, w: 40, h: 40, priority: 0 }] });
    expect(placed.map((p) => p.id)).toEqual(['b']);
  });
});

describe('frame monitor', () => {
  it('reports after the real elapsed window even at very low frame rates', async () => {
    const { createFrameMonitor } = await import('@/graphics/performance/frameMonitor');
    const m = createFrameMonitor(2000);
    expect(m.sample(1000)).toBeNull();
    expect(m.sample(1000)).toEqual({ fps: 1, frameMs: 1000 });
  });
});
