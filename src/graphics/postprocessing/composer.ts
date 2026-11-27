import { HalfFloatType, UnsignedByteType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { glow } from '@/design-system/tokens';

/** Cinematic grade: exposure, gentle teal/warm split, vignette, fine grain, dimming. HDR in, HDR out. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1 },
    uDim: { value: 0 },
    uTime: { value: 0 },
    uGrain: { value: 0.012 },
    uAspect: { value: 1 },
    uWarm: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uExposure; uniform float uDim; uniform float uTime; uniform float uGrain; uniform float uAspect; uniform float uWarm;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure * (1.0 - uDim * 0.28);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c, c * vec3(0.92, 1.0, 1.08), smoothstep(0.0, 0.25, 0.25 - l) * 0.6);
      c = mix(c, c * vec3(1.06, 1.0, 0.95), smoothstep(0.4, 1.4, l) * 0.35);
      c = mix(c, c * vec3(1.1, 1.0, 0.78), uWarm * 0.35);
      vec2 q = (vUv - vec2(0.5, 0.55)) * vec2(uAspect, 1.0);
      c *= mix(1.0, 1.0 - smoothstep(0.2, 1.05, length(q)), 0.55);
      c += (hash(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
};

/**
 * NaN/Inf guard before bloom (defence in depth): bloom blurs neighbourhoods, so a single invalid pixel
 * would otherwise spread over the whole frame. Also clamps extreme HDR spikes (fireflies).
 */
const GuardShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() { vec3 c = texture2D(tDiffuse, vUv).rgb;
      bool bad = any(isnan(c)) || any(isinf(c));
      gl_FragColor = vec4(bad ? vec3(0.0) : clamp(c, 0.0, 32.0), 1.0); }`,
};

export interface ComposerOptions {
  /** MSAA samples on the scene target (thin geometry needs it). */
  readonly samples: number;
  /** Force an LDR (8-bit) pipeline without MSAA — the safe fallback path. */
  readonly safe?: boolean;
}

/**
 * Post chain: RenderPass → NaN guard → bloom → grade (HDR) → OutputPass (tone mapping once).
 * HDR targets are used only when the GPU can render to half-float (EXT_color_buffer_*); otherwise
 * the chain degrades to 8-bit without bloom instead of producing an incomplete framebuffer.
 */
export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: Camera, options: ComposerOptions) {
  const hdr = !options.safe && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const samples = options.safe ? 0 : options.samples;
  const target = new WebGLRenderTarget(1, 1, { type: hdr ? HalfFloatType : UnsignedByteType, samples });
  const composer = new EffectComposer(renderer, target);
  const renderPass = new RenderPass(scene, camera);
  const guard = new ShaderPass(GuardShader);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), glow.bloom.strength, glow.bloom.radius, glow.bloom.threshold);
  bloom.enabled = hdr;
  const grade = new ShaderPass(GradeShader);
  const output = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(guard);
  composer.addPass(bloom);
  composer.addPass(grade);
  composer.addPass(output);
  let bloomScale = 0.5;

  const u = grade.uniforms as typeof GradeShader.uniforms;
  return {
    diagnostics: { hdr, samples, safe: Boolean(options.safe) },
    render(time: number) {
      u.uTime.value = time % 100;
      composer.render();
    },
    setSize(w: number, h: number, pixelRatio: number) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      bloom.resolution.set(w * pixelRatio * bloomScale, h * pixelRatio * bloomScale);
      bloom.setSize(Math.round(w * pixelRatio * bloomScale), Math.round(h * pixelRatio * bloomScale));
      u.uAspect.value = w / Math.max(1, h);
    },
    setBloomScale(scale: number) { bloomScale = scale; },
    setBloomEnabled(on: boolean) { bloom.enabled = on && hdr; },
    setExposure(v: number) { u.uExposure.value = v; },
    getExposure: () => u.uExposure.value,
    exposure: u.uExposure,
    setDim(v: number) { u.uDim.value = v; },
    /** Sandbox identity: a subtle warm grade over the whole scene. */
    setWarm(v: number) { u.uWarm.value = v; },
    setGrain(v: number) { u.uGrain.value = v; },
    dispose() {
      bloom.dispose();
      guard.dispose();
      grade.dispose();
      output.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
export type Composer = ReturnType<typeof createComposer>;
