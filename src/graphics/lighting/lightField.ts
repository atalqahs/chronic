import { Color, Vector4 } from 'three';
import { MAX_EMITTERS } from '../shaders/common';

export interface Emitter {
  x: number;
  y: number;
  z: number;
  radius: number;
  color: number;
  intensity: number;
}

/** Uniforms shared by every shader that participates in fog and the ambient Light Field. */
export function createSharedUniforms(fogColor: number) {
  return {
    uTime: { value: 0 },
    uFogColor: { value: new Color(fogColor) },
    uFogDensity: { value: 0.0042 },
    uEmitPos: { value: Array.from({ length: MAX_EMITTERS }, () => new Vector4()) },
    uEmitCol: { value: Array.from({ length: MAX_EMITTERS }, () => new Vector4()) },
    uEmitCount: { value: 0 },
  };
}
export type SharedUniforms = ReturnType<typeof createSharedUniforms>;

const scratch = new Color();

/** Uploads the `limit` emitters nearest to the focus point (by distance along z). */
export function updateLightField(u: SharedUniforms, emitters: readonly Emitter[], focusZ: number, limit: number): void {
  const chosen = emitters.length <= limit
    ? emitters
    : [...emitters].sort((a, b) => Math.abs(a.z - focusZ) - Math.abs(b.z - focusZ)).slice(0, limit);
  const n = Math.min(chosen.length, MAX_EMITTERS);
  for (let i = 0; i < n; i++) {
    const e = chosen[i];
    const pos = u.uEmitPos.value[i];
    const col = u.uEmitCol.value[i];
    if (!e || !pos || !col) continue;
    scratch.setHex(e.color);
    pos.set(e.x, e.y, e.z, e.radius);
    col.set(scratch.r, scratch.g, scratch.b, e.intensity);
  }
  u.uEmitCount.value = n;
}
