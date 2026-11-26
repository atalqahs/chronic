import {
  CircleGeometry, Color, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshPhysicalMaterial, Object3D, SphereGeometry,
  TorusGeometry, type Scene, type Vector3,
} from 'three';

export interface StopInstance {
  /** Base of the stem, on the ribbon's top surface. */
  x: number; y: number; z: number;
  height: number;
  /** Ring radius (milestones larger than events). */
  radius: number;
  color: number;
  /** Emissive strength of the stem / inner light (status & importance). */
  glow: number;
  muted: boolean;
}

const CAPACITY_STEP = 128;
const MUTED = new Color(0x4a545c);

/**
 * Stops (ADR-016): a hairline luminous stem with a base dot, topped by a metal ring in the stop's
 * colour framing a dark glass disc with an inner light line — like the reference pins, but as real
 * PBR objects that reflect the environment and cast shadows. All parts are instanced.
 */
export function createStops(scene: Scene) {
  const parts = {
    stem: { geo: new CylinderGeometry(0.026, 0.026, 1, 8).translate(0, 0.5, 0), mat: new MeshBasicMaterial({ toneMapped: true }) },
    dot: { geo: new SphereGeometry(0.06, 16, 12), mat: new MeshBasicMaterial() },
    ring: { geo: new TorusGeometry(1, 0.13, 10, 48), mat: new MeshPhysicalMaterial({ metalness: 1, roughness: 0.24, clearcoat: 0.6, envMapIntensity: 1.3 }) },
    disc: { geo: new CircleGeometry(0.97, 48), mat: new MeshPhysicalMaterial({ color: 0x05090d, metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }) },
    inner: { geo: new TorusGeometry(0.78, 0.022, 8, 64), mat: new MeshBasicMaterial() },
  };
  let capacity = 0;
  let meshes: Record<keyof typeof parts, InstancedMesh> | null = null;
  let items: readonly StopInstance[] = [];
  let lastYaw = Number.NaN;
  const o = new Object3D(), m = new Matrix4(), c = new Color();

  function allocate(n: number) {
    capacity = Math.ceil(Math.max(n, 1) / CAPACITY_STEP) * CAPACITY_STEP;
    if (meshes) for (const mesh of Object.values(meshes)) { scene.remove(mesh); mesh.dispose(); }
    const make = (k: keyof typeof parts) => {
      const mesh = new InstancedMesh(parts[k].geo, parts[k].mat, capacity);
      mesh.frustumCulled = false;
      mesh.castShadow = k === 'stem' || k === 'ring';
      scene.add(mesh);
      return mesh;
    };
    meshes = { stem: make('stem'), dot: make('dot'), ring: make('ring'), disc: make('disc'), inner: make('inner') };
  }

  function writeMatrices(yaw: number) {
    if (!meshes) return;
    lastYaw = yaw;
    items.forEach((it, i) => {
      o.position.set(it.x, it.y, it.z); o.rotation.set(0, 0, 0); o.scale.set(1, it.height, 1); o.updateMatrix();
      meshes?.stem.setMatrixAt(i, o.matrix);
      o.scale.set(1, 1, 1); o.updateMatrix();
      meshes?.dot.setMatrixAt(i, o.matrix);
      o.position.set(it.x, it.y + it.height + it.radius, it.z); o.rotation.set(0, yaw, 0); o.scale.setScalar(it.radius); o.updateMatrix();
      meshes?.ring.setMatrixAt(i, o.matrix);
      m.copy(o.matrix);
      meshes?.disc.setMatrixAt(i, m);
      meshes?.inner.setMatrixAt(i, m);
    });
    for (const mesh of Object.values(meshes)) { mesh.count = items.length; mesh.instanceMatrix.needsUpdate = true; }
  }

  return {
    set(next: readonly StopInstance[], yaw: number) {
      items = next;
      if (next.length > capacity || !meshes) allocate(next.length);
      if (!meshes) return;
      next.forEach((it, i) => {
        const base = it.muted ? MUTED : c.setHex(it.color);
        meshes?.ring.setColorAt(i, base);
        meshes?.stem.setColorAt(i, c.copy(base).multiplyScalar(it.muted ? 0.6 : 1.4 * it.glow));
        meshes?.dot.setColorAt(i, c.copy(base).multiplyScalar(it.muted ? 0.7 : 2.4 * it.glow));
        meshes?.inner.setColorAt(i, c.copy(base).multiplyScalar(it.muted ? 0.4 : 3 * it.glow));
        meshes?.disc.setColorAt(i, c.setRGB(1, 1, 1));
      });
      for (const mesh of Object.values(meshes)) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      writeMatrices(yaw);
    },
    /** Rings turn (yaw only) to face the camera, like the reference pins. */
    faceCamera(cameraPos: Vector3, look: Vector3) {
      const yaw = Math.atan2(cameraPos.x - look.x, cameraPos.z - look.z);
      if (Math.abs(yaw - lastYaw) > 0.004) writeMatrices(yaw);
    },
    dispose() {
      if (meshes) for (const mesh of Object.values(meshes)) { scene.remove(mesh); mesh.dispose(); }
      for (const p of Object.values(parts)) { p.geo.dispose(); p.mat.dispose(); }
    },
  };
}
