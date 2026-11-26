/** Rolling frame-time statistics; reports every `windowMs`. Allocation-free per frame. */
export function createFrameMonitor(windowMs = 2000) {
  let acc = 0;
  let frames = 0;
  let elapsed = 0;
  return {
    /** Returns an average frame time (ms) once per window, otherwise null. */
    sample(dtMs: number): { fps: number; frameMs: number } | null {
      acc += dtMs;
      frames++;
      elapsed += dtMs;
      if (elapsed < windowMs) return null;
      const frameMs = acc / frames;
      acc = 0; frames = 0; elapsed = 0;
      return { fps: 1000 / frameMs, frameMs };
    },
    reset() { acc = 0; frames = 0; elapsed = 0; },
  };
}
