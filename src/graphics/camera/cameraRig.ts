import { Vector3, type PerspectiveCamera } from 'three';
import { cameraMotion, eases } from '@/motion/tokens';
import { gsap } from '@/motion/gsap';
import { clamp, damp } from '@/shared/math';
import { clampZoom, unitsPerDay } from '../layout/timeScale';
import { THREAD_PERIOD, threadPoint } from '../timeline/threadPath';

/**
 * Cinematic camera that glides above the thread. State lives in time space (focusDay, zoom);
 * world placement is s(day) = offset + day·upd, so traveling never moves markers and zooming
 * scales the world around the focus. Springs + inertia + GSAP flights; any user input cancels a flight.
 */
export function createCameraRig(camera: PerspectiveCamera) {
  const state = { focusDay: 0, zoom: 2, yaw: 0, focusS: 0, velocity: 0 };
  const target = { focusDay: 0, zoom: 2, yaw: 0 };
  let flight: gsap.core.Tween | null = null;
  let reduced = false;
  let ambient = true;
  let idle = 0;
  let initialized = false;
  let dragging = false;

  const pos = new Vector3(), look = new Vector3(), want = new Vector3(), wantLook = new Vector3();
  const f = new Vector3();

  const cancelFlight = () => { flight?.kill(); flight = null; };
  const touch = () => { idle = 0; };

  /** A+ framing (ADR-016): elevated, long lens; TODAY sits in the lower third with the past below it. */
  const PITCH = 0.8;
  let intro = 1;
  function pose(zoom: number) {
    threadPoint(state.focusS, f);
    wantLook.set(f.x * 0.3, 0, f.z - 9);
    const d = (46 + zoom * 2.5) * (1.22 - 0.22 * intro);
    const pitch = PITCH + (1 - intro) * 0.12;
    want.set(wantLook.x - 1.5, Math.sin(pitch) * d, wantLook.z + Math.cos(pitch) * d);
    if (state.yaw !== 0) {
      const dx = want.x - wantLook.x, dz = want.z - wantLook.z, c = Math.cos(state.yaw), sn = Math.sin(state.yaw);
      want.x = wantLook.x + dx * c - dz * sn;
      want.z = wantLook.z + dx * sn + dz * c;
    }
    if (ambient && !reduced && idle > cameraMotion.idleBreathDelay) {
      const t = idle - cameraMotion.idleBreathDelay;
      want.x += Math.sin(t * 0.18) * 0.6 * Math.min(1, t / 3);
    }
    distance = d;
  }
  let distance = 50;

  return {
    state,
    get upd() { return unitsPerDay(state.zoom); },
    /** s(day) for the current frame. */
    sOf(day: number) { return state.focusS + (day - state.focusDay) * unitsPerDay(state.zoom); },
    /** Layout key: changes only when zoom or rebasing changes the day→world mapping. */
    mapping() { const upd = unitsPerDay(state.zoom); return { upd, offset: state.focusS - state.focusDay * upd }; },
    focusPoint(out: Vector3) { return threadPoint(state.focusS, out); },
    /** Current look-at point and camera distance (for shadow frustum, fog and facing). */
    look: () => look,
    distance: () => distance,
    /** 0..1 progress of the opening crane-down (1 = settled). */
    setIntro(v: number) { intro = v; },

    setFocus(day: number, zoom?: number) {
      cancelFlight();
      state.focusDay = target.focusDay = day;
      if (zoom !== undefined) state.zoom = target.zoom = clampZoom(zoom);
      initialized = false;
    },
    setReducedMotion(v: boolean) { reduced = v; },
    setAmbient(v: boolean) { ambient = v; },
    isFlying: () => flight !== null,

    // --- direct manipulation -------------------------------------------------
    beginDrag() { cancelFlight(); dragging = true; state.velocity = 0; touch(); },
    dragBy(dyPx: number, dxPx: number, viewportH: number) {
      const worldPerPx = (55 / Math.max(320, viewportH)) * (1 + state.zoom * 0.1);
      const days = (dyPx * worldPerPx) / unitsPerDay(state.zoom);
      target.focusDay += days;
      state.focusDay = target.focusDay - (target.focusDay - state.focusDay) * 0.2;
      target.yaw = clamp(target.yaw + dxPx * 0.0022, -0.35, 0.35);
      touch();
      return days;
    },
    endDrag(velocityDaysPerSec: number) {
      dragging = false;
      state.velocity = reduced ? 0 : clamp(velocityDaysPerSec, -6000 / unitsPerDay(state.zoom), 6000 / unitsPerDay(state.zoom));
      touch();
    },
    travel(days: number) { cancelFlight(); target.focusDay += days; touch(); },
    travelWorld(worldUnits: number) { cancelFlight(); target.focusDay += worldUnits / unitsPerDay(state.zoom); touch(); },
    zoomBy(delta: number) { cancelFlight(); target.zoom = clampZoom(target.zoom + delta); touch(); },
    setZoom(z: number) { cancelFlight(); target.zoom = clampZoom(z); touch(); },

    flyTo(day: number, zoom = target.zoom, onDone?: () => void) {
      cancelFlight();
      state.velocity = 0;
      touch();
      const fromDay = target.focusDay, fromZoom = target.zoom;
      const distanceWorld = Math.abs(day - fromDay) * unitsPerDay(fromZoom);
      if (reduced) {
        target.focusDay = state.focusDay = day; target.zoom = state.zoom = clampZoom(zoom);
        initialized = false;
        onDone?.();
        return;
      }
      const lift = distanceWorld > 40 ? clamp(Math.log10(distanceWorld / 40) * 0.9, 0, 1.6) : 0;
      const duration = clamp(0.9 + Math.log10(1 + distanceWorld) * 0.4, cameraMotion.flightMin, cameraMotion.flightMax);
      const proxy = { t: 0 };
      flight = gsap.to(proxy, {
        t: 1, duration, ease: eases.flight,
        onUpdate: () => {
          const t = proxy.t;
          target.focusDay = fromDay + (day - fromDay) * t;
          target.zoom = clampZoom(fromZoom + (zoom - fromZoom) * t + Math.sin(Math.PI * t) * lift);
        },
        onComplete: () => { flight = null; onDone?.(); },
      });
    },

    /** Per-frame integration. Returns how far focusS moved (for rebuild decisions). */
    update(dt: number) {
      idle += dt;
      if (!dragging && Math.abs(state.velocity) > 1e-3) {
        target.focusDay += state.velocity * dt;
        state.velocity *= Math.exp(-cameraMotion.inertiaFriction * dt);
        if (Math.abs(state.velocity) * unitsPerDay(state.zoom) < 0.05) state.velocity = 0;
      }
      if (!dragging) target.yaw = damp(target.yaw, 0, 1.6, dt);
      const fast = flight !== null ? 3 : 1;
      const prevDay = state.focusDay;
      state.zoom = damp(state.zoom, target.zoom, cameraMotion.zoomRate * fast, dt);
      state.focusDay = damp(state.focusDay, target.focusDay, cameraMotion.focusRate * fast, dt);
      state.yaw = damp(state.yaw, target.yaw, cameraMotion.yawRate, dt);
      state.focusS += (state.focusDay - prevDay) * unitsPerDay(state.zoom);

      // Seamless rebasing keeps GPU coordinates small (the thread repeats every THREAD_PERIOD).
      let rebased = 0;
      if (Math.abs(state.focusS) > THREAD_PERIOD * 4) {
        rebased = Math.round(state.focusS / THREAD_PERIOD) * THREAD_PERIOD;
        state.focusS -= rebased;
        pos.z += rebased;
        look.z += rebased;
      }

      pose(state.zoom);
      if (!initialized) { pos.copy(want); look.copy(wantLook); initialized = true; }
      const rate = cameraMotion.poseRate * (flight ? 2.2 : 1);
      pos.set(damp(pos.x, want.x, rate, dt), damp(pos.y, want.y, rate * 2, dt), damp(pos.z, want.z, rate * 3, dt));
      look.set(damp(look.x, wantLook.x, rate, dt), damp(look.y, wantLook.y, rate, dt), damp(look.z, wantLook.z, rate * 3, dt));
      camera.position.copy(pos);
      camera.lookAt(look);
      return rebased;
    },
    dispose() { cancelFlight(); },
  };
}
export type CameraRig = ReturnType<typeof createCameraRig>;
