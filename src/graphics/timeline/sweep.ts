import { BufferGeometry, Float32BufferAttribute, Vector2, Vector3 } from 'three';
import { threadPoint, threadTangent } from './threadPath';

const p = new Vector3(), t = new Vector3(), side = new Vector3();
const UP = new Vector3(0, 1, 0);

/**
 * Sweeps a closed 2D profile (x = sideways, y = up, relative to the path centre) along the
 * path between s0 and s1. The path is planar, so Y-up frames never twist. uv.x = 0..1 along.
 */
export function sweepProfile(profile: readonly Vector2[], s0: number, s1: number, segments: number, yOffset = 0): BufferGeometry {
  const P = profile.length;
  const pos = new Float32Array((segments + 1) * (P + 1) * 3);
  const uv = new Float32Array((segments + 1) * (P + 1) * 2);
  const idx: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const s = s0 + ((s1 - s0) * i) / segments;
    threadPoint(s, p);
    threadTangent(s, t);
    side.crossVectors(t, UP).normalize();
    for (let k = 0; k <= P; k++) {
      const q = profile[k % P];
      if (!q) continue;
      const v = i * (P + 1) + k;
      pos[v * 3] = p.x + side.x * q.x;
      pos[v * 3 + 1] = p.y + yOffset + q.y;
      pos[v * 3 + 2] = p.z + side.z * q.x;
      uv[v * 2] = i / segments;
      uv[v * 2 + 1] = k / P;
      if (i < segments && k < P) idx.push(v, v + P + 1, v + 1, v + 1, v + P + 1, v + P + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function roundedRect(w: number, h: number, r: number, steps = 6): Vector2[] {
  const out: Vector2[] = [];
  const corners: [number, number, number][] = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2]];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      out.push(new Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  }
  return out;
}

/** Flat strip (two points) — used for the underglow on the floor. */
export const strip = (width: number): Vector2[] => [new Vector2(-width / 2, 0), new Vector2(width / 2, 0)];
