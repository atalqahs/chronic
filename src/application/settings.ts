export type QualitySetting = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type ReducedMotionSetting = 'system' | 'on' | 'off';

export interface Settings {
  readonly quality: QualitySetting;
  readonly reducedMotion: ReducedMotionSetting;
  readonly ambientMotion: boolean;
}

export const DEFAULT_SETTINGS: Settings = { quality: 'auto', reducedMotion: 'system', ambientMotion: true };

export function sanitizeSettings(raw: unknown): Settings {
  const s = (raw ?? {}) as Partial<Record<keyof Settings, unknown>>;
  const quality = ['auto', 'low', 'medium', 'high', 'ultra'].includes(s.quality as string) ? (s.quality as QualitySetting) : DEFAULT_SETTINGS.quality;
  const reducedMotion = ['system', 'on', 'off'].includes(s.reducedMotion as string) ? (s.reducedMotion as ReducedMotionSetting) : DEFAULT_SETTINGS.reducedMotion;
  const ambientMotion = typeof s.ambientMotion === 'boolean' ? s.ambientMotion : DEFAULT_SETTINGS.ambientMotion;
  return { quality, reducedMotion, ambientMotion };
}
