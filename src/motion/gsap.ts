import { gsap } from 'gsap';

/** Single GSAP entry point so every consumer shares one configured instance. */
export function configureGsap(reducedMotion: boolean): typeof gsap {
  gsap.defaults({ overwrite: 'auto' });
  gsap.globalTimeline.timeScale(1);
  if (reducedMotion) gsap.defaults({ duration: 0.2 });
  return gsap;
}

export { gsap };
