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
  glass: 'rgba(13, 15, 18, 0.70)',
  glassStrong: 'rgba(13, 15, 18, 0.92)',
  hairline: 'rgba(214, 220, 225, 0.10)',
  hairlineStrong: 'rgba(214, 220, 225, 0.20)',
  scrim: 'rgba(5, 6, 8, 0.45)',
} as const;

/**
 * UI identity — "Bruce Wayne Dark Luxury" (owner decision, ADR-019): charcoal & graphite surfaces,
 * matte antique bronze for actions and selected states, silver text and icons, thin metallic edges,
 * minimal soft glow. Blue is reserved for TODAY. Components use these semantic roles only.
 */
export const ui = {
  surface: '#0D0F12',
  surfaceRaised: '#171A1E',
  text: '#D6DCE1',
  textMuted: '#8D959C',
  textFaint: '#5F676E',
  icon: '#C9D0D6',
  accent: '#A8865A',
  accentHigh: '#C4A578',
  accentLow: '#7C6141',
  accentInk: '#0D0F12',
  accentSoft: 'rgba(168, 134, 90, 0.14)',
  accentEdge: 'rgba(196, 165, 120, 0.55)',
  accentGlow: 'rgba(196, 165, 120, 0.16)',
  metalEdge: 'rgba(214, 220, 225, 0.14)',
  metalHighlight: 'rgba(255, 255, 255, 0.06)',
  danger: '#C27C70',
  warning: '#B7875E',
  sandbox: palette.gold,
  today: palette.electric,
  todayHigh: palette.cyan,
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
