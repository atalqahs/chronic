import { cssEases, durations } from './tokens';

/** Publishes motion tokens as CSS custom properties. */
export function applyCssMotion(root: HTMLElement = document.documentElement): void {
  root.style.setProperty('--ease-quick', cssEases.quick);
  root.style.setProperty('--ease-base', cssEases.base);
  for (const [k, v] of Object.entries(durations)) root.style.setProperty(`--dur-${k}`, `${Math.round(v * 1000)}ms`);
}
