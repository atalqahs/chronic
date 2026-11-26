import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { SharedUniforms } from '../lighting/lightField';
import { FIELD_UNIFORMS } from '../shaders/common';
import { threadPoint, threadTangent } from '../timeline/threadPath';

export interface PeriodSpan {
  s0: number;
  s1: number;
  color: number;
  intensity: number;
  selected: boolean;
}

const SIDES = 10;
const RADIUS = 0.2;
const MAX_SEGMENTS = 260;

/**
 * Periods as a translucent luminous sleeve wrapping the thread between start and end —
 * slim, never road-like. All visible periods are merged into one geometry (one draw call).
 */
export function createPeriodRibbons(shared: SharedUniforms) {
  const material = new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute float aT; attribute float aIntensity; attribute float aLen;
      varying vec3 vColor; varying float vT; varying float vIntensity; varying vec3 vWorld; varying vec3 vNormal; varying float vLen;
      void main() { vColor = aColor; vT = aT; vIntensity = aIntensity; vLen = aLen; vNormal = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${FIELD_UNIFORMS}
      varying vec3 vColor; varying float vT; varying float vIntensity; varying vec3 vWorld; varying vec3 vNormal; varying float vLen;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(normalize(vNormal), V)), 1.5);
        float edge = vLen < 0.01 ? 1.0 : smoothstep(0.0, min(0.5, 0.6 / vLen), vT) * smoothstep(1.0, 1.0 - min(0.5, 0.6 / vLen), vT);
        float caps = vLen < 0.01 ? 0.0 : exp(-pow(vT * vLen / 0.25, 2.0)) + exp(-pow((1.0 - vT) * vLen / 0.25, 2.0));
        float flow = 0.85 + 0.15 * sin(vT * vLen * 0.8 - uTime * 0.9);
        float dist = length(cameraPosition - vWorld);
        float fade = 1.0 - (1.0 - exp(-pow(uFogDensity * dist, 2.0)));
        vec3 col = vColor * (rim * 0.9 * flow * edge + caps * 1.4) * vIntensity * fade;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const p = new Vector3(), t = new Vector3(), n = new Vector3(), b = new Vector3(), up = new Vector3(0, 1, 0);
  const c = new Color();

  return {
    mesh,
    set(spans: readonly PeriodSpan[]) {
      const pos: number[] = [], nor: number[] = [], col: number[] = [], tt: number[] = [], inten: number[] = [], len: number[] = [], idx: number[] = [];
      for (const span of spans) {
        const length = Math.max(0.001, span.s1 - span.s0);
        const segments = Math.min(MAX_SEGMENTS, Math.max(2, Math.ceil(length / 0.8)));
        const radius = RADIUS * (span.selected ? 1.5 : 1);
        c.setHex(span.color);
        const baseIndex = pos.length / 3;
        for (let i = 0; i <= segments; i++) {
          const u = i / segments;
          const s = span.s0 + length * u;
          threadPoint(s, p); threadTangent(s, t);
          n.crossVectors(t, up).normalize(); b.crossVectors(n, t).normalize();
          for (let k = 0; k < SIDES; k++) {
            const a = (k / SIDES) * Math.PI * 2;
            const nx = n.x * Math.cos(a) + b.x * Math.sin(a), ny = n.y * Math.cos(a) + b.y * Math.sin(a), nz = n.z * Math.cos(a) + b.z * Math.sin(a);
            pos.push(p.x + nx * radius, p.y + ny * radius, p.z + nz * radius);
            nor.push(nx, ny, nz);
            col.push(c.r, c.g, c.b);
            tt.push(u); inten.push(span.intensity * (span.selected ? 1.6 : 1)); len.push(length);
            if (i < segments) {
              const a0 = baseIndex + i * SIDES + k, a1 = baseIndex + i * SIDES + ((k + 1) % SIDES);
              idx.push(a0, a0 + SIDES, a1, a1, a0 + SIDES, a1 + SIDES);
            }
          }
        }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('aColor', new BufferAttribute(new Float32Array(col), 3));
      g.setAttribute('aT', new BufferAttribute(new Float32Array(tt), 1));
      g.setAttribute('aIntensity', new BufferAttribute(new Float32Array(inten), 1));
      g.setAttribute('aLen', new BufferAttribute(new Float32Array(len), 1));
      g.setIndex(idx);
      mesh.geometry.dispose();
      mesh.geometry = g;
    },
    dispose() { mesh.geometry.dispose(); material.dispose(); },
  };
}
