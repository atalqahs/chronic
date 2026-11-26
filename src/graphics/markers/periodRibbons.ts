import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SharedUniforms } from '../lighting/sharedUniforms';
import { FOG_UNIFORMS } from '../shaders/common';
import { roundedRect, sweepProfile } from '../timeline/sweep';

export interface PeriodSpan {
  s0: number;
  s1: number;
  color: number;
  intensity: number;
  selected: boolean;
}

const SLEEVE = roundedRect(1.14, 0.42, 0.2, 6);

/** Periods: a translucent luminous sleeve around the ribbon with bright end caps. One draw call. */
export function createPeriodRibbons(shared: SharedUniforms) {
  const material = new ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: /* glsl */ `attribute vec3 aColor; attribute float aI; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vI; varying float vDist;
      void main(){ vUv = uv; vC = aColor; vI = aI; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `${FOG_UNIFORMS}
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vI; varying float vDist;
      void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), vV)), 2.0);
        float ends = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
        float caps = exp(-pow(vUv.x / 0.015, 2.0)) + exp(-pow((1.0 - vUv.x) / 0.015, 2.0));
        gl_FragColor = vec4(vC * (pow(rim, 1.6) * 0.22 * ends + caps * 0.8) * vI * (1.0 - fogAmount(vDist)), 1.0); }`,
  });
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;

  return {
    mesh,
    set(spans: readonly PeriodSpan[]) {
      const parts = spans.map((sp) => {
        const segs = Math.min(300, Math.max(8, Math.ceil((sp.s1 - sp.s0) / 0.4)));
        const g = sweepProfile(SLEEVE, sp.s0, Math.max(sp.s1, sp.s0 + 0.05), segs);
        const n = g.getAttribute('position').count;
        const r = ((sp.color >> 16) & 255) / 255, gg = ((sp.color >> 8) & 255) / 255, b = (sp.color & 255) / 255;
        const k = sp.intensity * (sp.selected ? 1.6 : 1);
        g.setAttribute('aColor', new Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [r, gg, b][i % 3] ?? 0), 3));
        g.setAttribute('aI', new Float32BufferAttribute(new Array<number>(n).fill(k), 1));
        return g;
      });
      mesh.geometry.dispose();
      mesh.geometry = parts.length ? (mergeGeometries(parts) ?? new BufferGeometry()) : new BufferGeometry();
      parts.forEach((p) => p.dispose());
    },
    dispose() { mesh.geometry.dispose(); material.dispose(); },
  };
}
