import { SAFE_MATH } from '../shaders/common';
import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, PointLight, ShaderMaterial, type Scene } from 'three';

export interface Emitter {
  x: number;
  y: number;
  z: number;
  /** Floor pool radius (world units). */
  radius: number;
  color: number;
  intensity: number;
}

const MAX_POOLS = 256;

/**
 * Ambient colour (ADR-017): a FIXED pool of point lights re-assigned to the emitters nearest the
 * focus (so PBR surfaces are genuinely tinted), plus instanced soft floor pools for every
 * visible emitter so neighbouring colours overlap gradually. Never adds/removes lights at runtime.
 */
export function createColorLights(scene: Scene, maxLights: number) {
  // Light count only changes with the quality level (rare) — never per frame (no recompile stalls).
  let lights: PointLight[] = [];
  const setCount = (n: number) => {
    lights.forEach((l) => { scene.remove(l); l.dispose(); });
    lights = Array.from({ length: n }, () => {
      const l = new PointLight(0xffffff, 0, 9, 2);
      scene.add(l);
      return l;
    });
  };
  setCount(maxLights);

  const quad = new PlaneGeometry(2, 2);
  quad.rotateX(-Math.PI / 2);
  const geometry = new InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.getAttribute('position'));
  const aPool = new InstancedBufferAttribute(new Float32Array(MAX_POOLS * 4), 4);
  const aColor = new InstancedBufferAttribute(new Float32Array(MAX_POOLS * 3), 3);
  geometry.setAttribute('aPool', aPool);
  geometry.setAttribute('aColor', aColor);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aPool; attribute vec3 aColor; varying vec2 vP; varying vec3 vC; varying float vI;
      void main() { vP = position.xz; vC = aColor; vI = aPool.w;
        vec3 p = vec3(aPool.x, 0.012, aPool.z) + vec3(position.x, 0.0, position.z) * aPool.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `${SAFE_MATH}
      varying vec2 vP; varying vec3 vC; varying float vI;
      void main() { float d = length(vP); if (d > 1.0) discard; gl_FragColor = vec4(vC * vI * spow(1.0 - d, 2.4), 1.0); }`,
  });
  const pools = new Mesh(geometry, material);
  pools.frustumCulled = false;
  pools.renderOrder = 1;
  scene.add(pools);
  const c = new Color();

  return {
    setMaxLights(n: number) { if (n !== lights.length) setCount(n); },
    /** Emitters must be sorted by relevance (nearest to focus first). */
    update(emitters: readonly Emitter[]) {
      lights.forEach((l, i) => {
        const e = emitters[i];
        if (!e) { l.intensity = 0; return; }
        l.color.setHex(e.color);
        l.position.set(e.x, e.y + 1.4, e.z);
        l.intensity = 6 * e.intensity;
        l.distance = 2.2 * e.radius;
      });
      const n = Math.min(MAX_POOLS, emitters.length);
      const p = aPool.array as Float32Array, col = aColor.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const e = emitters[i];
        if (!e) continue;
        c.setHex(e.color);
        p[i * 4] = e.x; p[i * 4 + 1] = e.radius; p[i * 4 + 2] = e.z; p[i * 4 + 3] = 0.14 * e.intensity;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      aPool.needsUpdate = true;
      aColor.needsUpdate = true;
      geometry.instanceCount = n;
    },
    dispose() {
      lights.forEach((l) => { l.removeFromParent(); l.dispose(); });
      quad.dispose(); geometry.dispose(); material.dispose(); pools.removeFromParent();
    },
  };
}
export type ColorLights = ReturnType<typeof createColorLights>;
