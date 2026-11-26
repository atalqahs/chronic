/**
 * CHRONOS visual concept lab (design spike — NOT part of the app build).
 * Renders three art-direction concepts (A Obsidian Ribbon, B Glass Conduit, C Machined Table)
 * with real PBR materials, IBL, shadows and colored lights, using the reference composition.
 * URL: ?c=A|B|C  &t=<seconds> (freeze time for deterministic stills)
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

type Concept = 'A' | 'B' | 'C' | 'F';
const params = new URLSearchParams(location.search);
const concept = (params.get('c') ?? 'A') as Concept;
const frozen = params.has('t') ? Number(params.get('t')) : null;
/** F = final merge: A base + C's lamp pool and surface reading + B's orb core (refs 01–03). */
const isF = concept === 'F';

const C = {
  bgCenter: new THREE.Color(isF ? '#141b21' : '#0d1923'), bgEdge: new THREE.Color(isF ? '#040506' : '#04070a'),
  electric: new THREE.Color('#38BDF8'), cyan: new THREE.Color('#70D6FF'), copper: new THREE.Color('#E19A64'),
  steelBlue: new THREE.Color('#8198CF'), gold: new THREE.Color('#BDB38D'), violet: new THREE.Color('#B48CD8'),
  jade: new THREE.Color('#6FCFAE'), silver: new THREE.Color('#DCE6ED'),
};

// ---------- fake data (no personal data) ----------
interface Stop { s: number; title: string; date: string; color: THREE.Color; h: number; kind: 'milestone' | 'event' }
const STOPS: Stop[] = [
  { s: -10.5, title: 'شراء الأرض', date: '2025', color: C.copper, h: 2.0, kind: 'milestone' },
  { s: -4.5, title: 'مراجعة الأهداف', date: 'أغسطس 2026', color: C.steelBlue, h: 1.2, kind: 'event' },
  { s: 10.5, title: 'إطلاق المشروع', date: '2027', color: C.copper, h: 2.1, kind: 'milestone' },
  { s: 17, title: 'رخصة البناء', date: 'مارس 2028', color: C.jade, h: 1.2, kind: 'event' },
  { s: 31.5, title: 'الانتقال للمنزل', date: '2030', color: C.electric, h: 2.3, kind: 'milestone' },
];
const PERIOD = { s0: 20, s1: 27, color: C.violet };

// ---------- path: wide S-curves like the reference ----------
const WAVE = 21, AMP = 4.3;
const pathX = (s: number) => AMP * Math.sin((2 * Math.PI * s) / WAVE + 0.35);
const S_MIN = -40, S_MAX = 95;
const curvePts: THREE.Vector3[] = [];
for (let s = S_MIN; s <= S_MAX; s += 1.5) curvePts.push(new THREE.Vector3(pathX(s), 0, -s));
const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal');
const uOf = (s: number) => (s - S_MIN) / (S_MAX - S_MIN);
const pointAt = (s: number, y = 0) => { const p = curve.getPoint(uOf(s)); p.y = y; return p; };

/** Sweeps a closed 2D profile (side, up) along the curve with Y-up frames (no twist on a planar path). */
function sweep(profile: THREE.Vector2[], s0: number, s1: number, yBase: number, segments: number, sideOffset = 0): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
  const P = profile.length;
  for (let i = 0; i <= segments; i++) {
    const s = s0 + ((s1 - s0) * i) / segments;
    const c = curve.getPoint(uOf(s)); t.copy(curve.getTangent(uOf(s))).setY(0).normalize();
    side.crossVectors(t, up).normalize(); n.copy(up);
    for (let k = 0; k <= P; k++) {
      const q = profile[k % P]!;
      pos.push(c.x + side.x * (q.x + sideOffset), yBase + q.y, c.z + side.z * (q.x + sideOffset));
      uv.push(i / segments, k / P);
      if (i < segments && k < P) {
        const a = i * (P + 1) + k, b = a + P + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function roundedRect(w: number, h: number, r: number, steps = 6): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  const corners = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2]] as const;
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= steps; i++) {
    const a = a0 + (i / steps) * (Math.PI / 2);
    out.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return out;
}
const circle = (r: number, n = 16) => Array.from({ length: n }, (_, i) => new THREE.Vector2(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r));

