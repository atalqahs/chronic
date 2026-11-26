import { Vector3 } from 'three';
import { glow, hexToNumber, palette, sceneColors } from '@/design-system/tokens';
import type { SceneMarker, SceneModel } from '../contract';
import type { SpriteData } from '../core/spriteBatch';
import type { Emitter } from '../lighting/lightField';
import { clusterByDistance } from '../layout/clustering';
import { isVisibleAtZoom } from '../layout/lod';
import { rulerTicks } from '../layout/ruler';
import { STYLE_CODE } from '../shaders/common';
import { threadPoint } from '../timeline/threadPath';
import type { SolidInstance } from './markerMeshes';
import type { PeriodSpan } from './periodRibbons';

export interface Anchor {
  readonly id: string;
  readonly kind: 'marker' | 'cluster' | 'tick';
  readonly pos: Vector3;
  readonly day: number;
  readonly title: string;
  readonly sub: string;
  readonly priority: number;
  readonly color: number;
  readonly memberIds: readonly string[];
}

export interface SceneLayout {
  readonly events: SolidInstance[];
  readonly milestones: SolidInstance[];
  readonly sprites: SpriteData[];
  readonly periods: PeriodSpan[];
  readonly emitters: Emitter[];
  readonly anchors: Anchor[];
  readonly positions: ReadonlyMap<string, Vector3>;
}

const MIN_GAP = 1.5;
const LIFT = 0.42;
const VIEW_BEHIND = 160;
const VIEW_AHEAD = 1100;

/**
 * Converts a SceneModel into GPU-ready instance data for the current day→world mapping.
 * Pipeline: semantic LOD → chronological clustering → instances, sprites, emitters, label anchors.
 */
