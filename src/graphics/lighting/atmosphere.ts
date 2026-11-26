import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Mesh, PlaneGeometry, Points, ShaderMaterial,
  SphereGeometry, type Vector3,
} from 'three';
import { hexToNumber, sceneColors } from '@/design-system/tokens';
import { FIELD_LIGHT, FIELD_UNIFORMS } from '../shaders/common';
import type { SharedUniforms } from './lightField';

const FLOOR_Y = -4.2;

/** Deep gradient sky with a faint, sparse star dust. Follows the camera (never reached). */
function createSky() {
  const geometry = new SphereGeometry(1400, 32, 16);
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new Color(hexToNumber(sceneColors.skyTop)) }, uHorizon: { value: new Color(hexToNumber(sceneColors.skyHorizon)) } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        float h = clamp(vDir.y * 2.2, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.7));
        vec3 cell = floor(vDir * 420.0);
        float star = step(0.9965, hash(cell)) * smoothstep(0.0, 0.25, vDir.y);
        col += vec3(0.55, 0.65, 0.75) * star * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = -10;
  return { mesh, follow: (p: Vector3) => mesh.position.copy(p), dispose: () => { geometry.dispose(); material.dispose(); } };
}

/** Dark reflective-feeling floor that receives the colored Light Field as soft pools of light. */
function createFloor(shared: SharedUniforms) {
  const geometry = new PlaneGeometry(1800, 1800, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    depthWrite: false,
    uniforms: {
      ...shared,
      uBase: { value: new Color(hexToNumber(sceneColors.fog)).multiplyScalar(0.55) },
      uDot: { value: new Color(hexToNumber(sceneColors.floorDots)) },
      uDots: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${FIELD_UNIFORMS}
      uniform vec3 uBase; uniform vec3 uDot; uniform float uDots;
      varying vec3 vWorld;
      ${FIELD_LIGHT}
      void main() {
        vec3 light = fieldLight(vWorld + vec3(0.0, 3.4, 0.0));
        vec2 g = fract(vWorld.xz / 2.4) - 0.5;
        float dotMask = smoothstep(0.055, 0.0, length(g)) * uDots;
        float dist = length(cameraPosition - vWorld);
        float near = 1.0 - smoothstep(30.0, 160.0, dist);
        vec3 col = uBase + light * 0.2 + dotMask * near * (uDot * 0.06 + light * 0.3);
        col = mix(col, uFogColor, fogAmount(dist));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.position.y = FLOOR_Y;
  mesh.renderOrder = -5;
  return {
    mesh,
    follow: (p: Vector3) => mesh.position.set(Math.round(p.x / 2.4) * 2.4, FLOOR_Y, Math.round(p.z / 2.4) * 2.4),
    dispose: () => { geometry.dispose(); material.dispose(); },
  };
}

/** Floating dust that wraps around the camera and is tinted by the Light Field. */
function createDust(shared: SharedUniforms, count: number) {
  const geometry = new BufferGeometry();
  const uCam = { value: null as Vector3 | null };
  const uMotion = { value: 1 };
  const uPixelRatio = { value: 1 };
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...shared, uCam, uMotion, uPixelRatio },
    vertexShader: /* glsl */ `
      ${FIELD_UNIFORMS}
      uniform vec3 uCam; uniform float uMotion; uniform float uPixelRatio;
      attribute float aSeed;
      varying vec3 vCol; varying float vA;
      ${FIELD_LIGHT}
      void main() {
        vec3 box = vec3(140.0, 22.0, 180.0);
        vec3 drift = vec3(sin(uTime * 0.05 + aSeed * 6.0), cos(uTime * 0.04 + aSeed * 3.0) * 0.6, 0.0) * 1.5 * uMotion;
        vec3 p = mod(position + drift - uCam + box * 0.5, box) - box * 0.5 + uCam;
        p.y = clamp(p.y, -3.8, 18.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        gl_PointSize = clamp((1.2 + aSeed * 1.6) * uPixelRatio * 40.0 / dist, 0.0, 6.0 * uPixelRatio);
        gl_Position = projectionMatrix * mv;
        vCol = vec3(0.5, 0.6, 0.7) * 0.18 + fieldLight(p) * 0.9;
        vA = (1.0 - fogAmount(dist)) * smoothstep(1.0, 6.0, dist);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying float vA;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vCol * vA * exp(-r * r * 4.0), 1.0); }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const setCount = (n: number) => {
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = Math.random() * 22 - 4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 180;
      seed[i] = Math.random();
    }
    geometry.setAttribute('position', new BufferAttribute(pos, 3));
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 1));
  };
  setCount(count);
  return {
    points,
    setCount,
    setMotion: (m: number) => { uMotion.value = m; },
    setPixelRatio: (r: number) => { uPixelRatio.value = r; },
    follow: (p: Vector3) => { uCam.value = p; },
    dispose: () => { geometry.dispose(); material.dispose(); },
  };
}

export function createAtmosphere(shared: SharedUniforms, dustCount: number) {
  const sky = createSky();
  const floor = createFloor(shared);
  const dust = createDust(shared, dustCount);
  return {
    objects: [sky.mesh, floor.mesh, dust.points],
    dust,
    follow(camera: Vector3) {
      sky.follow(camera);
      floor.follow(camera);
      dust.follow(camera);
    },
    dispose() { sky.dispose(); floor.dispose(); dust.dispose(); },
  };
}
