/**
 * CHRONOS design tokens — the single source of truth for color, type, spacing and glow.
 * CSS consumes them as custom properties (applyCssTokens); the graphics engine consumes the
 * numeric forms. Never hard-code these values elsewhere. See planning/DESIGN_SYSTEM.md.
 */
export const palette = {
  void: '#05070B',
  night: '#080B10',
  deepNight: '#090D12',
  graphite: '#182630',
  steel: '#40505D',
  silver: '#DCE6ED',
  mist: '#8A9AA6',
  electric: '#38BDF8',
  cyan: '#70D6FF',
  copper: '#E19A64',
  steelBlue: '#8198CF',
  gold: '#BDB38D',
  danger: '#E0736B',
  violet: '#B48CD8',
  jade: '#6FCFAE',
} as const;
export type PaletteKey = keyof typeof palette;

/** Suggested category colors offered in the category editor (first-run defaults use them in order). */
export const categorySwatches = [
  palette.electric, palette.copper, palette.steelBlue, palette.gold, palette.violet, palette.jade, palette.cyan, palette.danger,
] as const;

export const surfaces = {
  glass: 'rgba(9, 13, 18, 0.64)',
  glassStrong: 'rgba(9, 13, 18, 0.86)',
  hairline: 'rgba(220, 230, 237, 0.09)',
  hairlineStrong: 'rgba(220, 230, 237, 0.18)',
  scrim: 'rgba(5, 7, 11, 0.42)',
} as const;

export const typography = {
  sans: "'IBM Plex Sans Arabic', system-ui, -apple-system, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
  scale: { xs: 11, sm: 13, md: 15, lg: 17, xl: 22, xxl: 28 },
  lineHeight: { arabic: 1.6, tight: 1.25 },
} as const;

export const spacing = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, touch: 44 } as const;
export const radii = { field: 12, sheet: 22, pill: 999 } as const;

/** HDR emissive intensities for the 3D scene (values > 1 feed the bloom pass). */
export const glow = {
  today: 1.5,
  todayHalo: 0.9,
  milestone: 2.4,
  event: 1.4,
  period: 0.9,
  cluster: 1.1,
  thread: 1.5,
  bloom: { strength: 0.55, radius: 0.6, threshold: 0.86 },
} as const;

/** Visual emphasis by item status (glow multiplier + marker style). Keys mirror the domain statuses. */
export const statusAppearance = {
  confirmed: { factor: 1.0, style: 'solid' },
  expected: { factor: 0.8, style: 'soft' },
  possible: { factor: 0.55, style: 'hollow' },
  completed: { factor: 0.7, style: 'core' },
  postponed: { factor: 0.6, style: 'pulse' },
  cancelled: { factor: 0.18, style: 'muted' },
} as const;

/** Scene colors for the A+ art direction (ADR-016): charcoal world, obsidian path, blue TODAY. */
export const sceneColors = {
  backdropCenter: '#141B21',
  backdropEdge: '#040506',
  haze: '#1C2126',
  fog: '#0C1014',
  floor: '#141C22',
  ribbon: '#0C131A',
  sandboxRibbon: '#2E2614',
  threadPast: palette.steelBlue,
  threadPresent: palette.electric,
  threadFuture: palette.cyan,
  threadSandbox: palette.gold,
  today: palette.electric,
  todayRim: palette.cyan,
  todayBody: '#0D67A3',
  radar: '#9FE3FF',
  keyLight: '#DFE9F3',
  lamp: '#D7E4EF',
  hemiSky: '#20364A',
  hemiGround: '#05080B',
} as const;

export const hexToNumber = (hex: string): number => Number.parseInt(hex.slice(1), 16);