/** Luminous line along the path with a past→present→future gradient and an optional flowing pulse. */
function lightLine(radius: number, yBase: number, sideOffset: number, intensity: number, flow: boolean) {
  const g = sweep(circle(radius, 8), S_MIN, S_MAX, yBase, 900, sideOffset);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPast: { value: C.steelBlue }, uNow: { value: C.electric }, uFut: { value: C.cyan }, uI: { value: intensity }, uToday: { value: uOf(0) }, uFlow: { value: flow ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uI, uToday, uFlow; uniform vec3 uPast, uNow, uFut; varying vec2 vUv;
      void main(){ float d = vUv.x - uToday; vec3 c = mix(uPast, uFut, smoothstep(-0.05, 0.08, d)); c = mix(c, uNow, exp(-abs(d)*40.0)*0.8);
        float pulse = uFlow > 0.5 ? 0.65 + 0.35 * smoothstep(0.7, 1.0, sin(vUv.x * 160.0 - uTime * 2.2)) : 1.0;
        float fade = smoothstep(0.0, 0.06, vUv.x) * (1.0 - smoothstep(0.55, 0.9, vUv.x));
        gl_FragColor = vec4(c * uI * pulse * fade, 1.0); }`,
  });
  return new THREE.Mesh(g, m);
}

// ---------- renderer / scene ----------
const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
scene.environmentIntensity = concept === 'C' ? 0.32 : 0.22;
scene.fog = new THREE.Fog(C.bgEdge.clone().lerp(C.bgCenter, 0.5), concept === 'C' ? 58 : isF ? 42 : 34, concept === 'C' ? 115 : isF ? 88 : 72);

// Backdrop: dark navy radial gradient (no stars).
const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthWrite: false, depthTest: false,
  uniforms: { uC: { value: C.bgCenter }, uE: { value: C.bgEdge } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
  fragmentShader: `uniform vec3 uC, uE; varying vec2 vUv; void main(){ float d = length((vUv - vec2(0.5, 0.62)) * vec2(1.3, 1.0)); vec3 c = mix(uC, uE, smoothstep(0.05, 0.85, d));
    ${isF ? 'float hz = exp(-pow(length((vUv - vec2(0.82, 0.86)) * vec2(1.6, 1.0)) / 0.32, 2.0)); c += vec3(0.11, 0.13, 0.15) * hz;' : ''}
    gl_FragColor = vec4(c, 1.0); }`,
}));
bg.frustumCulled = false; bg.renderOrder = -100;
scene.add(bg);

const camera = new THREE.PerspectiveCamera(concept === 'C' ? 30 : 29, W / H, 0.5, 400);

// Floor
const floorMat = isF
  ? new THREE.MeshPhysicalMaterial({ color: '#141c22', metalness: 0.35, roughness: 0.55, clearcoat: 0.45, clearcoatRoughness: 0.55, roughnessMap: brushedTexture(), envMapIntensity: 0.9 })
  : concept === 'C'
  ? new THREE.MeshPhysicalMaterial({ color: '#3a4651', metalness: 0.5, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.4, roughnessMap: brushedTexture(), envMapIntensity: 1 })
  : concept === 'B'
    ? new THREE.MeshStandardMaterial({ color: '#111c25', metalness: 0.4, roughness: 0.32 })
    : new THREE.MeshStandardMaterial({ color: '#1a2833', metalness: 0.05, roughness: 0.9 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), floorMat);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(floor);

function brushedTexture() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
  const g = cv.getContext('2d')!; g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 512, 512);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { const v = 90 + rnd() * 90; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(0, rnd() * 512, 512, 1 + rnd() * 1.5); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); return t;
}

// Lights: soft key with tight shadow frustum + low hemisphere fill.
const key = new THREE.DirectionalLight('#dfe9f3', concept === 'C' ? 2.2 : 1.9);
key.position.set(concept === 'C' ? -22 : -9, concept === 'C' ? 9 : 18, 4);
key.target.position.set(0, 0, -10);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -26, right: 26, top: 34, bottom: -34, near: 1, far: 90 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
scene.add(key, key.target, new THREE.HemisphereLight('#20364a', '#05080b', 0.35));
if (concept === 'C' || isF) {
  const lamp = new THREE.SpotLight('#d7e4ef', isF ? 520 : 900, 70, isF ? 0.36 : 0.5, 0.95, 1.7);
  lamp.position.set(isF ? 3 : -4, 26, isF ? 6 : 2); lamp.target.position.set(isF ? pathX(0) : 0, 0, isF ? 1 : -6); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0003;
  scene.add(lamp, lamp.target);
}

// Colored ambient: real point lights at nearby stops tint ribbon/floor (PBR), plus soft floor pools.
function pool(p: THREE.Vector3, color: THREE.Color, r: number, a: number) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: color }, uA: { value: a } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uC; uniform float uA; varying vec2 vP; void main(){ float d = length(vP) / ${r.toFixed(2)}; gl_FragColor = vec4(uC * uA * pow(1.0 - clamp(d,0.0,1.0), 2.4), 1.0); }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.012, p.z); scene.add(m); return m;
}

function fresnelShell(g: THREE.BufferGeometry, color: THREE.Color, k: number) {
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: color }, uK: { value: k } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.6); gl_FragColor = vec4(uC * f * uK, 1.0); }',
  }));
}

/** Light leaking from beneath the path onto the floor (time-graded): reads as a floating object. */
function underglow(width: number, intensity: number) {
  const g = sweep([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0)], S_MIN, S_MAX, 0.01, 900);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPast: { value: C.steelBlue }, uNow: { value: C.electric }, uFut: { value: C.cyan }, uI: { value: intensity }, uToday: { value: uOf(0) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uI, uToday; uniform vec3 uPast, uNow, uFut; varying vec2 vUv;
      void main(){ float d = vUv.x - uToday; vec3 c = mix(uPast, uFut, smoothstep(-0.05, 0.08, d)); c = mix(c, uNow, exp(-abs(d)*30.0)*0.7);
        float across = 1.0 - abs(vUv.y * 2.0 - 1.0); float fade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.5, 0.85, vUv.x));
        gl_FragColor = vec4(c * uI * pow(across, 2.2) * fade, 1.0); }`,
  });
  return new THREE.Mesh(g, m);
}

