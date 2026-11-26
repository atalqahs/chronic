import type { Vector3 } from 'three';

/**
 * The one definition of the thread's shape (planning/GRAPHICS_ARCHITECTURE.md §2).
 * `s` is distance along the thread in world units; the future lies toward -Z.
 * Two interleaved sine waves give a calm, non-obvious meander. Wavelengths (144, 60, 180)
 * share the period THREAD_PERIOD, which lets the camera rebase `s` seamlessly (float precision).
 */
export const THREAD_PERIOD = 720;
const TAU = Math.PI * 2;

export function threadPoint(s: number, out: Vector3): Vector3 {
  return out.set(7 * Math.sin((TAU * s) / 144) + 3 * Math.sin((TAU * s) / 60 + 1.3), 0.6 * Math.sin((TAU * s) / 180), -s);
}

export function threadTangent(s: number, out: Vector3): Vector3 {
  return out.set(
    7 * (TAU / 144) * Math.cos((TAU * s) / 144) + 3 * (TAU / 60) * Math.cos((TAU * s) / 60 + 1.3),
    0.6 * (TAU / 180) * Math.cos((TAU * s) / 180),
    -1,
  ).normalize();
}
