/** Motion tokens — single source for GSAP and CSS timing (planning/MOTION_SYSTEM.md). */
export const durations = { instant: 0.12, quick: 0.22, base: 0.38, sheet: 0.48, transitionOut: 0.55, transitionIn: 0.7 } as const;

export const eases = {
  instant: 'power1.out',
  quick: 'power2.out',
  base: 'power3.out',
  sheet: 'expo.out',
  flight: 'power3.inOut',
  dive: 'power2.in',
  emerge: 'expo.out',
} as const;

export const cssEases = {
  quick: 'cubic-bezier(.22,.61,.36,1)',
  base: 'cubic-bezier(.16,1,.3,1)',
} as const;

/** Camera springs (critically damped approach rates, 1/s) and inertia friction. */
export const cameraMotion = {
  focusRate: 9,
  zoomRate: 7,
  yawRate: 4.5,
  poseRate: 5,
  inertiaFriction: 3.2,
  flightMin: 1.0,
  flightMax: 2.4,
  idleBreathDelay: 3,
  idleBreathAmplitude: 0.05,
} as const;

export const stagger = 0.04;
