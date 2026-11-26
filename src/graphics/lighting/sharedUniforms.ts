import { Color } from 'three';

/** Uniforms shared by every custom shader (time + fog that matches the scene's linear fog). */
export function createSharedUniforms(fogColor: number) {
  return {
    uTime: { value: 0 },
    uFogColor: { value: new Color(fogColor) },
    uFogNear: { value: 40 },
    uFogFar: { value: 90 },
  };
}
export type SharedUniforms = ReturnType<typeof createSharedUniforms>;