/** Radar rings drawn in a shader so every ring stays hairline-thin at any radius. */
function radarPlane(center: THREE.Vector3, rMax: number) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uC: { value: isF ? new THREE.Color('#9fe3ff') : C.cyan }, uMax: { value: rMax }, uIntro: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uT, uMax, uIntro; uniform vec3 uC; varying vec2 vP;
      float ring(float r, float R, float w){ return exp(-pow((r - R) / w, 2.0)); }
      void main(){ float r = length(vP); float a = 0.0;
        for (int i = 0; i < ${isF ? 6 : 5}; i++) { float R = ${isF ? '1.3 + float(i) * 1.05' : '1.35 + float(i) * 1.15'}; a += ring(r, R, ${isF ? '0.013' : '0.016 + float(i)*0.002'}) * (${isF ? '0.95 - float(i) * 0.14' : '0.55 - float(i) * 0.1'}) * smoothstep(0.0, 1.0, uIntro * 6.0 - float(i)); }
        for (int k = 0; k < 3; k++) { float p = fract(uT * 0.2 + float(k) / 3.0); float R = mix(1.0, uMax * 0.92, 1.0 - pow(1.0 - p, 1.6)); a += ring(r, R, ${isF ? '0.018' : '0.03'}) * pow(1.0 - p, 1.7) * min(1.0, p * 10.0) * ${isF ? '1.1' : '0.9'} * uIntro; }
        a += exp(-r * r * 0.12) * 0.07;
        gl_FragColor = vec4(uC * a * (1.0 - smoothstep(uMax * 0.85, uMax, r)), 1.0); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rMax * 2, rMax * 2), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.copy(center); scene.add(mesh);
  return m;
}