export function layoutScene(
  model: SceneModel,
  map: { upd: number; offset: number },
  view: { zoom: number; focusS: number; tickLabel: (year: number, month: number, unit: string) => string },
): SceneLayout {
  const sOf = (day: number) => map.offset + day * map.upd;
  const sMin = view.focusS - VIEW_BEHIND, sMax = view.focusS + VIEW_AHEAD;
  const events: SolidInstance[] = [], milestones: SolidInstance[] = [], sprites: SpriteData[] = [];
  const periods: PeriodSpan[] = [], emitters: Emitter[] = [], anchors: Anchor[] = [];
  const positions = new Map<string, Vector3>();
  const byId = new Map(model.markers.map((m) => [m.id, m]));

  const visible = model.markers.filter((m) =>
    m.id === model.selectedId ||
    isVisibleAtZoom({ kind: m.kind, importance: m.importance, span: m.endDay !== null ? m.endDay - m.day : 0 }, view.zoom));

  // Periods: sleeves along the thread (never clustered: they are extents, not points).
  for (const m of visible.filter((x) => x.kind === 'period')) {
    const s0 = sOf(m.day), s1 = sOf(m.endDay ?? m.day);
    if (s1 < sMin || s0 > sMax) continue;
    const selected = m.id === model.selectedId;
    periods.push({ s0, s1, color: m.color, intensity: glow.period * m.intensity, selected });
    for (let s = Math.max(s0, sMin), step = Math.max(6, (s1 - s0) / 6); s <= Math.min(s1, sMax); s += step) {
      const p = threadPoint(s, new Vector3());
      emitters.push({ x: p.x, y: p.y, z: p.z, radius: 4.5, color: m.color, intensity: 0.5 * m.intensity });
    }
    const mid = threadPoint(Math.min(Math.max((s0 + s1) / 2, Math.max(s0, view.focusS - 8)), s1), new Vector3());
    mid.y += 0.9;
    positions.set(m.id, mid);
    anchors.push({ id: m.id, kind: 'marker', pos: mid, day: m.day, title: m.title, sub: m.dateLabel, priority: 40 + m.importance * 4, color: m.color, memberIds: [m.id] });
  }

  // Points: chronological clustering in world space (order is never changed).
  const points = visible.filter((m) => m.kind !== 'period').map((m) => ({ id: m.id, s: sOf(m.day), priority: priorityOf(m) }))
    .filter((p) => p.s > sMin - MIN_GAP && p.s < sMax + MIN_GAP);
  for (const c of clusterByDistance(points, MIN_GAP)) {
    const lead = byId.get(c.leadId);
    if (!lead) continue;
    if (c.ids.length === 1) {
      placePoint(lead, c.s);
      continue;
    }
    const p = threadPoint(c.s, new Vector3());
    p.y += LIFT;
    const hasSelected = model.selectedId !== null && c.ids.includes(model.selectedId);
    sprites.push({ x: p.x, y: p.y, z: p.z, color: lead.color, scale: 1.5 + Math.min(1.5, c.ids.length * 0.08), alpha: 0.95, style: STYLE_CODE.ring });
    sprites.push({ x: p.x, y: p.y, z: p.z, color: lead.color, scale: 2.2, alpha: 0.5 * glow.cluster, style: STYLE_CODE.solid });
    events.push({ x: p.x, y: p.y, z: p.z, color: lead.color, scale: 0.2, intensity: glow.cluster, style: STYLE_CODE.solid });
    emitters.push({ x: p.x, y: p.y, z: p.z, radius: 5, color: lead.color, intensity: 0.8 });
    for (const id of c.ids) positions.set(id, p);
    anchors.push({
      id: `cluster:${c.ids.join(',')}`, kind: 'cluster', pos: p, day: lead.day, title: `+${c.ids.length}`,
      sub: lead.title, priority: 30 + c.ids.length + (hasSelected ? 500 : 0), color: lead.color, memberIds: c.ids,
    });
  }

  function placePoint(m: SceneMarker, s: number) {
    const p = threadPoint(s, new Vector3());
    const selected = m.id === model.selectedId;
    const milestone = m.kind === 'milestone';
    p.y += milestone ? LIFT + 0.35 : LIFT;
    positions.set(m.id, p);
    const style = STYLE_CODE[m.style];
    const intensity = (milestone ? glow.milestone : glow.event) * m.intensity;
    const solid: SolidInstance = { x: p.x, y: p.y, z: p.z, color: m.color, scale: milestone ? 0.42 : 0.17, intensity, style };
    (milestone ? milestones : events).push(solid);
    if (m.style !== 'muted') sprites.push({ x: p.x, y: p.y, z: p.z, color: m.color, scale: milestone ? 3.4 : 1.6, alpha: 0.55 * m.intensity, style });
    if (milestone) {
      // Vertical beam of light anchoring the milestone to the floor and sky.
      for (let k = 1; k <= 5; k++) sprites.push({ x: p.x, y: p.y - k * 0.75, z: p.z, color: m.color, scale: 1.1 - k * 0.12, alpha: 0.32 - k * 0.045, style: STYLE_CODE.solid });
    }
    if (selected) sprites.push({ x: p.x, y: p.y, z: p.z, color: hexToNumber(palette.silver), scale: milestone ? 2.4 : 1.4, alpha: 0.9, style: STYLE_CODE.ring });
    if (m.hasSubTimeline) sprites.push({ x: p.x, y: p.y, z: p.z, color: m.color, scale: milestone ? 1.9 : 1.05, alpha: 0.6, style: STYLE_CODE.ring });
    if (m.plannedDay !== null && m.plannedDay !== m.day) {
      const g = threadPoint(sOf(m.plannedDay), new Vector3());
      g.y += LIFT;
      sprites.push({ x: g.x, y: g.y, z: g.z, color: m.color, scale: 1.0, alpha: 0.6, style: STYLE_CODE.ghost });
    }
    if (m.style !== 'muted') emitters.push({ x: p.x, y: p.y, z: p.z, radius: milestone ? 7 : 3.6, color: m.color, intensity: milestone ? 1.3 * m.intensity : 0.75 * m.intensity });
    anchors.push({ id: m.id, kind: 'marker', pos: p, day: m.day, title: m.title, sub: m.dateLabel, priority: priorityOf(m), color: m.color, memberIds: [m.id] });
  }

  // Calendar ruler: tiny beads on the thread; majors get quiet labels.
  const fromDay = (sMin - map.offset) / map.upd, toDay = (Math.min(sMax, view.focusS + 500) - map.offset) / map.upd;
  const beadColor = hexToNumber(sceneColors.threadFuture);
  for (const t of rulerTicks(fromDay, toDay, view.zoom)) {
    const p = threadPoint(sOf(t.day), new Vector3());
    sprites.push({ x: p.x, y: p.y, z: p.z, color: beadColor, scale: t.major ? 0.9 : 0.5, alpha: t.major ? 0.9 : 0.45, style: STYLE_CODE.bead });
    if (t.major) {
      const lp = p.clone();
      lp.y -= 0.2;
      anchors.push({ id: `tick:${t.day}`, kind: 'tick', pos: lp, day: t.day, title: view.tickLabel(t.year, t.month, t.unit), sub: '', priority: 1, color: beadColor, memberIds: [] });
    }
  }
  return { events, milestones, sprites, periods, emitters, anchors, positions };
}

const priorityOf = (m: SceneMarker): number => (m.kind === 'milestone' ? 60 : 20) + m.importance * 5 + (m.style === 'muted' ? -15 : 0);
