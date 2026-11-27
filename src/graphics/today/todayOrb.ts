import { AdditiveBlending, BackSide, Color, DoubleSide, Group, Mesh, MeshPhysicalMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry } from 'three';
import { hexToNumber, sceneColors } from '@/design-system/tokens';
import type { SharedUniforms } from '../lighting/sharedUniforms';
import { FOG_UNIFORMS, SAFE_MATH } from '../shaders/common';
import { RIBBON_TOP, RIBBON_Y } from '../timeline/threadPath';

export const ORB_RADIUS = 0.95;
const RADAR_MAX = 10;

/**
 * TODAY (ADR-016/018): a real glossy sphere (clearcoat, environment reflections) whose inner light
 * core shows through a slightly translucent shell; a soft fresnel rim; a calm ±2.5% breath; and
 * exactly THREE hairline radar rings emitted from its centre, expanding and fading outward.
 */
export function createTodayOrb(shared: SharedUniforms) {
  const group = new Group();
  const orb = new Group();
  orb.position.y = RIBBON_TOP - 0.04 + ORB_RADIUS * 0.92 - RIBBON_Y;
  group.add(orb);
  const electric = new Color(hexToNumber(sceneColors.today));
  const cyan = new Color(hexToNumber(sceneColors.todayRim));

  const shellGeometry = new SphereGeometry(ORB_RADIUS, 64, 48);
  const shell = new Mesh(shellGeometry, new MeshPhysicalMaterial({
    color: hexToNumber(sceneColors.todayBody), metalness: 0.05, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03,
    emissive: electric, emissiveIntensity: 0.3, transparent: true, opacity: 0.8, envMapIntensity: 1.9, depthWrite: false,
  }));
  shell.castShadow = true;
  shell.renderOrder = 22;

  const motion = { value: 1 };
  const coreGeometry = new SphereGeometry(ORB_RADIUS * 0.58, 48, 32);
  const core = new Mesh(coreGeometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uC: { value: cyan }, uTime: shared.uTime, uMotion: motion },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }',
    fragmentShader: /* glsl */ `${SAFE_MATH} uniform vec3 uC; uniform float uTime, uMotion; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = spow(dot(vN, vV), 2.5); float t = uTime * uMotion;
        float sw = 0.75 + 0.25 * sin(vP.y * 9.0 + t * 0.9 + sin(vP.x * 6.0 - t * 0.5) * 1.4);
        gl_FragColor = vec4(uC * f * sw * 1.5, 1.0); }`,
  }));
  core.renderOrder = 21;

  const rimGeometry = new SphereGeometry(ORB_RADIUS * 1.06, 48, 32);
  const rim = new Mesh(rimGeometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: BackSide, uniforms: { uC: { value: electric } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `${SAFE_MATH} uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f = spow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(uC * f * 0.9, 1.0); }`,
  }));
  rim.renderOrder = 23;
  orb.add(core, shell, rim);

  const speed = { value: 1 };
  const intro = { value: 1 };
  const radarGeometry = new PlaneGeometry(RADAR_MAX * 2, RADAR_MAX * 2);
  radarGeometry.rotateX(-Math.PI / 2);
  const radar = new Mesh(radarGeometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { ...shared, uC: { value: new Color(hexToNumber(sceneColors.radar)) }, uMax: { value: RADAR_MAX }, uSpeed: speed, uIntro: intro },
    vertexShader: 'varying vec2 vP; varying float vDist; void main(){ vP = position.xz; vec4 w = modelMatrix*vec4(position,1.0); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */ `${FOG_UNIFORMS}
      uniform vec3 uC; uniform float uMax, uSpeed, uIntro; varying vec2 vP; varying float vDist;
      void main(){
        float r = length(vP); float a = 0.0;
        for (int k = 0; k < 3; k++) {
          float p = fract(uTime * 0.16 * uSpeed + float(k) / 3.0);
          float R = mix(${(ORB_RADIUS * 1.05).toFixed(3)}, uMax * 0.92, 1.0 - spow(1.0 - p, 1.6));
          float ring = exp(-sq((r - R) / 0.02));
          a += ring * spow(1.0 - p, 1.5) * min(1.0, p * 12.0);
        }
        a *= uIntro;
        a += exp(-r * r * 0.18) * 0.05;
        gl_FragColor = vec4(uC * a * (1.0 - smoothstep(uMax * 0.85, uMax, r)) * (1.0 - fogAmount(vDist)), 1.0);
      }`,
  }));
  radar.position.y = -0.14;
  radar.renderOrder = 3;
  group.add(radar);

  return {
    group,
    /** World height of the orb centre above the group origin (for labels / picking). */
    orbHeight: orb.position.y,
    radius: ORB_RADIUS,
    setReducedMotion(reduced: boolean) { motion.value = reduced ? 0.25 : 1; speed.value = reduced ? 0.4 : 1; },
    setIntro(v: number) { intro.value = v; },
    update(time: number, reduced: boolean) {
      orb.scale.setScalar(reduced ? 1 : 1 + Math.sin(time * 1.7) * 0.025);
    },
    /** Pulse factor for TODAY's coloured light. */
    pulse(time: number) { return 1 + Math.sin(time * 1.7) * 0.18; },
    dispose() {
      shellGeometry.dispose(); coreGeometry.dispose(); rimGeometry.dispose(); radarGeometry.dispose();
      for (const m of [shell, core, rim, radar]) (m.material as { dispose(): void }).dispose();
    },
  };
}