// ---------- the path, per concept ----------
const RIB_Y = concept === 'C' ? 0 : 0.62;
const animated: { update: (t: number) => void }[] = [];

if (concept === 'A' || isF) {
  const ribbonMat = new THREE.MeshPhysicalMaterial({ color: '#0c131a', metalness: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5, sheen: 0.5, sheenColor: new THREE.Color('#1d4a66'), sheenRoughness: 0.4 });
  const ribbon = new THREE.Mesh(sweep(roundedRect(0.72, 0.34, 0.16, 8), S_MIN, S_MAX, RIB_Y, 800), ribbonMat);
  ribbon.castShadow = true; ribbon.receiveShadow = true; scene.add(ribbon);
  scene.add(underglow(1.6, isF ? 0.07 : 0.13));
} else if (concept === 'B') {
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0b1a24', metalness: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.38, envMapIntensity: 2.2, depthWrite: false });
  const tube = new THREE.Mesh(sweep(circle(0.34, 32), S_MIN, S_MAX, RIB_Y, 800), glass);
  scene.add(tube, fresnelShell(sweep(circle(0.345, 32), S_MIN, S_MAX, RIB_Y, 800), C.cyan, 0.5));
  scene.add(underglow(1.5, 0.12));
  const core = lightLine(0.045, RIB_Y, 0, 2.8, true); scene.add(core);
  animated.push({ update: (t) => { (core.material as THREE.ShaderMaterial).uniforms['uTime']!.value = t; } });
} else {
  // Inlaid black-glass track flush with the table, framed by bevelled metal lips and engraved grooves.
  const inlay = new THREE.Mesh(sweep(roundedRect(0.86, 0.03, 0.012, 2), S_MIN, S_MAX, 0.006, 700), new THREE.MeshPhysicalMaterial({ color: '#03060a', metalness: 0.2, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 }));
  inlay.receiveShadow = true; scene.add(inlay);
  const lip = new THREE.MeshPhysicalMaterial({ color: '#9aa7b2', metalness: 1, roughness: 0.22, envMapIntensity: 1.4 });
  const groove = new THREE.MeshStandardMaterial({ color: '#010203', roughness: 1 });
  for (const side of [-0.47, 0.47]) {
    scene.add(new THREE.Mesh(sweep(circle(0.022, 8), S_MIN, S_MAX, 0.03, 700, side), lip));
    scene.add(new THREE.Mesh(sweep(roundedRect(0.05, 0.004, 0.001, 1), S_MIN, S_MAX, 0.002, 700, side * 1.13), groove));
    scene.add(lightLine(0.006, 0.024, side * 0.88, 0.9, false));
  }
}

// Period: a luminous sleeve over a span of the path.
{
  const prof = concept === 'C' ? roundedRect(1.08, 0.02, 0.008, 2) : concept === 'B' ? circle(0.47, 24) : roundedRect(1.14, 0.42, 0.2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uC: { value: PERIOD.color }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(normalMatrix*normal); vec4 w = modelViewMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*w; }',
    fragmentShader: 'uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ float rim = pow(1.0 - abs(dot(normalize(vN), normalize(-vW))), 2.0); float ends = smoothstep(0.0,0.05,vUv.x)*smoothstep(1.0,0.95,vUv.x); float caps = exp(-pow(vUv.x/0.02,2.0)) + exp(-pow((1.0-vUv.x)/0.02,2.0)); gl_FragColor = vec4(uC*(rim*0.55*ends + caps*0.9), 1.0); }',
  });
  scene.add(new THREE.Mesh(sweep(prof, PERIOD.s0, PERIOD.s1, concept === 'C' ? 0.012 : RIB_Y, 80), mat));
  const mid = pointAt((PERIOD.s0 + PERIOD.s1) / 2);
  pool(mid, PERIOD.color, 5.5, 0.12);
  const pl = new THREE.PointLight(PERIOD.color, 6, 9, 2); pl.position.set(mid.x, 1.6, mid.z); scene.add(pl);
}

