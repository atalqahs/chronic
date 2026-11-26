/**
 * Public contract of the graphics engine. This is the ONLY graphics module the UI may import.
 * The engine knows nothing about the domain: it renders a SceneModel and reports interactions.
 */

export type MarkerKind = 'event' | 'milestone' | 'period';
/** Visual treatment, mapped from item status by the presentation layer. */
export type MarkerStyle = 'solid' | 'soft' | 'hollow' | 'core' | 'pulse' | 'muted';

export interface SceneMarker {
  readonly id: string;
  readonly kind: MarkerKind;
  /** Day number (days since 1970-01-01) where the marker sits (actual date when known). */
  readonly day: number;
  /** End day for periods. */
  readonly endDay: number | null;
  /** Planned day when it differs from the actual day (rendered as a faint ghost). */
  readonly plannedDay: number | null;
  readonly color: number;
  readonly intensity: number;
  readonly style: MarkerStyle;
  readonly importance: number;
  readonly title: string;
  readonly dateLabel: string;
  readonly hasSubTimeline: boolean;
}

export interface SceneLink {
  readonly fromId: string;
  readonly toId: string;
}

export interface SceneModel {
  /** Day number of today in the user's local calendar. */
  readonly today: number;
  readonly todayLabel: string;
  readonly todayDateLabel: string;
  readonly variant: 'actual' | 'sandbox';
  readonly markers: readonly SceneMarker[];
  readonly selectedId: string | null;
  readonly links: readonly SceneLink[];
  /** Localized tick label formatter inputs: year labels are numeric; month names come from here. */
  readonly monthNames: readonly string[];
}

export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export interface EngineOptions {
  readonly quality: QualityLevel | 'auto';
  readonly reducedMotion: boolean;
  readonly ambientMotion: boolean;
  /** Dims the scene slightly (e.g. while a sheet covers part of it). */
  readonly dimmed: boolean;
}

export const ZOOM_LEVELS = ['day', 'week', 'month', 'year', 'decade'] as const;
export type ZoomLevelName = (typeof ZOOM_LEVELS)[number];
export const ZOOM_MIN = 0;
export const ZOOM_MAX = 4;

export interface ViewState {
  readonly focusDay: number;
  readonly zoom: number;
  readonly level: ZoomLevelName;
}

export interface PerfSample {
  readonly fps: number;
  readonly frameMs: number;
  readonly quality: QualityLevel;
  readonly drawCalls: number;
  readonly triangles: number;
}

export interface EngineEvents {
  select: { readonly id: string | null };
  view: ViewState;
  perf: PerfSample;
  contextLost: { readonly lost: boolean };
}

export interface TimelineEngine {
  mount(host: HTMLElement): void;
  setScene(model: SceneModel): void;
  setOptions(options: Partial<EngineOptions>): void;
  flyTo(day: number, options?: { zoom?: number; instant?: boolean }): void;
  goToday(): void;
  travel(days: number): void;
  setZoom(zoom: number): void;
  zoomBy(delta: number): void;
  /** Cinematic dive into / out of a timeline. Resolves at the midpoint (screen dark) so the caller can swap scenes. */
  transition(direction: 'enter' | 'exit', midpoint: () => void): Promise<void>;
  playIntro(): void;
  getView(): ViewState;
  on<E extends keyof EngineEvents>(event: E, listener: (payload: EngineEvents[E]) => void): () => void;
  dispose(): void;
}

export type EngineFactory = () => TimelineEngine;
