import type { WebGLRenderer } from 'three';

export type HealthVerdict = 'ok' | 'black' | null;

const SAMPLE_POINTS: readonly [number, number][] = [[0.5, 0.5], [0.5, 0.2], [0.5, 0.8], [0.25, 0.6], [0.75, 0.4]];

/**
 * Start-up frame health check: a few times during the first seconds, read 5 pixels of the presented
 * frame. A frame that is exactly black everywhere (the backdrop alone is never pure black) means the
 * GPU pipeline failed (e.g. NaN propagation, unsupported render target). Stops after a verdict, so the
 * readback cost (a GPU sync) is paid only a handful of times per session.
 */
export function createRenderHealth(renderer: WebGLRenderer) {
  let frame = 0;
  let checks = 0;
  let blackStreak = 0;
  let finished = false;
  const px = new Uint8Array(4);

  function frameIsBlack(): boolean {
    const gl = renderer.getContext();
    renderer.setRenderTarget(null);
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    return SAMPLE_POINTS.every(([x, y]) => {
      gl.readPixels(Math.floor(w * x), Math.floor(h * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return (px[0] ?? 0) + (px[1] ?? 0) + (px[2] ?? 0) === 0;
    });
  }

  return {
    /** Call right after the frame was rendered to the screen. */
    afterRender(): HealthVerdict {
      if (finished) return null;
      frame++;
      if (frame < 45 || frame % 15 !== 0) return null;
      checks++;
      blackStreak = frameIsBlack() ? blackStreak + 1 : 0;
      if (blackStreak >= 2) { finished = true; return 'black'; }
      if (checks >= 4) { finished = true; return 'ok'; }
      return null;
    },
    /** Re-arm after switching to a fallback pipeline. */
    reset() { frame = 0; checks = 0; blackStreak = 0; finished = false; },
  };
}
