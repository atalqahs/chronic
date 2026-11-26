/** Shared GLSL chunks. Every scene shader that needs ambient color or fog includes these. */
export const MAX_EMITTERS = 32;

export const FIELD_UNIFORMS = /* glsl */ `
#define MAX_EMITTERS ${MAX_EMITTERS}
uniform vec4 uEmitPos[MAX_EMITTERS];
uniform vec4 uEmitCol[MAX_EMITTERS];
uniform int uEmitCount;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uTime;
`;

/** Soft inverse-square falloff sum of colored emitters: the Light Field (ADR-007). */
export const FIELD_LIGHT = /* glsl */ `
vec3 fieldLight(vec3 p) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < MAX_EMITTERS; i++) {
    if (i >= uEmitCount) break;
    vec3 d = p - uEmitPos[i].xyz;
    float r = uEmitPos[i].w;
    float q = dot(d, d) / (r * r);
    float f = 1.0 / (1.0 + q);
    acc += uEmitCol[i].rgb * uEmitCol[i].a * f * f;
  }
  return acc;
}
float fogAmount(float dist) {
  float x = uFogDensity * dist;
  return 1.0 - exp(-x * x);
}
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
  float pulse = aStyle > 3.5 && aStyle < 4.5 ? 1.0 + 0.18 * sin(uTime * 2.4 + aOffset.z) : 1.0;
  mv.xy += position.xy * aScale * pulse;
  gl_Position = projectionMatrix * mv;
}
`;

/** Style codes shared by CPU and GPU. Keep in sync with MarkerStyle. */
export const STYLE_CODE = { solid: 0, soft: 1, hollow: 2, core: 3, pulse: 4, muted: 5, ring: 6, ghost: 7, bead: 8 } as const;
export type StyleCode = (typeof STYLE_CODE)[keyof typeof STYLE_CODE];

/** Halo / glow sprite: soft radial falloff; ring variants for hollow, selection, clusters, ghosts. */
export const SPRITE_FRAGMENT = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vStyle;
varying float vDist;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float glow = exp(-r * r * 5.5);
  float a;
  if (vStyle > 5.5 && vStyle < 6.5) {        // ring (selection, cluster)
    a = smoothstep(0.08, 0.0, abs(r - 0.78)) + glow * 0.18;
  } else if (vStyle > 6.5 && vStyle < 7.5) { // ghost (planned date)
    a = smoothstep(0.06, 0.0, abs(r - 0.6)) * 0.7;
  } else if (vStyle > 1.5 && vStyle < 2.5) { // hollow (possible)
    a = smoothstep(0.1, 0.0, abs(r - 0.55)) * 0.8 + glow * 0.25;
  } else if (vStyle > 7.5) {                 // bead (ruler)
    a = exp(-r * r * 14.0);
  } else {
    a = glow;
  }
  float x = uFogDensity * vDist;
  float fog = exp(-x * x);
  gl_FragColor = vec4(vColor * a * vAlpha * fog, 1.0);
}
`;
