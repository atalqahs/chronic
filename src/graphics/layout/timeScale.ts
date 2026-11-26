import { clamp } from '@/shared/math';
import { ZOOM_LEVELS, ZOOM_MAX, ZOOM_MIN, type ZoomLevelName } from '../contract';

/**
 * World units per day at each named level (planning/GRAPHICS_ARCHITECTURE.md §3).
 * Interpolated log-linearly so zooming feels uniform. Date→distance stays linear at any zoom.
 */
const ANCHORS = [6.0, 1.2, 0.3, 0.035, 0.0045] as const;

export function unitsPerDay(zoom: number): number {
  const z = clamp(zoom, ZOOM_MIN, ZOOM_MAX);
  const i = Math.min(Math.floor(z), ANCHORS.length - 2);
  const t = z - i;
  const a = Math.log(ANCHORS[i] ?? ANCHORS[0]);
  const b = Math.log(ANCHORS[i + 1] ?? ANCHORS[4]);
  return Math.exp(a + (b - a) * t);
}

export const zoomLevelName = (zoom: number): ZoomLevelName =>
  ZOOM_LEVELS[clamp(Math.round(zoom), 0, ZOOM_LEVELS.length - 1)] ?? 'month';

export const zoomForLevel = (level: ZoomLevelName): number => ZOOM_LEVELS.indexOf(level);

export const clampZoom = (zoom: number): number => clamp(zoom, ZOOM_MIN, ZOOM_MAX);
