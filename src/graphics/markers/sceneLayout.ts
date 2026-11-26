import { Vector3 } from 'three';
import { glow, hexToNumber, palette, sceneColors } from '@/design-system/tokens';
import type { SceneMarker, SceneModel } from '../contract';
import type { SpriteData } from '../core/spriteBatch';
import type { Emitter } from '../lighting/colorLights';
import { clusterByDistance } from '../layout/clustering';
import { isVisibleAtZoom } from '../layout/lod';
import { rulerTicks } from '../layout/ruler';
import { STYLE_CODE } from '../shaders/common';
import { RIBBON_TOP, threadPoint } from '../timeline/threadPath';
import type { PeriodSpan } from './periodRibbons';
import type { StopInstance } from './stops';

export interface Anchor {
  readonly id: string;
  readonly kind: 'marker' | 'cluster' | 'tick';
  /** Where the label sits (above the stop's ring). */
  readonly pos: Vector3;
  readonly day: number;
  readonly title: string;
  readonly sub: string;
  readonly priority: number;
  readonly color: number;
  readonly memberIds: readonly string[];
}

export interface SceneLayout {
  readonly stops: StopInstance[];
  readonly sprites: SpriteData[];
  readonly periods: PeriodSpan[];
  /** Sorted by distance to the focus (nearest first). */
  readonly emitters: Emitter[];
  readonly anchors: Anchor[];
  /** Ring centre of each visible item (for dependency arcs). */
  readonly positions: ReadonlyMap<string, Vector3>;
}

const MIN_GAP = 2.2;
const VIEW_BEHIND = 70;
const VIEW_AHEAD = 170;
const SIZE = {
  milestone: { height: 2.1, radius: 0.42, pool: 4, light: 1.3 },
  event: { height: 1.2, radius: 0.27, pool: 2.6, light: 0.7 },
  cluster: { height: 1.5, radius: 0.34, pool: 3.2, light: 0.9 },
} as const;

/**
 * SceneModel → GPU-ready data for the current day→world mapping (A+ direction).
 * Pipeline: semantic LOD → chronological clustering → stops, sprites, light emitters, label anchors.
 */
