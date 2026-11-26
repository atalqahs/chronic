import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial, Vector3 } from 'three';
import { glow, hexToNumber, sceneColors } from '@/design-system/tokens';
import type { SharedUniforms } from '../lighting/lightField';
import { FIELD_LIGHT, FIELD_UNIFORMS } from '../shaders/common';
import { threadPoint, threadTangent } from './threadPath';

const STEP = 1.2;
const BEHIND = 160;
const AHEAD = 1100;
const REBUILD_DISTANCE = 60;
const RADIUS = 0.075;

/**
 * The Luminous Time Thread: a thin emissive tube plus a soft cross-ribbon halo, rebuilt around
 * the focus as it travels. Colors shift past → present → future; fades into the depth.
 */
export function createThread(shared: SharedUniforms, sides: number) {
  const uniforms = {
    ...shared,
    uTodayS: { value: 0 },
    uPast: { value: new Color(hexToNumber(sceneColors.threadPast)) },
    uPresent: { value: new Color(hexToNumber(sceneColors.threadPresent)) },
    uFuture: { value: new Color(hexToNumber(sceneColors.threadFuture)) },
    uSandbox: { value: new Color(hexToNumber(sceneColors.threadSandbox)) },
    uVariant: { value: 0 },
    uIntensity: { value: glow.thread },
  };
  const colorChunk = /* glsl */ `
    uniform float uTodayS; uniform vec3 uPast; uniform vec3 uPresent; uniform vec3 uFuture; uniform vec3 uSandbox;
    uniform float uVariant; uniform float uIntensity;
    vec3 threadColor(float s) {
      vec3 c = mix(uPast, uFuture, smoothstep(uTodayS - 40.0, uTodayS + 40.0, s));
      c = mix(c, uPresent, exp(-abs(s - uTodayS) / 14.0) * 0.7);
      c = mix(c, uSandbox * 1.15, uVariant);
      return c;
    }
    float shimmer(float s) { return uVariant > 0.5 ? 0.78 + 0.22 * sin(s * 0.9 - uTime * 1.6) : 1.0; }
  `;
  const tubeMaterial = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aS; varying float vS; varying vec3 vWorld; varying vec3 vNormal;
      void main() { vS = aS; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormal = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${FIELD_UNIFORMS}
      ${colorChunk}
      varying float vS; varying vec3 vWorld; varying vec3 vNormal;
      ${FIELD_LIGHT}
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float facing = abs(dot(normalize(vNormal), V));
        vec3 base = threadColor(vS);
        vec3 col = base * (0.25 + pow(facing, 1.6) * uIntensity * shimmer(vS)) + fieldLight(vWorld) * 0.35;
        float dist = length(cameraPosition - vWorld);
        gl_FragColor = vec4(mix(col, uFogColor, fogAmount(dist)), 1.0);
      }`,
  });
  const glowMaterial = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aS; attribute float aSide; varying float vS; varying float vSide; varying float vDist;
      void main() { vS = aS; vSide = aSide; vec4 w = modelMatrix * vec4(position, 1.0); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${FIELD_UNIFORMS}
      ${colorChunk}
      varying float vS; varying float vSide; varying float vDist;
      ${FIELD_LIGHT}
      void main() {
        float a = exp(-vSide * vSide * 9.0) * 0.32 * shimmer(vS);
        float fade = 1.0 - fogAmount(vDist);
        gl_FragColor = vec4(threadColor(vS) * a * fade, 1.0);
      }`,
  });

  const tube = new Mesh(new BufferGeometry(), tubeMaterial);
  const halo = new Mesh(new BufferGeometry(), glowMaterial);
  tube.frustumCulled = false;
  halo.frustumCulled = false;
  halo.renderOrder = 5;
  let builtAt = Number.NaN;

  const p = new Vector3(), t = new Vector3(), n = new Vector3(), b = new Vector3();
  const up = new Vector3(0, 1, 0);

  function build(center: number) {
    builtAt = center;
    const s0 = center - BEHIND;
    const rings = Math.ceil((BEHIND + AHEAD) / STEP) + 1;
    const pos = new Float32Array(rings * sides * 3);
    const nor = new Float32Array(rings * sides * 3);
    const sAttr = new Float32Array(rings * sides);
    const idx: number[] = [];
    const gPos = new Float32Array(rings * 4 * 3);
    const gS = new Float32Array(rings * 4);
    const gSide = new Float32Array(rings * 4);
    const gIdx: number[] = [];
    for (let i = 0; i < rings; i++) {
      const s = s0 + i * STEP;
      threadPoint(s, p);
      threadTangent(s, t);
      n.crossVectors(t, up).normalize();
      b.crossVectors(n, t).normalize();
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const cx = Math.cos(a), cy = Math.sin(a);
        const j = (i * sides + k) * 3;
        const nx = n.x * cx + b.x * cy, ny = n.y * cx + b.y * cy, nz = n.z * cx + b.z * cy;
        pos[j] = p.x + nx * RADIUS; pos[j + 1] = p.y + ny * RADIUS; pos[j + 2] = p.z + nz * RADIUS;
        nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz;
        sAttr[i * sides + k] = s;
        if (i < rings - 1) {
          const k2 = (k + 1) % sides;
          const a0 = i * sides + k, a1 = i * sides + k2, b0 = (i + 1) * sides + k, b1 = (i + 1) * sides + k2;
          idx.push(a0, b0, a1, a1, b0, b1);
        }
      }
      // Cross ribbon: horizontal pair (0,1) and vertical pair (2,3), half-width scales with distance budget.
      const w = 0.55;
      const pairs = [n, b];
      pairs.forEach((dir, d) => {
        for (let side = 0; side < 2; side++) {
          const sign = side === 0 ? -1 : 1;
          const v = i * 4 + d * 2 + side;
          gPos[v * 3] = p.x + dir.x * w * sign; gPos[v * 3 + 1] = p.y + dir.y * w * sign; gPos[v * 3 + 2] = p.z + dir.z * w * sign;
          gS[v] = s; gSide[v] = sign;
        }
        if (i < rings - 1) {
          const v0 = i * 4 + d * 2, v1 = v0 + 1, w0 = (i + 1) * 4 + d * 2, w1 = w0 + 1;
          gIdx.push(v0, w0, v1, v1, w0, w1);
        }
      });
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('normal', new BufferAttribute(nor, 3));
    geo.setAttribute('aS', new BufferAttribute(sAttr, 1));
    geo.setIndex(idx);
    tube.geometry.dispose();
    tube.geometry = geo;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(gPos, 3));
    g.setAttribute('aS', new BufferAttribute(gS, 1));
    g.setAttribute('aSide', new BufferAttribute(gSide, 1));
    g.setIndex(gIdx);
    halo.geometry.dispose();
    halo.geometry = g;
  }

  return {
    objects: [tube, halo],
    /** Rebuild only when the focus has travelled far from the last build (or forced). */
    update(focusS: number, force = false) {
      if (force || !(Math.abs(focusS - builtAt) < REBUILD_DISTANCE)) build(focusS);
    },
    setTodayS(s: number) { uniforms.uTodayS.value = s; },
    setVariant(variant: 'actual' | 'sandbox') { uniforms.uVariant.value = variant === 'sandbox' ? 1 : 0; },
    setSides(n: number) { sides = n; builtAt = Number.NaN; },
    dispose() {
      tube.geometry.dispose();
      halo.geometry.dispose();
      tubeMaterial.dispose();
      glowMaterial.dispose();
    },
  };
}