// ---------- stops (milestones / events) ----------
const labelRoot = document.getElementById('labels')!;
interface Anchor { pos: THREE.Vector3; el: HTMLElement; reveal: number }
const anchors: Anchor[] = [];
STOPS.forEach((st, i) => {
  const base = pointAt(st.s, concept === 'C' ? 0 : RIB_Y + 0.13);
  const g = new THREE.Group(); g.position.copy(base); scene.add(g);
  const metal = new THREE.MeshPhysicalMaterial({ color: st.color, metalness: 1, roughness: 0.24, clearcoat: 0.6, emissive: st.color, emissiveIntensity: 0.12, envMapIntensity: 1.3 });
  const stemH = st.h * (concept === 'C' ? 1.0 : 1.0);
  let head: THREE.Object3D;
  if (concept === 'B') {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, stemH, 8), new THREE.MeshBasicMaterial({ color: st.color.clone().multiplyScalar(2.2), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = stemH / 2; g.add(beam);
    head = new THREE.Mesh(new THREE.OctahedronGeometry(st.kind === 'milestone' ? 0.46 : 0.3, 0), new THREE.MeshPhysicalMaterial({ color: st.color, metalness: 0, roughness: 0.05, transmission: 0.85, thickness: 0.5, ior: 1.5, emissive: st.color, emissiveIntensity: 0.45, clearcoat: 1, envMapIntensity: 1.6, flatShading: true }));
    head.position.y = stemH + 0.1;
  } else {
    const stemMat = concept === 'C' ? metal : new THREE.MeshStandardMaterial({ color: st.color, emissive: st.color, emissiveIntensity: 1.6, metalness: 0.5, roughness: 0.4 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(concept === 'C' ? 0.06 : 0.026, concept === 'C' ? 0.09 : 0.026, stemH, 16), stemMat);
    stem.position.y = stemH / 2; stem.castShadow = true; g.add(stem);
    if (concept === 'C') { const foot = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 12, 48), metal); foot.rotation.x = Math.PI / 2; foot.position.y = 0.02; g.add(foot); }
    const r = st.kind === 'milestone' ? 0.42 : 0.27;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, st.kind === 'milestone' ? 0.055 : 0.04, 20, 64), metal);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshPhysicalMaterial({ color: '#05090d', metalness: 0.2, roughness: 0.05, clearcoat: 1, emissive: st.color, emissiveIntensity: 0.18, transparent: true, opacity: 0.85 }));
    const glow = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, 0.008, 8, 64), new THREE.MeshBasicMaterial({ color: st.color.clone().multiplyScalar(3) }));
    head = new THREE.Group(); head.add(ring, glass, glow); head.position.y = stemH + r;
    if (isF) { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: st.color.clone().multiplyScalar(2.4) })); dot.position.y = 0.02; g.add(dot); }
    ring.castShadow = true;
  }
  g.add(head);
  pool(base, st.color, st.kind === 'milestone' ? 3.6 : 2.4, st.kind === 'milestone' ? 0.16 : 0.1);
  const pl = new THREE.PointLight(st.color, (st.kind === 'milestone' ? 7 : 3) * (isF ? 0.7 : 1), isF ? 9 : 7, 2); pl.position.set(base.x, stemH * 0.7 + (isF ? 1.4 : 0.5), base.z); scene.add(pl);

  const el = document.createElement('div'); el.className = 'label';
  el.innerHTML = '<b></b><span></span>'; (el.children[0] as HTMLElement).textContent = st.title; (el.children[1] as HTMLElement).textContent = st.date;
  el.style.setProperty('--c', `#${st.color.getHexString()}`); labelRoot.appendChild(el);
  const top = base.clone(); top.y += stemH + (st.kind === 'milestone' ? 0.75 : 0.55);
  anchors.push({ pos: top, el, reveal: 1.6 + i * 0.09 });
  animated.push({ update: (t) => {
    const k = easeOutExpo(clamp01((t - (1.2 + i * 0.09)) / 0.9));
    g.scale.set(1, Math.max(0.001, k), 1);
    head.lookAt(camera.position.x, head.getWorldPosition(new THREE.Vector3()).y, camera.position.z);
  } });
});

