import {
  CanvasTexture, Color, DirectionalLight, Fog, HemisphereLight, Mesh, PlaneGeometry, PMREMGenerator,
  RepeatWrapping, ShaderMaterial, ShadowMaterial, SpotLight, Vector3, type Scene, type Texture, type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { hexToNumber, sceneColors } from '@/design-system/tokens';
import { FOG_UNIFORMS, SAFE_MATH } from '../shaders/common';
import type { SharedUniforms } from './sharedUniforms';

/**
 * World of the A+ direction (ADR-016/017): charcoal backdrop with a soft haze, a glossy brushed
 * floor that catches colour and shadows, IBL reflections, a key light with a tight shadow frustum
 * that follows the focus, and a faint lamp pool over TODAY. No stars, no particles.
 */
export function createAtmosphere(scene: Scene, shared: SharedUniforms) {
  scene.fog = new Fog(hexToNumber(sceneColors.fog), 40, 90);

  const backdrop = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: {
      uC: { value: new Color(hexToNumber(sceneColors.backdropCenter)) },
      uE: { value: new Color(hexToNumber(sceneColors.backdropEdge)) },
      uH: { value: new Color(hexToNumber(sceneColors.haze)) },
      uAspect: { value: 0.5 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
    fragmentShader: /* glsl */ `${SAFE_MATH} uniform vec3 uC, uE, uH; uniform float uAspect; varying vec2 vUv;
      void main(){ float d = length((vUv - vec2(0.5, 0.62)) * vec2(1.3 * min(1.0, uAspect * 2.0), 1.0));
        vec3 c = mix(uC, uE, smoothstep(0.05, 0.85, d));
        float hz = exp(-sq(length((vUv - vec2(0.82, 0.86)) * vec2(1.6, 1.0)) / 0.32));
        gl_FragColor = vec4(c + uH * hz * 0.75, 1.0); }`,
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;

  // Floor: a dedicated lightweight shader (no per-light loop over every pixel — ADR-017 perf note):
  // charcoal base, brushed streak detail, an analytic lamp pool around TODAY, fog. Real shadows are
  // added by a cheap shadow-only catcher on top. Coloured light pools come from colorLights.
  const streaks = brushedTexture();
  const lampAt = { value: new Vector3() };
  const floorMaterial = new ShaderMaterial({
    uniforms: {
      ...shared,
      uBase: { value: new Color(hexToNumber(sceneColors.floor)) },
      uLamp: { value: new Color(hexToNumber(sceneColors.lamp)) },
      uLampAt: lampAt,
      uStreaks: { value: streaks },
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `${FOG_UNIFORMS}
      uniform vec3 uBase, uLamp, uLampAt; uniform sampler2D uStreaks; varying vec3 vW;
      void main(){
        float streak = texture2D(uStreaks, vW.xz / 7.0).r;
        float d = length(vW.xz - uLampAt.xz);
        float pool = exp(-sq(d / 7.5));
        vec3 c = uBase * (0.75 + 0.5 * streak) + uLamp * pool * (0.06 + 0.05 * streak);
        gl_FragColor = vec4(mix(c, uFogColor, fogAmount(length(cameraPosition - vW))), 1.0);
      }`,
  });
  const floorGeometry = new PlaneGeometry(400, 400);
  floorGeometry.rotateX(-Math.PI / 2);
  const floor = new Mesh(floorGeometry, floorMaterial);
  floor.renderOrder = -10;
  const shadowMaterial = new ShadowMaterial({ opacity: 0.55 });
  const shadowCatcher = new Mesh(floorGeometry, shadowMaterial);
  shadowCatcher.position.y = 0.004;
  shadowCatcher.receiveShadow = true;
  shadowCatcher.renderOrder = -9;

  const key = new DirectionalLight(hexToNumber(sceneColors.keyLight), 1.9);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 30, bottom: -30, near: 1, far: 80 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  const hemi = new HemisphereLight(hexToNumber(sceneColors.hemiSky), hexToNumber(sceneColors.hemiGround), 0.35);
  const lamp = new SpotLight(hexToNumber(sceneColors.lamp), 320, 70, 0.36, 0.95, 1.7);
  lamp.castShadow = false;

  scene.add(backdrop, floor, shadowCatcher, key, key.target, hemi, lamp, lamp.target);
  let envTexture: Texture | null = null;

  return {
    /** IBL needs the renderer: prefiltered RoomEnvironment for reflections on obsidian and glass. */
    attach(renderer: WebGLRenderer) {
      const pmrem = new PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      envTexture = pmrem.fromScene(room, 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.26;
      pmrem.dispose();
      room.traverse((o) => (o as Mesh).geometry?.dispose());
    },
    setShadowMap(size: number) {
      key.castShadow = size > 0;
      if (size > 0) {
        key.shadow.mapSize.set(size, size);
        key.shadow.map?.dispose();
        key.shadow.map = null;
      }
    },
    setAspect(aspect: number) { (backdrop.material as ShaderMaterial).uniforms['uAspect'] = { value: aspect }; },
    /** Keeps the shadow frustum tight around what the camera sees; lamp hangs above TODAY; fog follows framing. */
    follow(look: Vector3, today: Vector3, cameraDistance: number) {
      key.position.set(look.x - 9, 18, look.z + 14);
      key.target.position.copy(look);
      lamp.position.set(today.x + 3, 26, today.z + 5);
      lamp.target.position.set(today.x, 0, today.z);
      lampAt.value.copy(today);
      const fog = scene.fog as Fog;
      fog.near = cameraDistance * 0.85;
      fog.far = cameraDistance * 1.8;
      shared.uFogNear.value = fog.near;
      shared.uFogFar.value = fog.far;
    },
    dispose() {
      backdrop.geometry.dispose(); (backdrop.material as ShaderMaterial).dispose();
      floorGeometry.dispose(); floorMaterial.dispose(); shadowMaterial.dispose(); streaks?.dispose();
      key.dispose(); lamp.dispose(); hemi.dispose(); envTexture?.dispose();
      scene.remove(backdrop, floor, shadowCatcher, key, key.target, hemi, lamp, lamp.target);
    },
  };
}

/** Seeded brushed-metal streak detail (procedural, no asset). DOM-guarded for headless use. */
function brushedTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const v = Math.round(90 + rnd() * 90);
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    g.fillRect(0, rnd() * 512, 512, 1 + rnd() * 1.5);
  }
  const t = new CanvasTexture(cv);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
