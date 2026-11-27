import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { hexToNumber, sceneColors, ui } from '@/design-system/tokens';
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
import { createColorLights, type Emitter } from './lighting/colorLights';
import { createSharedUniforms } from './lighting/sharedUniforms';
import { createLinks } from './markers/links';
import { createPeriodRibbons } from './markers/periodRibbons';
import { layoutScene, type SceneLayout } from './markers/sceneLayout';
import { createStops } from './markers/stops';
import { createFrameMonitor } from './performance/frameMonitor';
import { createRenderHealth } from './performance/renderHealth';
import { createComposer } from './postprocessing/composer';
import { createTodayOrb } from './today/todayOrb';
import { createThread } from './timeline/threadMesh';
import { threadPoint } from './timeline/threadPath';

type Listeners = { [E in keyof EngineEvents]: Set<(p: EngineEvents[E]) => void> };

const PICK_RADIUS = 34;
const LABEL_DISTANCE = 95;

/** WebGL2 implementation of TimelineEngine (ADR-002/003, visual direction ADR-016/017/018). */
export function createEngine(): TimelineEngine {
  const listeners: Listeners = { select: new Set(), view: new Set(), perf: new Set(), contextLost: new Set() };
  const emit = <E extends keyof EngineEvents>(e: E, p: EngineEvents[E]) => listeners[e].forEach((fn) => fn(p));

  let options: EngineOptions = { quality: 'auto', reducedMotion: false, ambientMotion: true, dimmed: false };
  let quality: QualityLevel = initialQuality();
  let model: SceneModel | null = null;
  let layout: SceneLayout | null = null;
  let layoutKey = '';
  let lastFocusForLayout = Number.NaN;
  let disposers: (() => void)[] = [];
  let raf = 0;
  let running = false;
  let lastTime = 0;
  let lastViewEmit = 0;
  let lastView: ViewState | null = null;
  let size = { w: 1, h: 1 };
  let host: HTMLElement | null = null;

  const camera = new PerspectiveCamera(29, 1, 1, 600);
  const rig = createCameraRig(camera);
  const scene = new Scene();
  const shared = createSharedUniforms(hexToNumber(sceneColors.fog));
  const atmosphere = createAtmosphere(scene, shared);
  const thread = createThread(shared);
  const today = createTodayOrb(shared);
  const stops = createStops(scene);
  const sprites = createSpriteBatch(shared);
  const periods = createPeriodRibbons(shared);
  const links = createLinks(hexToNumber(ui.accentHigh));
  const colorLights = createColorLights(scene, QUALITY_PRESETS[quality].pointLights);
  scene.add(...thread.objects, today.group, sprites.mesh, periods.mesh, links.lines);
  const monitor = createFrameMonitor();

  let renderer: WebGLRenderer | null = null;
  let composer: ReturnType<typeof createComposer> | null = null;
  let health: ReturnType<typeof createRenderHealth> | null = null;
  /** full = HDR+MSAA+bloom; safe = 8-bit, no MSAA/bloom; direct = no post chain. Only ever degrades. */
  let pipeline: 'full' | 'safe' | 'direct' = 'full';

  /** Called when the start-up health check sees a fully black frame: step to a safer pipeline and report why. */
  function degradePipeline() {
    if (!renderer || !composer) return;
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    const from = pipeline;
    if (pipeline === 'full') {
      const exposure = composer.getExposure();
      composer.dispose();
      composer = createComposer(renderer, scene, camera, { samples: 0, safe: true });
      composer.setExposure(exposure);
      pipeline = 'safe';
      resize();
    } else {
      pipeline = 'direct';
    }
    console.warn(`CHRONOS: black frame detected (gpu=${gpu}, pipeline ${from} → ${pipeline}, diagnostics=${JSON.stringify(composer.diagnostics)})`);
    health?.reset();
  }
  let labels: ReturnType<typeof createLabelLayer> | null = null;
  const projected = new Vector3();
  const todayPos = new Vector3();
  const orbCenter = new Vector3();

  const tickLabel = (year: number, month: number, unit: string) =>
    unit === 'month' ? `${model?.monthNames[month - 1] ?? month}` : String(year);

  function applyQuality(q: QualityLevel) {
    quality = q;
    const preset = QUALITY_PRESETS[q];
    composer?.setBloomScale(preset.bloomScale);
    atmosphere.setShadowMap(preset.shadowMap);
    colorLights.setMaxLights(preset.pointLights);
    thread.setDetail(q === 'high' || q === 'ultra');
    if (renderer) renderer.shadowMap.enabled = preset.shadowMap > 0;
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
    camera.aspect = w / h;
    // Long lens in portrait (reference framing); slightly narrower on wide screens.
    camera.fov = w / h < 0.8 ? 29 : 24;
    camera.updateProjectionMatrix();
    atmosphere.setAspect(w / h);
  }

  function relayout(force = false) {
    if (!model) return;
    const map = rig.mapping();
    const key = `${map.upd.toPrecision(5)}|${map.offset.toFixed(2)}`;
    const focusS = rig.state.focusS;
    if (!force && key === layoutKey && layout && Math.abs(focusS - lastFocusForLayout) < 20) return;
    layoutKey = key;
    lastFocusForLayout = focusS;
    layout = layoutScene(model, map, { zoom: rig.state.zoom, focusS, tickLabel });
    const look = rig.look();
    stops.set(layout.stops, Math.atan2(camera.position.x - look.x, camera.position.z - look.z));
    sprites.set(layout.sprites);
    periods.set(layout.periods);
    const pos = layout.positions;
    links.set(model.links.flatMap((l) => {
      const a = pos.get(l.fromId), b = pos.get(l.toId);
      return a && b ? [[a, b] as [Vector3, Vector3]] : [];
    }));
    thread.setTodayS(rig.sOf(model.today));
    thread.setVariant(model.variant);
    composer?.setWarm(model.variant === 'sandbox' ? 1 : 0);
  }

  function updateLights(time: number) {
    if (!model || !layout) return;
    threadPoint(rig.sOf(model.today), todayPos);
    today.group.position.copy(todayPos);
    orbCenter.copy(todayPos).setY(todayPos.y + today.orbHeight);
    const todayEmitter: Emitter = { x: todayPos.x, y: todayPos.y, z: todayPos.z, radius: 5, color: hexToNumber(sceneColors.today), intensity: 1.6 * today.pulse(time) };
    colorLights.update([todayEmitter, ...layout.emitters]);
    atmosphere.follow(rig.look(), todayPos, rig.distance());
  }

  function screen(p: Vector3): { x: number; y: number; visible: boolean; dist: number } {
    projected.copy(p).project(camera);
    const dist = camera.position.distanceTo(p);
    return { x: (projected.x * 0.5 + 0.5) * size.w, y: (-projected.y * 0.5 + 0.5) * size.h, visible: projected.z < 1 && projected.z > -1, dist };
  }

  function renderLabels() {
    if (!labels || !model || !layout) return;
    const requests: LabelRequest[] = [];
    const t = screen(orbCenter);
    const orbPx = (today.radius * size.h) / Math.max(1, t.dist * Math.tan((camera.fov * Math.PI) / 360));
    // The orb is an obstacle: no label may cover TODAY (its own label is placed first, above it).
    const obstacles = t.visible ? [{ id: 'orb', x: t.x, y: t.y, w: orbPx * 2.2, h: orbPx * 2.2, priority: 0 }] : [];
    if (t.visible) requests.push({ id: 'today', kind: 'today', title: model.todayLabel, sub: model.todayDateLabel, x: t.x, y: t.y - orbPx - 4, priority: 10_000 });
    const maxDist = LABEL_DISTANCE * (1 + rig.state.zoom * 0.05);
    for (const a of layout.anchors) {
      const sp = screen(a.pos);
      if (!sp.visible || sp.dist > maxDist) continue;
      requests.push({
        id: a.id, kind: a.kind, title: a.title, sub: a.sub, x: sp.x, y: sp.y,
        priority: a.priority + (1 - sp.dist / maxDist) * 30, selected: a.id === model.selectedId, color: `#${a.color.toString(16).padStart(6, '0')}`,
      });
    }
    labels.render(requests, size, size.w < 600 ? 12 : 24, obstacles);
  }

  function pick(x: number, y: number) {
    if (!layout || !model) return;
    const t = screen(orbCenter);
    if (Math.hypot(t.x - x, t.y - y) < PICK_RADIUS * 1.4) { engine.goToday(); return; }
    const labelHit = labels?.hitTest(x, y) ?? null;
    let best: { id: string; d: number } | null = labelHit && labelHit !== 'today' ? { id: labelHit, d: 0 } : null;
    if (!best) {
      for (const a of layout.anchors) {
        if (a.kind === 'tick') continue;
        const sp = screen(a.pos);
        if (!sp.visible) continue;
        const d = Math.hypot(sp.x - x, sp.y - y);
        if (d < PICK_RADIUS * 1.6 && (!best || d < best.d)) best = { id: a.id, d };
      }
    }
    if (!best) { emit('select', { id: null }); return; }
    const anchor = layout.anchors.find((a) => a.id === best.id);
    if (anchor?.kind === 'cluster') { rig.flyTo(anchor.day, Math.max(0, rig.state.zoom - 1.1)); return; }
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
    updateLights(t);
    stops.faceCamera(camera.position, rig.look());
    today.update(t, options.reducedMotion);
    renderLabels();
    renderer.info.reset();
    if (pipeline === 'direct') renderer.render(scene, camera);
    else composer.render(t);
    if (health?.afterRender() === 'black') degradePipeline();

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
      renderer.shadowMap.type = PCFShadowMap;
      renderer.setClearColor(hexToNumber(sceneColors.backdropEdge));
      renderer.info.autoReset = false;
      atmosphere.attach(renderer);
      composer = createComposer(renderer, scene, camera, { samples: QUALITY_PRESETS[quality].msaa });
      health = createRenderHealth(renderer);
      labels = createLabelLayer(el);
      applyQuality(quality);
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
      today.setReducedMotion(options.reducedMotion);
      composer?.setGrain(options.reducedMotion ? 0 : 0.012);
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
        const crane = { k: 1 };
        const tl = gsap.timeline({ onComplete: resolve });
        if (!reduced) rig.zoomBy(direction === 'enter' ? -0.9 : 0.9);
        tl.to(exposure, { v: 0, duration: reduced ? 0.15 : durations.transitionOut, ease: eases.dive, onUpdate: () => c.setExposure(exposure.v) });
        tl.add(() => {
          midpoint();
          if (reduced || !model) return;
          rig.setFocus(model.today, 2);
          crane.k = 0;
          rig.setIntro(0);
        });
        tl.to(exposure, { v: 1, duration: reduced ? 0.2 : durations.transitionIn, ease: eases.emerge, onUpdate: () => c.setExposure(exposure.v) });
        if (!reduced) tl.to(crane, { k: 1, duration: 1.6, ease: 'power3.inOut', onUpdate: () => rig.setIntro(crane.k) }, '<');
      });
    },

    /**
     * Opening (MOTION_SYSTEM §3): exposure rises → camera cranes down onto TODAY →
     * the three radar rings begin. One orchestrated moment; skipped under reduced motion.
     */
    playIntro() {
      if (!composer || !model) return;
      const c = composer;
      if (options.reducedMotion) { c.setExposure(1); rig.setIntro(1); today.setIntro(1); return; }
      const p = { e: 0.15, k: 0, rings: 0 };
      c.setExposure(p.e);
      rig.setFocus(model.today, 2);
      rig.setIntro(0);
      today.setIntro(0);
      gsap.timeline()
        .to(p, { e: 1, duration: 1.4, ease: 'power3.out', onUpdate: () => c.setExposure(p.e) }, 0)
        .to(p, { k: 1, duration: 3.2, ease: 'power3.inOut', onUpdate: () => rig.setIntro(p.k) }, 0)
        .to(p, { rings: 1, duration: 1.4, ease: 'power2.out', onUpdate: () => today.setIntro(p.rings) }, 0.4);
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
      atmosphere.dispose(); thread.dispose(); today.dispose(); stops.dispose(); sprites.dispose(); periods.dispose(); links.dispose(); colorLights.dispose();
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