// ---------- TODAY orb + radar ----------
const todayBase = pointAt(0, concept === 'C' ? 0 : RIB_Y + 0.13);
const ORB_R = 0.95;
const orbGroup = new THREE.Group(); orbGroup.position.copy(todayBase); orbGroup.position.y += ORB_R * (concept === 'C' ? 0.78 : 0.92); scene.add(orbGroup);
const orbMat = isF
  ? new THREE.MeshPhysicalMaterial({ color: '#0d67a3', metalness: 0.05, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, emissive: C.electric, emissiveIntensity: 0.3, transparent: true, opacity: 0.8, envMapIntensity: 1.9, depthWrite: false })
  : concept === 'B'
  ? new THREE.MeshPhysicalMaterial({ color: '#0a2a40', roughness: 0.03, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.45, envMapIntensity: 2.4, depthWrite: false })
  : new THREE.MeshPhysicalMaterial({ color: '#0f74b5', metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, emissive: C.electric, emissiveIntensity: 0.55, sheen: 0.4, sheenColor: C.cyan, envMapIntensity: 1.6 });
const orb = new THREE.Mesh(new THREE.SphereGeometry(ORB_R, 96, 64), orbMat);
orb.castShadow = concept !== 'B';
orbGroup.add(orb);
// Inner core: gives depth (light from inside), kept below bloom threshold except its heart.
const orbCore = new THREE.Mesh(new THREE.SphereGeometry(ORB_R * (concept === 'B' ? 0.55 : isF ? 0.58 : 0.62), 48, 32), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uC: { value: C.cyan }, uT: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }',
  fragmentShader: `uniform vec3 uC; uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(max(dot(vN,vV),0.0), 2.5); float sw = 0.75 + 0.25*sin(vP.y*9.0 + uT*0.9 + sin(vP.x*6.0 - uT*0.5)*1.4); gl_FragColor = vec4(uC * f * sw * ${isF ? '1.5' : '1.15'}, 1.0); }`,
}));
orbGroup.add(orbCore);
// Fresnel rim shell (soft edge light, not a blob).
const rim = new THREE.Mesh(new THREE.SphereGeometry(ORB_R * 1.06, 64, 48), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
  uniforms: { uC: { value: C.electric } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader: 'uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(uC * f * 0.9, 1.0); }',
}));
orbGroup.add(rim);
const orbLight = new THREE.PointLight(C.electric, 16, 12, 2); orbLight.position.copy(orbGroup.position); orbLight.position.y += isF ? 1.6 : 0.6; scene.add(orbLight);
pool(todayBase, C.electric, 7.5, 0.2);

// Radar: thin concentric rings on the path plane, alpha falling outward; three expand continuously.
const ringY = concept === 'C' ? 0.008 : RIB_Y - 0.14;
const radar = radarPlane(new THREE.Vector3(todayBase.x, ringY, todayBase.z), 10);

const todayLabel = document.createElement('div'); todayLabel.className = 'label today';
todayLabel.innerHTML = '<b>TODAY</b><span>26 نوفمبر 2026</span>'; labelRoot.appendChild(todayLabel);
const endLabels = [['PAST', -16], ['FUTURE', 40]] as const;
const endEls = endLabels.map(([text, s]) => { const el = document.createElement('div'); el.className = 'label end'; el.textContent = text; labelRoot.appendChild(el); return { el, pos: pointAt(s, RIB_Y + 0.6) }; });

