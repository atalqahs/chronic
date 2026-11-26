import type { QualityLevel } from '../contract';

export interface QualityPreset {
  readonly maxDpr: number;
  readonly bloomScale: number;
  readonly bloom: boolean;
  readonly msaa: number;
  /** Shadow map size (0 = shadows off). */
  readonly shadowMap: number;
  /** Fixed number of coloured point lights (never changes at runtime: avoids shader recompiles). */
  readonly pointLights: number;
}

export const QUALITY_PRESETS: Readonly<Record<QualityLevel, QualityPreset>> = {
  low: { msaa: 0, maxDpr: 1, bloomScale: 0.25, bloom: true, shadowMap: 0, pointLights: 2 },
  medium: { msaa: 2, maxDpr: 1.5, bloomScale: 0.5, bloom: true, shadowMap: 1024, pointLights: 4 },
  high: { msaa: 4, maxDpr: 2, bloomScale: 0.5, bloom: true, shadowMap: 1536, pointLights: 6 },
  ultra: { msaa: 4, maxDpr: 2.5, bloomScale: 1, bloom: true, shadowMap: 2048, pointLights: 8 },
};

export const QUALITY_ORDER: readonly QualityLevel[] = ['low', 'medium', 'high', 'ultra'];

/** Phones start at 'high', larger screens at 'ultra'; adaptive scaling only ever steps down. */
export function initialQuality(): QualityLevel {
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return coarse ? 'high' : 'ultra';
}

export const lowerQuality = (q: QualityLevel): QualityLevel => QUALITY_ORDER[Math.max(0, QUALITY_ORDER.indexOf(q) - 1)] ?? 'low';
