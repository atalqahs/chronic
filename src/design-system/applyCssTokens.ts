import { palette, radii, spacing, surfaces, typography, ui } from './tokens';

/** Publishes tokens as CSS custom properties so stylesheets never duplicate values. */
export function applyCssTokens(root: HTMLElement = document.documentElement): void {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(palette)) vars[`--c-${k}`] = v;
  for (const [k, v] of Object.entries(surfaces)) vars[`--s-${k}`] = v;
  for (const [k, v] of Object.entries(ui)) vars[`--ui-${k}`] = v;
  for (const [k, v] of Object.entries(spacing)) vars[`--sp-${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(radii)) vars[`--r-${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(typography.scale)) vars[`--fs-${k}`] = `${v}px`;
  vars['--font-sans'] = typography.sans;
  vars['--font-mono'] = typography.mono;
  vars['--lh-arabic'] = String(typography.lineHeight.arabic);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}
