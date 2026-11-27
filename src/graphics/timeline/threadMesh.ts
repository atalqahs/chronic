import { AdditiveBlending, Color, DoubleSide, Mesh, MeshPhysicalMaterial, ShaderMaterial } from 'three';
import { hexToNumber, sceneColors } from '@/design-system/tokens';
import type { SharedUniforms } from '../lighting/sharedUniforms';
import { FOG_UNIFORMS } from '../shaders/common';
import { roundedRect, strip, sweepProfile } from './sweep';
import { RIBBON_Y } from './threadPath';

const BEHIND = 70;
const AHEAD = 170;
const REBUILD_DISTANCE = 40;

/**
 * The path (ADR-016): an obsidian ribbon — dark glossy body with a capsule section, clearcoat and
 * sheen, casting a real shadow — floating above the floor, with time-graded light leaking beneath
 * it (past steel-blue → TODAY electric → future cyan; gold in a sandbox). No lane markings.
 */
export function createThread(shared: SharedUniforms) {
  const ribbonMaterial = new MeshPhysicalMaterial({
    color: hexToNumber(sceneColors.ribbon), metalness: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06,
    envMapIntensity: 1.5,
  });
  const glowUniforms = {
    ...shared,
    uTodayS: { value: 0 },
    uPast: { value: new Color(hexToNumber(sceneColors.threadPast)) },
    uNow: { value: new Color(hexToNumber(sceneColors.threadPresent)) },
    uFut: { value: new Color(hexToNumber(sceneColors.threadFuture)) },
    uSandbox: { value: new Color(hexToNumber(sceneColors.threadSandbox)) },
    uVariant: { value: 0 },
    uS0: { value: 0 },
    uS1: { value: 1 },
  };
  const glowMaterial = new ShaderMaterial({
    uniforms: glowUniforms, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: /* glsl */ `varying vec2 vUv; varying float vDist;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `${FOG_UNIFORMS}
      uniform float uTodayS, uVariant, uS0, uS1; uniform vec3 uPast, uNow, uFut, uSandbox; varying vec2 vUv; varying float vDist;
      void main(){ float s = mix(uS0, uS1, vUv.x); float d = s - uTodayS;
        vec3 c = mix(uPast, uFut, smoothstep(-6.0, 10.0, d)); c = mix(c, uNow, exp(-abs(d) / 6.0) * 0.7); c = mix(c, uSandbox, uVariant);
        float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
        gl_FragColor = vec4(c * (0.075 + 0.07 * uVariant) * spow(across, 2.2) * (1.0 - fogAmount(vDist)), 1.0); }`,
  });
  const ribbon = new Mesh(undefined, ribbonMaterial);
  ribbon.castShadow = true;
  ribbon.receiveShadow = true;
  const glow = new Mesh(undefined, glowMaterial);
  glow.renderOrder = 2;
  let builtAt = Number.NaN;
  const profile = roundedRect(0.72, 0.34, 0.16, 5);

  function build(center: number) {
    builtAt = center;
    const s0 = center - BEHIND, s1 = center + AHEAD;
    ribbon.geometry.dispose();
    ribbon.geometry = sweepProfile(profile, s0, s1, 480);
    glow.geometry.dispose();
    glow.geometry = sweepProfile(strip(1.6), s0, s1, 300, 0.012 - RIBBON_Y);
    glowUniforms.uS0.value = s0;
    glowUniforms.uS1.value = s1;
  }

  return {
    objects: [ribbon, glow],
    update(focusS: number, force = false) {
      if (force || !(Math.abs(focusS - builtAt) < REBUILD_DISTANCE)) build(focusS);
    },
    setTodayS(s: number) { glowUniforms.uTodayS.value = s; },
    /** Clearcoat (a second reflection lobe) only where the GPU budget allows it. */
    setDetail(rich: boolean) {
      ribbonMaterial.clearcoat = rich ? 1 : 0;
      ribbonMaterial.roughness = rich ? 0.2 : 0.16;
    },
    setVariant(variant: 'actual' | 'sandbox') {
      const sandbox = variant === 'sandbox';
      glowUniforms.uVariant.value = sandbox ? 1 : 0;
      ribbonMaterial.color.setHex(hexToNumber(sandbox ? sceneColors.sandboxRibbon : sceneColors.ribbon));
    },
    dispose() {
      ribbon.geometry.dispose(); glow.geometry.dispose(); ribbonMaterial.dispose(); glowMaterial.dispose();
    },
  };
}
