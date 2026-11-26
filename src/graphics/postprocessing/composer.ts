import { HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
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
      c *= mix(1.0, smoothstep(1.05, 0.2, length(q)), 0.55);
      c += (hash(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
};

/** MSAA samples on the HDR scene target (thin geometry like the thread needs it). */
export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: Camera, samples: number) {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
  const composer = new EffectComposer(renderer, target);
  const renderPass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), glow.bloom.strength, glow.bloom.radius, glow.bloom.threshold);
  const grade = new ShaderPass(GradeShader);
  const output = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(grade);
  composer.addPass(output);
  let bloomScale = 0.5;

  const u = grade.uniforms as typeof GradeShader.uniforms;
  return {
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
    setBloomEnabled(on: boolean) { bloom.enabled = on; },
    setExposure(v: number) { u.uExposure.value = v; },
    getExposure: () => u.uExposure.value,
    exposure: u.uExposure,
    setDim(v: number) { u.uDim.value = v; },
    /** Sandbox identity: a subtle warm grade over the whole scene. */
    setWarm(v: number) { u.uWarm.value = v; },
    setGrain(v: number) { u.uGrain.value = v; },
    dispose() {
      bloom.dispose();
      grade.dispose();
      output.dispose();
      composer.dispose();
    },
  };
}
export type Composer = ReturnType<typeof createComposer>;
