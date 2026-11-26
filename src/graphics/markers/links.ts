import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, LineBasicMaterial, LineSegments, Vector3 } from 'three';

const SEGMENTS = 20;

/** Dependency arcs for the selected item: soft luminous curves rising above the thread. */
export function createLinks(color: number) {
  const material = new LineBasicMaterial({ color: new Color(color).multiplyScalar(1.6), transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false });
  const lines = new LineSegments(new BufferGeometry(), material);
  lines.frustumCulled = false;
  const a = new Vector3(), b = new Vector3(), m = new Vector3();
  return {
    lines,
    set(pairs: readonly [Vector3, Vector3][]) {
      const pos = new Float32Array(pairs.length * SEGMENTS * 6);
      let o = 0;
      for (const [from, to] of pairs) {
        const lift = Math.min(6, 0.8 + from.distanceTo(to) * 0.25);
        m.addVectors(from, to).multiplyScalar(0.5).setY(Math.max(from.y, to.y) + lift);
        for (let i = 0; i < SEGMENTS; i++) {
          quad(from, m, to, i / SEGMENTS, a);
          quad(from, m, to, (i + 1) / SEGMENTS, b);
          pos[o++] = a.x; pos[o++] = a.y; pos[o++] = a.z; pos[o++] = b.x; pos[o++] = b.y; pos[o++] = b.z;
        }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      lines.geometry.dispose();
      lines.geometry = g;
    },
    dispose() { lines.geometry.dispose(); material.dispose(); },
  };
}

function quad(p0: Vector3, p1: Vector3, p2: Vector3, t: number, out: Vector3): Vector3 {
  const u = 1 - t;
  return out.set(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z,
  );
}
