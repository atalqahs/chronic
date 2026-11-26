import { ACESFilmicToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { hexToNumber, palette, sceneColors } from '@/design-system/tokens';
import { durations, eases } from '@/motion/tokens';
import { gsap } from '@/motion/gsap';
import { createCameraRig } from './camera/cameraRig';
import { attachGestures } from './camera/gestureInput';
import type { EngineEvents, EngineOptions, QualityLevel, SceneModel, TimelineEngine, ViewState } from './contract';
import { initialQuality, lowerQuality, QUALITY_PRESETS } from './core/quality';
import { createSpriteBatch } from './core/spriteBatch';
import { createLabelLayer, type LabelRequest } from './labels/labelLayer';
import { zoomLevelName } from './layout/timeScale';
import { createAtmosphere } from './lighting/atmosphere';
import { createSharedUniforms, updateLightField, type Emitter } from './lighting/lightField';
import { createLinks } from './markers/links';
import { createMarkerMeshes } from './markers/markerMeshes';
import { createPeriodRibbons } from './markers/periodRibbons';
import { layoutScene, type SceneLayout } from './markers/sceneLayout';
import { createFrameMonitor } from './performance/frameMonitor';
import { createComposer } from './postprocessing/composer';
import { createTodayOrb } from './today/todayOrb';
import { createThread } from './timeline/threadMesh';
import { threadPoint } from './timeline/threadPath';

type Listeners = { [E in keyof EngineEvents]: Set<(p: EngineEvents[E]) => void> };

const PICK_RADIUS = 34;
const LABEL_DISTANCE = 140;

/** WebGL2 implementation of TimelineEngine (ADR-002/003). Owns its loop, input and GPU resources. */
export function createEngine(): TimelineEngine {
  const listeners: Listeners = { select: new Set(), view: new Set(), perf: new Set(), contextLost: new Set() };
  const emit = <E extends keyof EngineEvents>(e: E, p: EngineEvents[E]) => listeners[e].forEach((fn) => fn(p));

  let options: EngineOptions = { quality: 'auto', reducedMotion: false, ambientMotion: true, dimmed: false };
  let quality: QualityLevel = initialQuality();
  let model: SceneModel | null = null;
  let layout: SceneLayout | null = null;
  let layoutKey = '';
  let lastFocusForField = Number.NaN;
  let disposers: (() => void)[] = [];
  let raf = 0;
  let running = false;
  let lastTime = 0;
  let lastViewEmit = 0;
  let lastView: ViewState | null = null;
  let size = { w: 1, h: 1 };
  let host: HTMLElement | null = null;

  const camera = new PerspectiveCamera(52, 1, 0.1, 2400);
  const rig = createCameraRig(camera);
  const scene = new Scene();
  const shared = createSharedUniforms(hexToNumber(sceneColors.fog));
  const atmosphere = createAtmosphere(shared, QUALITY_PRESETS[quality].dust);
  const thread = createThread(shared, QUALITY_PRESETS[quality].threadSides);
  const today = createTodayOrb(shared);
  const meshes = createMarkerMeshes(shared);
  const sprites = createSpriteBatch(shared);
  const periods = createPeriodRibbons(shared);
  const links = createLinks(hexToNumber(palette.electric));
  scene.add(...atmosphere.objects, ...thread.objects, today.group, ...meshes.objects, sprites.mesh, periods.mesh, links.lines);
  const monitor = createFrameMonitor();

  let renderer: WebGLRenderer | null = null;
  let composer: ReturnType<typeof createComposer> | null = null;
  let labels: ReturnType<typeof createLabelLayer> | null = null;
  const projected = new Vector3();
  const todayPos = new Vector3();

  const tickLabel = (year: number, month: number, unit: string) =>
    unit === 'month' ? `${model?.monthNames[month - 1] ?? month}` : String(year);

  function applyQuality(q: QualityLevel) {
    quality = q;
    const preset = QUALITY_PRESETS[q];
    atmosphere.dust.setCount(preset.dust);
    thread.setSides(preset.threadSides);
    composer?.setBloomScale(preset.bloomScale);
    resize();
    layoutKey = '';
  }

  function resize() {
    if (!host || !renderer || !composer) return;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    size = { w, h };
    const dpr = Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS[quality].maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setSize(w, h, dpr);
    atmosphere.dust.setPixelRatio(dpr);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 58 : 46;
    camera.updateProjectionMatrix();
  }

  function relayout(force = false) {
    if (!model) return;
    const map = rig.mapping();
    const key = `${map.upd.toPrecision(5)}|${map.offset.toFixed(2)}`;
    const focusS = rig.state.focusS;
    if (!force && key === layoutKey && layout && Math.abs(focusS - lastFocusForField) < 30) return;
    layoutKey = key;
    lastFocusForField = focusS;
    layout = layoutScene(model, map, { zoom: rig.state.zoom, focusS, tickLabel });
    meshes.setEvents(layout.events);
    meshes.setMilestones(layout.milestones);
    sprites.set(layout.sprites);
    periods.set(layout.periods);
    const pos = layout.positions;
    const pairs = model.links.flatMap((l) => {
      const a = pos.get(l.fromId), b = pos.get(l.toId);
      return a && b ? [[a, b] as [Vector3, Vector3]] : [];
    });
    links.set(pairs);
    thread.setTodayS(rig.sOf(model.today));
    thread.setVariant(model.variant);
    composer?.setWarm(model.variant === 'sandbox' ? 1 : 0);
  }

  function updateField(time: number) {
    if (!model || !layout) return;
    threadPoint(rig.sOf(model.today), todayPos);
    today.group.position.copy(todayPos);
    const todayEmitter: Emitter = { x: todayPos.x, y: todayPos.y, z: todayPos.z, radius: 6.5, color: hexToNumber(sceneColors.today), intensity: 0.85 * today.pulse(time) };
    const fp = rig.focusPoint(projected);
    updateLightField(shared, [todayEmitter, ...layout.emitters], fp.z, QUALITY_PRESETS[quality].emitters);
  }

  function screen(p: Vector3): { x: number; y: number; visible: boolean; dist: number } {
    projected.copy(p).project(camera);
    const dist = camera.position.distanceTo(p);
    return { x: (projected.x * 0.5 + 0.5) * size.w, y: (-projected.y * 0.5 + 0.5) * size.h, visible: projected.z < 1 && projected.z > -1, dist };
  }

  function renderLabels() {
    if (!labels || !model || !layout) return;
    const requests: LabelRequest[] = [];
    const t = screen(todayPos);
    // The orb itself is an obstacle: no label may cover TODAY.
    const orbPx = Math.min(140, (today.radius * 2.6 * size.h) / Math.max(1, t.dist * Math.tan((camera.fov * Math.PI) / 360) * 2));
    const obstacles = t.visible ? [{ id: 'orb', x: t.x, y: t.y, w: orbPx * 2, h: orbPx * 2, priority: 0 }] : [];
    if (t.visible) requests.push({ id: 'today', kind: 'today', title: model.todayLabel, sub: model.todayDateLabel, x: t.x, y: t.y - orbPx, priority: 10_000 });
    const maxDist = LABEL_DISTANCE * (1 + rig.state.zoom * 0.1);
    for (const a of layout.anchors) {
      const sp = screen(a.pos);
      if (!sp.visible || sp.dist > (a.kind === 'tick' ? maxDist * 0.7 : maxDist)) continue;
      const near = 1 - sp.dist / maxDist;
      requests.push({
        id: a.id, kind: a.kind, title: a.title, sub: a.sub, x: sp.x, y: sp.y,
        priority: a.priority + near * 30, selected: a.id === model.selectedId, color: `#${a.color.toString(16).padStart(6, '0')}`,
      });
    }
    labels.render(requests, size, size.w < 600 ? 12 : 24, obstacles);
  }

  function pick(x: number, y: number) {
    if (!layout || !model) return;
    const labelHit = labels?.hitTest(x, y) ?? null;
    let best: { id: string; d: number } | null = labelHit ? { id: labelHit, d: 0 } : null;
    if (!best) {
      for (const a of layout.anchors) {
        if (a.kind === 'tick') continue;
        const sp = screen(a.pos);
        if (!sp.visible) continue;
        const d = Math.hypot(sp.x - x, sp.y - y);
        if (d < PICK_RADIUS && (!best || d < best.d)) best = { id: a.id, d };
      }
    }
    if (!best) {
      const t = screen(todayPos);
      if (Math.hypot(t.x - x, t.y - y) < PICK_RADIUS * 1.4) { engine.goToday(); return; }
      emit('select', { id: null });
      return;
    }
    const anchor = layout.anchors.find((a) => a.id === best.id);
    if (best.id === 'today') { engine.goToday(); return; }
    if (anchor?.kind === 'cluster') {
      rig.flyTo(anchor.day, Math.max(0, rig.state.zoom - 1.1));
      return;
    }
    if (anchor?.kind === 'tick') return;
    emit('select', { id: best.id });
  }

  function frame(time: number) {
    if (!running || !renderer || !composer) return;
    raf = requestAnimationFrame(frame);
    const t = time / 1000;
    const rawDt = lastTime ? t - lastTime : 1 / 60;
    const dt = Math.min(0.05, rawDt);
    lastTime = t;
    shared.uTime.value = t;
    const rebased = rig.update(dt);
    if (rebased) layoutKey = '';
    relayout();
    thread.update(rig.state.focusS, rebased !== 0);
    atmosphere.follow(camera.position);
    updateField(t);
    renderLabels();
    renderer.info.reset();
    composer.render(t);

    const sample = monitor.sample(rawDt * 1000);
    if (sample) {
      const info = renderer.info.render;
      emit('perf', { ...sample, quality, drawCalls: info.calls, triangles: info.triangles });
      if (options.quality === 'auto' && sample.frameMs > 22 && quality !== 'low') applyQuality(lowerQuality(quality));
    }
    if (time - lastViewEmit > 120) {
      lastViewEmit = time;
      const v = engine.getView();
      if (!lastView || Math.abs(v.focusDay - lastView.focusDay) > 0.5 || Math.abs(v.zoom - lastView.zoom) > 0.01) {
        lastView = v;
        emit('view', v);
      }
    }
  }

  const onVisibility = () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (renderer && !running) { running = true; lastTime = 0; monitor.reset(); raf = requestAnimationFrame(frame); }
  };

  const engine: TimelineEngine = {
    mount(el) {
      if (host) return; // idempotent (React StrictMode re-runs effects)
      host = el;
      const canvas = document.createElement('canvas');
      canvas.className = 'chr-canvas';
      el.appendChild(canvas);
      renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
      renderer.outputColorSpace = SRGBColorSpace;
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setClearColor(hexToNumber(sceneColors.fog));
      renderer.info.autoReset = false;
      composer = createComposer(renderer, scene, camera, QUALITY_PRESETS[quality].msaa);
      composer.setBloomScale(QUALITY_PRESETS[quality].bloomScale);
      labels = createLabelLayer(el);
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      const lost = (e: Event) => { e.preventDefault(); emit('contextLost', { lost: true }); };
      const restored = () => { layoutKey = ''; emit('contextLost', { lost: false }); };
      canvas.addEventListener('webglcontextlost', lost);
      canvas.addEventListener('webglcontextrestored', restored);
      document.addEventListener('visibilitychange', onVisibility);
      const detach = attachGestures(el, rig, {
        onTap: pick,
        onDoubleTap: () => rig.zoomBy(-0.8),
        onToday: () => engine.goToday(),
        onInteract: () => undefined,
      });
      disposers = [
        () => ro.disconnect(), detach,
        () => canvas.removeEventListener('webglcontextlost', lost),
        () => canvas.removeEventListener('webglcontextrestored', restored),
        () => document.removeEventListener('visibilitychange', onVisibility),
      ];
      running = true;
      raf = requestAnimationFrame(frame);
    },

    setScene(next) {
      const first = model === null;
      model = next;
      if (first) rig.setFocus(next.today, 2);
      relayout(true);
    },

    setOptions(next) {
      options = { ...options, ...next };
      rig.setReducedMotion(options.reducedMotion);
      rig.setAmbient(options.ambientMotion && !options.reducedMotion);
      today.setMotion(options.reducedMotion);
      atmosphere.dust.setMotion(options.reducedMotion || !options.ambientMotion ? 0 : 1);
      composer?.setGrain(options.reducedMotion ? 0 : 0.025);
      if (next.quality && next.quality !== 'auto' && next.quality !== quality) applyQuality(next.quality);
      if (next.quality === 'auto') applyQuality(initialQuality());
      if (next.dimmed !== undefined && composer) {
        const dim = { v: next.dimmed ? 0 : 1 };
        gsap.to(dim, { v: next.dimmed ? 1 : 0, duration: durations.base, ease: eases.base, onUpdate: () => composer?.setDim(dim.v) });
      }
    },

    flyTo(day, opts) {
      if (opts?.instant) { rig.setFocus(day, opts.zoom); return; }
      rig.flyTo(day, opts?.zoom ?? Math.min(rig.state.zoom, 2.2));
    },
    goToday() { if (model) rig.flyTo(model.today, Math.min(rig.state.zoom, 2.4)); },
    travel(days) { rig.travel(days); },
    setZoom(z) { rig.setZoom(z); },
    zoomBy(d) { rig.zoomBy(d); },

    transition(direction, midpoint) {
      return new Promise((resolve) => {
        if (!composer) { midpoint(); resolve(); return; }
        const c = composer;
        const exposure = { v: c.getExposure() };
        const reduced = options.reducedMotion;
        const tl = gsap.timeline({ onComplete: resolve });
        if (!reduced) rig.zoomBy(direction === 'enter' ? -0.9 : 0.9);
        tl.to(exposure, { v: 0, duration: reduced ? 0.15 : durations.transitionOut, ease: eases.dive, onUpdate: () => c.setExposure(exposure.v) });
        tl.add(() => {
          midpoint();
          if (!reduced && model) rig.setFocus(model.today, direction === 'enter' ? 3 : 2.9);
          if (!reduced) rig.setZoom(2);
        });
        tl.to(exposure, { v: 1, duration: reduced ? 0.2 : durations.transitionIn, ease: eases.emerge, onUpdate: () => c.setExposure(exposure.v) });
      });
    },

    playIntro() {
      if (!composer || !model) return;
      const c = composer;
      if (options.reducedMotion) { c.setExposure(1); return; }
      c.setExposure(0);
      rig.setFocus(model.today, 3.3);
      rig.setZoom(2);
      const p = { e: 0, burst: 0 };
      gsap.timeline()
        .to(p, { e: 1, duration: 1.6, ease: 'power2.out', onUpdate: () => c.setExposure(p.e) }, 0)
        .to(p, { burst: 1, duration: 2.2, ease: 'power2.out', onUpdate: () => today.setBurst(p.burst < 1 ? p.burst : 0) }, 0.15);
    },

    getView() {
      return { focusDay: rig.state.focusDay, zoom: rig.state.zoom, level: zoomLevelName(rig.state.zoom) };
    },

    on(event, listener) {
      const set = listeners[event] as Set<typeof listener>;
      set.add(listener);
      return () => set.delete(listener);
    },

    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      disposers.forEach((d) => d());
      disposers = [];
      rig.dispose();
      labels?.dispose();
      atmosphere.dispose(); thread.dispose(); today.dispose(); meshes.dispose(); sprites.dispose(); periods.dispose(); links.dispose();
      composer?.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
      renderer = null;
      composer = null;
      Object.values(listeners).forEach((s) => s.clear());
    },
  };
  return engine;
}
