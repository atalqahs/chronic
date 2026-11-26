import type { QualityLevel } from '../contract';

export interface QualityPreset {
  readonly maxDpr: number;
  readonly bloomScale: number;
  readonly emitters: number;
  readonly dust: number;
  readonly threadSides: number;
  readonly bloom: boolean;
  readonly msaa: number;
}

export const QUALITY_PRESETS: Readonly<Record<QualityLevel, QualityPreset>> = {
  low: { msaa: 0, maxDpr: 1, bloomScale: 0.25, emitters: 8, dust: 500, threadSides: 6, bloom: true },
  medium: { msaa: 2, maxDpr: 1.5, bloomScale: 0.5, emitters: 16, dust: 1200, threadSides: 8, bloom: true },
  high: { msaa: 4, maxDpr: 2, bloomScale: 0.5, emitters: 24, dust: 2000, threadSides: 10, bloom: true },
  ultra: { msaa: 4, maxDpr: 2.5, bloomScale: 1, emitters: 32, dust: 3000, threadSides: 12, bloom: true },
};

export const QUALITY_ORDER: readonly QualityLevel[] = ['low', 'medium', 'high', 'ultra'];

/** Phones start at 'high', larger screens at 'ultra'; adaptive scaling only ever steps down. */
export function initialQuality(): QualityLevel {
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return coarse ? 'high' : 'ultra';
}

export const lowerQuality = (q: QualityLevel): QualityLevel => QUALITY_ORDER[Math.max(0, QUALITY_ORDER.indexOf(q) - 1)] ?? 'low';
