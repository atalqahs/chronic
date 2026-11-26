import type { Vector3 } from 'three';

/**
 * The one definition of the path's shape (ADR-016): a wide, calm S meander seen from above.
 * `s` is distance along the path in world units; the future lies toward -Z. The shape repeats
 * every THREAD_PERIOD units, which lets the camera rebase `s` seamlessly (float precision).
 */
export const THREAD_WAVELENGTH = 21;
export const THREAD_AMPLITUDE = 4.3;
export const THREAD_PERIOD = THREAD_WAVELENGTH * 4;
/** Height of the ribbon's centre above the floor (it floats and casts a shadow). */
export const RIBBON_Y = 0.62;
/** Height of the ribbon's top surface, where stems and the orb stand. */
export const RIBBON_TOP = RIBBON_Y + 0.17;
const K = (Math.PI * 2) / THREAD_WAVELENGTH;
const PHASE = 0.35;

export function threadPoint(s: number, out: Vector3): Vector3 {
  return out.set(THREAD_AMPLITUDE * Math.sin(K * s + PHASE), RIBBON_Y, -s);
}

export function threadTangent(s: number, out: Vector3): Vector3 {
  return out.set(THREAD_AMPLITUDE * K * Math.cos(K * s + PHASE), 0, -1).normalize();
}
