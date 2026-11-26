import { AdditiveBlending, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from 'three';
import { glow, hexToNumber, sceneColors } from '@/design-system/tokens';
import type { SharedUniforms } from '../lighting/lightField';

const ORB_RADIUS = 0.62;
const RADAR_MAX = 26;

/**
 * TODAY: a real 3D sphere (fresnel rim + inner glow + calm pulse), a soft halo, and
 * continuous radar rings expanding on the thread's plane. The rings are exclusive to TODAY.
 */
export function createTodayOrb(shared: SharedUniforms) {
  const group = new Group();
  const core = new Color(hexToNumber(sceneColors.today));
  const rim = new Color(hexToNumber(sceneColors.todayRim));
  const uniforms = { uTime: shared.uTime, uCore: { value: core }, uRim: { value: rim }, uIntensity: { value: glow.today }, uMotion: { value: 1 }, uBurst: { value: 0 } };

  const sphereGeo = new SphereGeometry(ORB_RADIUS, 64, 48);
  const sphereMat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vLocal;
      void main() { vLocal = position; vNormal = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uCore; uniform vec3 uRim; uniform float uIntensity; uniform float uMotion;
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vNormal); vec3 V = normalize(cameraPosition - vWorld);
        float ndv = max(dot(N, V), 0.0);
        float fres = pow(1.0 - ndv, 2.4);
        float inner = pow(ndv, 2.2);
        float pulse = 0.88 + 0.12 * sin(uTime * 2.1 * uMotion);
        float t = uTime * 0.35 * uMotion;
        float swirl = 0.5 + 0.5 * sin(vLocal.y * 11.0 + t * 2.0 + sin(vLocal.x * 7.0 - t) * 1.6);
        vec3 body = mix(uCore * 0.18, uCore * uIntensity * pulse, pow(ndv, 3.5));
        vec3 col = body + uCore * swirl * inner * 0.45 + uRim * fres * 2.2;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sphere = new Mesh(sphereGeo, sphereMat);
  group.add(sphere);

  const haloGeo = new PlaneGeometry(1, 1);
  const haloMat = new ShaderMaterial({
    uniforms: { ...uniforms, uHalo: { value: glow.todayHalo } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = position.xy * 2.0; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * 4.2; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uCore; uniform float uHalo; uniform float uMotion; uniform float uBurst; varying vec2 vUv;
      void main() {
        float r = length(vUv); if (r > 1.0) discard;
        float pulse = 0.9 + 0.1 * sin(uTime * 2.1 * uMotion);
        float a = exp(-r * r * 12.0) * uHalo * pulse + exp(-r * r * 3.5) * 0.08 + uBurst * exp(-r * r * 3.0);
        gl_FragColor = vec4(uCore * a, 1.0);
      }`,
  });
  const halo = new Mesh(haloGeo, haloMat);
  halo.renderOrder = 20;
  group.add(halo);

  const uSpeed = { value: 1 };
  const radarGeo = new PlaneGeometry(RADAR_MAX * 2, RADAR_MAX * 2);
  radarGeo.rotateX(-Math.PI / 2);
  const radarMat = new ShaderMaterial({
    uniforms: { ...uniforms, uFogColor: shared.uFogColor, uFogDensity: shared.uFogDensity, uMax: { value: RADAR_MAX }, uSpeed },
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vP; varying float vDist;
      void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uCore; uniform vec3 uRim; uniform float uMax; uniform float uSpeed; uniform float uBurst;
      uniform float uFogDensity;
      varying vec2 vP; varying float vDist;
      void main() {
        float r = length(vP);
        if (r > uMax) discard;
        float acc = 0.0;
        for (int k = 0; k < 4; k++) {
          float t = fract(uTime * 0.16 * uSpeed + float(k) * 0.25);
          float e = 1.0 - pow(1.0 - t, 2.2);
          float R = mix(0.9, uMax, e);
          float width = mix(0.05, 0.42, e);
          float ring = exp(-pow((r - R) / width, 2.0));
          acc += ring * pow(1.0 - t, 1.8) * (0.55 + 0.45 * smoothstep(0.0, 0.08, t));
        }
        acc += uBurst * exp(-pow((r - uBurst * uMax) / 1.2, 2.0)) * (1.0 - uBurst);
        float x = uFogDensity * vDist;
        vec3 col = mix(uCore, uRim, 0.35) * acc * 0.9 * exp(-x * x);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const radar = new Mesh(radarGeo, radarMat);
  radar.renderOrder = 4;
  group.add(radar);

  return {
    group,
    radius: ORB_RADIUS,
    setMotion(reduced: boolean) {
      uniforms.uMotion.value = reduced ? 0.25 : 1;
      uSpeed.value = reduced ? 0.35 : 1;
    },
    /** 0..1 progress of the intro shockwave (0 = none). */
    setBurst(v: number) { uniforms.uBurst.value = v; },
    /** Pulse phase used to modulate the TODAY emitter in the light field. */
    pulse(time: number) { return 0.85 + 0.25 * Math.max(0, Math.sin(time * 2.1)); },
    dispose() {
      sphereGeo.dispose(); sphereMat.dispose(); haloGeo.dispose(); haloMat.dispose(); radarGeo.dispose(); radarMat.dispose();
    },
  };
}