export function layoutScene(
  model: SceneModel,
  map: { upd: number; offset: number },
  view: { zoom: number; focusS: number; tickLabel: (year: number, month: number, unit: string) => string },
): SceneLayout {
  const sOf = (day: number) => map.offset + day * map.upd;
  const sMin = view.focusS - VIEW_BEHIND, sMax = view.focusS + VIEW_AHEAD;
  const stops: StopInstance[] = [], sprites: SpriteData[] = [], periods: PeriodSpan[] = [];
  const emitters: Emitter[] = [], anchors: Anchor[] = [];
  const positions = new Map<string, Vector3>();
  const byId = new Map(model.markers.map((m) => [m.id, m]));
  const silver = hexToNumber(palette.silver);

  const visible = model.markers.filter((m) =>
    m.id === model.selectedId ||
    isVisibleAtZoom({ kind: m.kind, importance: m.importance, span: m.endDay !== null ? m.endDay - m.day : 0 }, view.zoom));

  for (const m of visible.filter((x) => x.kind === 'period')) {
    const s0 = sOf(m.day), s1 = sOf(m.endDay ?? m.day);
    if (s1 < sMin || s0 > sMax) continue;
    periods.push({ s0, s1, color: m.color, intensity: glow.period * m.intensity, selected: m.id === model.selectedId });
    const step = Math.max(5, (s1 - s0) / 5);
    for (let s = Math.max(s0, sMin); s <= Math.min(s1, sMax); s += step) {
      const p = threadPoint(s, new Vector3());
      emitters.push({ x: p.x, y: p.y, z: p.z, radius: 3.6, color: m.color, intensity: 0.55 * m.intensity });
    }
    const mid = threadPoint(Math.min(Math.max((s0 + s1) / 2, Math.max(s0, view.focusS - 6)), s1), new Vector3());
    mid.y = RIBBON_TOP + 0.6;
    positions.set(m.id, mid);
    anchors.push({ id: m.id, kind: 'marker', pos: mid, day: m.day, title: m.title, sub: m.dateLabel, priority: 40 + m.importance * 4, color: m.color, memberIds: [m.id] });
  }

  const points = visible.filter((m) => m.kind !== 'period').map((m) => ({ id: m.id, s: sOf(m.day), priority: priorityOf(m) }))
    .filter((p) => p.s > sMin - MIN_GAP && p.s < sMax + MIN_GAP);
  for (const c of clusterByDistance(points, MIN_GAP)) {
    const lead = byId.get(c.leadId);
    if (!lead) continue;
    if (c.ids.length === 1) { placeStop(lead, c.s); continue; }
    const base = threadPoint(c.s, new Vector3()).setY(RIBBON_TOP);
    const size = SIZE.cluster;
    stops.push({ x: base.x, y: base.y, z: base.z, height: size.height, radius: size.radius, color: lead.color, glow: 1, muted: false });
    const head = base.clone().setY(base.y + size.height + size.radius);
    sprites.push({ x: head.x, y: head.y, z: head.z, color: lead.color, scale: size.radius * 3.4, alpha: 0.9, style: STYLE_CODE.ring });
    emitters.push({ x: base.x, y: base.y, z: base.z, radius: size.pool, color: lead.color, intensity: size.light });
    for (const id of c.ids) positions.set(id, head);
    const hasSelected = model.selectedId !== null && c.ids.includes(model.selectedId);
    anchors.push({
      id: `cluster:${c.ids.join(',')}`, kind: 'cluster', pos: head.clone().setY(head.y + size.radius + 0.25), day: lead.day,
      title: `+${c.ids.length}`, sub: lead.title, priority: 30 + c.ids.length + (hasSelected ? 500 : 0), color: lead.color, memberIds: c.ids,
    });
  }

  function placeStop(m: SceneMarker, s: number) {
    const base = threadPoint(s, new Vector3()).setY(RIBBON_TOP);
    const size = m.kind === 'milestone' ? SIZE.milestone : SIZE.event;
    const height = size.height + (m.importance - 3) * 0.08;
    const muted = m.style === 'muted';
    stops.push({ x: base.x, y: base.y, z: base.z, height, radius: size.radius, color: m.color, glow: m.intensity, muted });
    const head = base.clone().setY(base.y + height + size.radius);
    positions.set(m.id, head);
    if (m.id === model.selectedId) sprites.push({ x: head.x, y: head.y, z: head.z, color: silver, scale: size.radius * 3.6, alpha: 0.9, style: STYLE_CODE.ring });
    if (m.hasSubTimeline) sprites.push({ x: head.x, y: head.y, z: head.z, color: m.color, scale: size.radius * 2.9, alpha: 0.55, style: STYLE_CODE.ring });
    if (m.plannedDay !== null && m.plannedDay !== m.day) {
      const g = threadPoint(sOf(m.plannedDay), new Vector3()).setY(RIBBON_TOP + 0.05);
      sprites.push({ x: g.x, y: g.y, z: g.z, color: m.color, scale: 0.9, alpha: 0.6, style: STYLE_CODE.ghost });
    }
    if (!muted) emitters.push({ x: base.x, y: base.y, z: base.z, radius: size.pool, color: m.color, intensity: size.light * m.intensity });
    anchors.push({
      id: m.id, kind: 'marker', pos: head.clone().setY(head.y + size.radius + 0.25), day: m.day,
      title: m.title, sub: m.dateLabel, priority: priorityOf(m), color: m.color, memberIds: [m.id],
    });
  }

  const fromDay = (sMin - map.offset) / map.upd, toDay = (Math.min(sMax, view.focusS + 110) - map.offset) / map.upd;
  const bead = hexToNumber(sceneColors.threadFuture);
  for (const t of rulerTicks(fromDay, toDay, view.zoom)) {
    const p = threadPoint(sOf(t.day), new Vector3()).setY(RIBBON_TOP + 0.01);
    sprites.push({ x: p.x, y: p.y, z: p.z, color: bead, scale: t.major ? 0.5 : 0.28, alpha: t.major ? 0.85 : 0.4, style: STYLE_CODE.bead });
    if (t.major) {
      anchors.push({ id: `tick:${t.day}`, kind: 'tick', pos: p.clone().setY(p.y + 0.35), day: t.day, title: view.tickLabel(t.year, t.month, t.unit), sub: '', priority: 1, color: bead, memberIds: [] });
    }
  }

  const focusZ = -view.focusS;
  emitters.sort((a, b) => Math.abs(a.z - focusZ) - Math.abs(b.z - focusZ));
  return { stops, sprites, periods, emitters, anchors, positions };
}

const priorityOf = (m: SceneMarker): number => (m.kind === 'milestone' ? 60 : 20) + m.importance * 5 + (m.style === 'muted' ? -15 : 0);
