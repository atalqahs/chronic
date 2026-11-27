/**
 * Portable math (see docs/RCA-safari-black-screen.md): GLSL ES and Metal leave pow(x<0, y) and
 * smoothstep(e0>=e1) UNDEFINED; Apple GPUs return NaN, and bloom spreads one NaN over the frame.
 * Every custom shader uses these instead of raw pow(). Enforced by tests/unit/graphics/shaderPortability.
 */
export const SAFE_MATH = /* glsl */ `
float sq(float x) { return x * x; }
float spow(float x, float y) { return pow(max(x, 0.0), y); }
`;

/** Shared GLSL chunks for custom (non-PBR) scene shaders. Fog matches THREE.Fog (linear). */
export const FOG_UNIFORMS = /* glsl */ `${SAFE_MATH}
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
float fogAmount(float dist) { return smoothstep(uFogNear, uFogFar, dist); }
`;

/** Camera-facing quad from an instance center (view-space offset). */
export const BILLBOARD_VERTEX = /* glsl */ `
attribute vec3 aOffset;
attribute vec3 aColor;
attribute float aScale;
attribute float aAlpha;
attribute float aStyle;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vStyle;
varying float vDist;
uniform float uTime;
void main() {
  vUv = position.xy * 2.0;
  vColor = aColor;
  vAlpha = aAlpha;
  vStyle = aStyle;
  vec4 mv = viewMatrix * vec4(aOffset, 1.0);
  vDist = -mv.z;
  float pulse = aStyle > 3.5 && aStyle < 4.5 ? 1.0 + 0.12 * sin(uTime * 2.0 + aOffset.z) : 1.0;
  mv.xy += position.xy * aScale * pulse;
  gl_Position = projectionMatrix * mv;
}
`;

/** Style codes shared by CPU and GPU. Keep in sync with MarkerStyle. */
export const STYLE_CODE = { solid: 0, soft: 1, hollow: 2, core: 3, pulse: 4, muted: 5, ring: 6, ghost: 7, bead: 8 } as const;
export type StyleCode = (typeof STYLE_CODE)[keyof typeof STYLE_CODE];

/** Glow sprite: soft radial falloff; ring variants for selection, clusters, ghosts; beads for the ruler. */
export const SPRITE_FRAGMENT = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vStyle;
varying float vDist;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float glow = exp(-r * r * 6.0);
  float a;
  if (vStyle > 5.5 && vStyle < 6.5) a = (1.0 - smoothstep(0.0, 0.07, abs(r - 0.8))) + glow * 0.12;
  else if (vStyle > 6.5 && vStyle < 7.5) a = (1.0 - smoothstep(0.0, 0.06, abs(r - 0.6))) * 0.7;
  else if (vStyle > 7.5) a = exp(-r * r * 16.0);
  else a = glow;
  float fog = 1.0 - smoothstep(uFogNear, uFogFar, vDist);
  gl_FragColor = vec4(vColor * a * vAlpha * fog, 1.0);
}
`;
