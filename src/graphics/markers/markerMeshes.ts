import { Color, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OctahedronGeometry, ShaderMaterial, type BufferGeometry } from 'three';
import type { SharedUniforms } from '../lighting/lightField';
import { FIELD_LIGHT, FIELD_UNIFORMS } from '../shaders/common';

export interface SolidInstance {
  x: number; y: number; z: number;
  color: number; scale: number; intensity: number; style: number;
}

/**
 * Instanced emissive solids: small spheres for events, crystalline octahedra for milestones.
 * One draw call per shape; per-instance color/intensity/style attributes.
 */
function createInstancedSolid(shared: SharedUniforms, base: BufferGeometry, spin: number) {
  let capacity = 0;
  let geometry = new InstancedBufferGeometry();
  const material = new ShaderMaterial({
    uniforms: { ...shared, uSpin: { value: spin } },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uSpin;
      attribute vec3 aOffset; attribute vec3 aColor; attribute float aScale; attribute float aIntensity; attribute float aStyle;
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vColor; varying float vIntensity; varying float vStyle;
      void main() {
        float a = uTime * uSpin + aOffset.z * 0.37;
        mat3 rot = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a));
        vec3 p = rot * position * aScale + aOffset;
        vNormal = rot * normal; vWorld = p; vColor = aColor; vIntensity = aIntensity; vStyle = aStyle;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${FIELD_UNIFORMS}
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vColor; varying float vIntensity; varying float vStyle;
      ${FIELD_LIGHT}
      void main() {
        vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorld);
        float ndv = abs(dot(N, V));
        float fres = pow(1.0 - ndv, 2.0);
        vec3 col;
        if (vStyle > 4.5 && vStyle < 5.5) {          // muted (cancelled)
          col = vec3(0.32, 0.36, 0.4) * (0.25 + fres * 0.5);
        } else if (vStyle > 1.5 && vStyle < 2.5) {   // hollow (possible): dark body, bright rim
          col = vColor * (0.08 + fres * vIntensity * 1.6);
        } else if (vStyle > 2.5 && vStyle < 3.5) {   // core (completed): silver heart
          col = mix(vColor, vec3(0.86, 0.9, 0.93), pow(ndv, 3.0) * 0.8) * (0.4 + vIntensity * (0.6 + fres));
        } else {
          col = vColor * (0.35 + vIntensity * (0.55 + pow(ndv, 2.0) * 0.6 + fres * 0.8));
        }
        col += fieldLight(vWorld) * 0.15;
        float dist = length(cameraPosition - vWorld);
        gl_FragColor = vec4(mix(col, uFogColor, fogAmount(dist)), 1.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const tmp = new Color();
  const attrs = { aOffset: 3, aColor: 3, aScale: 1, aIntensity: 1, aStyle: 1 } as const;

  function allocate(n: number) {
    capacity = Math.max(16, n);
    geometry.dispose();
    geometry = new InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute('position', base.getAttribute('position'));
    geometry.setAttribute('normal', base.getAttribute('normal'));
    for (const [name, size] of Object.entries(attrs)) geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(capacity * size), size));
    mesh.geometry = geometry;
  }
  allocate(64);

  return {
    mesh,
    set(items: readonly SolidInstance[]) {
      if (items.length > capacity) allocate(Math.ceil(items.length * 1.5));
      const get = (n: string) => geometry.getAttribute(n) as InstancedBufferAttribute;
      const o = get('aOffset').array as Float32Array, c = get('aColor').array as Float32Array;
      const sc = get('aScale').array as Float32Array, it = get('aIntensity').array as Float32Array, st = get('aStyle').array as Float32Array;
      items.forEach((m, i) => {
        o[i * 3] = m.x; o[i * 3 + 1] = m.y; o[i * 3 + 2] = m.z;
        tmp.setHex(m.color);
        c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
        sc[i] = m.scale; it[i] = m.intensity; st[i] = m.style;
      });
      for (const n of Object.keys(attrs)) get(n).needsUpdate = true;
      geometry.instanceCount = items.length;
    },
    dispose() { geometry.dispose(); base.dispose(); material.dispose(); },
  };
}

export function createMarkerMeshes(shared: SharedUniforms) {
  const events = createInstancedSolid(shared, new IcosahedronGeometry(1, 2), 0);
  const milestones = createInstancedSolid(shared, new OctahedronGeometry(1, 0), 0.35);
  return {
    objects: [events.mesh, milestones.mesh],
    setEvents: events.set,
    setMilestones: milestones.set,
    dispose() { events.dispose(); milestones.dispose(); },
  };
}
