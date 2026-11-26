import {
  AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial,
} from 'three';
import type { SharedUniforms } from '../lighting/sharedUniforms';
import { BILLBOARD_VERTEX, SPRITE_FRAGMENT } from '../shaders/common';

export interface SpriteData {
  x: number; y: number; z: number;
  color: number; scale: number; alpha: number; style: number;
}

/**
 * One draw call for many camera-facing glow sprites (halos, rings, beads, ghosts).
 * Grows capacity on demand; owns and disposes its GPU resources.
 */
export function createSpriteBatch(shared: SharedUniforms, initialCapacity = 256, renderOrder = 10) {
  const quad = new PlaneGeometry(1, 1);
  let capacity = 0;
  let geometry = new InstancedBufferGeometry();
  const material = new ShaderMaterial({
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: SPRITE_FRAGMENT,
    uniforms: { uTime: shared.uTime, uFogColor: shared.uFogColor, uFogNear: shared.uFogNear, uFogFar: shared.uFogFar },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;

  const attrs = { aOffset: 3, aColor: 3, aScale: 1, aAlpha: 1, aStyle: 1 } as const;

  function allocate(n: number) {
    capacity = Math.max(n, 16);
    geometry.dispose();
    geometry = new InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    for (const [name, size] of Object.entries(attrs)) {
      const a = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
      a.setUsage(35048); // DynamicDrawUsage
      geometry.setAttribute(name, a);
    }
    mesh.geometry = geometry;
  }
  allocate(initialCapacity);

  const r = (hex: number) => ((hex >> 16) & 255) / 255;
  const g = (hex: number) => ((hex >> 8) & 255) / 255;
  const b = (hex: number) => (hex & 255) / 255;

  return {
    mesh,
    set(sprites: readonly SpriteData[]) {
      if (sprites.length > capacity) allocate(Math.ceil(sprites.length * 1.5));
      const off = geometry.getAttribute('aOffset') as InstancedBufferAttribute;
      const col = geometry.getAttribute('aColor') as InstancedBufferAttribute;
      const sca = geometry.getAttribute('aScale') as InstancedBufferAttribute;
      const alp = geometry.getAttribute('aAlpha') as InstancedBufferAttribute;
      const sty = geometry.getAttribute('aStyle') as InstancedBufferAttribute;
      const o = off.array as Float32Array, c = col.array as Float32Array;
      sprites.forEach((s, i) => {
        o[i * 3] = s.x; o[i * 3 + 1] = s.y; o[i * 3 + 2] = s.z;
        c[i * 3] = r(s.color); c[i * 3 + 1] = g(s.color); c[i * 3 + 2] = b(s.color);
        (sca.array as Float32Array)[i] = s.scale;
        (alp.array as Float32Array)[i] = s.alpha;
        (sty.array as Float32Array)[i] = s.style;
      });
      for (const a of [off, col, sca, alp, sty]) a.needsUpdate = true;
      geometry.instanceCount = sprites.length;
    },
    dispose() {
      geometry.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
export type SpriteBatch = ReturnType<typeof createSpriteBatch>;