animated.push({ update: (t) => {
  const breathe = 1 + Math.sin(t * 1.7) * 0.025;
  orb.scale.setScalar(breathe); (orbCore.material as THREE.ShaderMaterial).uniforms['uT']!.value = t;
  orbLight.intensity = 14 + Math.sin(t * 1.7) * 3;
  radar.uniforms['uT']!.value = t; radar.uniforms['uIntro']!.value = clamp01((t - 0.4) / 1.4);
} });

// ---------- camera: elevated, long lens; intro = slow crane down onto TODAY ----------
const LOOK = new THREE.Vector3(todayBase.x * 0.3, 0, todayBase.z - 9);
const pitch = concept === 'C' ? 1.0 : 0.8;          // radians below horizon
const dist = concept === 'C' ? 52 : 50;
function cameraAt(t: number) {
  const k = easeInOutCubic(clamp01(t / 3.2));
  const d = dist * (1.22 - 0.22 * k), pt = pitch + (1 - k) * 0.12;
  const drift = Math.sin(t * 0.18) * 0.6 * k;           // imperceptible ambient drift (≈10% of primary)
  camera.position.set(LOOK.x + drift - 1.5, LOOK.y + Math.sin(pt) * d, LOOK.z + Math.cos(pt) * d);
  camera.lookAt(LOOK.x, LOOK.y, LOOK.z - (1 - k) * 4);
}

// ---------- post: bloom (selective by threshold) → grade (HDR) → output ----------
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.6, 0.86));
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uAspect: { value: W / H }, uSeed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uExp, uAspect, uSeed; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uSeed) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * uExp; float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(c, c*vec3(0.9,1.0,1.1), (1.0-smoothstep(0.0,0.3,l))*0.5); c = mix(c, c*vec3(1.05,1.0,0.94), smoothstep(0.5,1.5,l)*0.3);
      vec2 q = (vUv - vec2(0.5,0.55)) * vec2(uAspect, 1.0); c *= mix(1.0, smoothstep(0.95, 0.15, length(q)), 0.6);
      c += (h(vUv*900.0) - 0.5) * 0.012; gl_FragColor = vec4(max(c,0.0), 1.0); }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());

// ---------- labels ----------
const v = new THREE.Vector3();
function place(el: HTMLElement, p: THREE.Vector3, alpha: number, dy = 0) {
  v.copy(p).project(camera);
  el.style.transform = `translate(-50%, -100%) translate(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * H + dy).toFixed(1)}px)`;
  el.style.opacity = String(alpha);
}

function frame(t: number) {
  cameraAt(t);
  animated.forEach((a) => a.update(t));
  (grade.uniforms['uExp'] as { value: number }).value = 0.15 + 0.85 * easeOutCubic(clamp01(t / 1.4));
  (grade.uniforms['uSeed'] as { value: number }).value = frozen === null ? t : 0;
  composer.render();
  anchors.forEach((a) => place(a.el, a.pos, clamp01((t - a.reveal) / 0.5)));
  const tp = orbGroup.position.clone(); tp.y += ORB_R + 0.5;
  place(todayLabel, tp, clamp01((t - 1.0) / 0.6));
  endEls.forEach((e) => place(e.el, e.pos, 0.55 * clamp01((t - 2.2) / 0.6)));
}

function clamp01(x: number) { return Math.min(1, Math.max(0, x)); }
function easeOutExpo(x: number) { return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); }
function easeOutCubic(x: number) { return 1 - Math.pow(1 - x, 3); }
function easeInOutCubic(x: number) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

const w = window as unknown as { renderAt: (t: number) => void; ready: boolean };
w.renderAt = (t: number) => frame(t);
renderer.compile(scene, camera);
if (frozen !== null) { frame(frozen); w.ready = true; }
else { const t0 = performance.now(); const loop = () => { frame((performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop(); w.ready = true; }
