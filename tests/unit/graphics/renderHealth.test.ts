import { describe, expect, it } from 'vitest';
import type { WebGLRenderer } from 'three';
import { createRenderHealth } from '@/graphics/performance/renderHealth';

function fakeRenderer(pixel: [number, number, number]) {
  let reads = 0;
  const gl = {
    drawingBufferWidth: 100, drawingBufferHeight: 200, RGBA: 1, UNSIGNED_BYTE: 2,
    readPixels: (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, out: Uint8Array) => { reads++; out.set([...pixel, 255]); },
  };
  const renderer = { getContext: () => gl, setRenderTarget: () => undefined } as unknown as WebGLRenderer;
  return { renderer, reads: () => reads };
}

const run = (h: ReturnType<typeof createRenderHealth>, frames: number) => {
  const verdicts = [];
  for (let i = 0; i < frames; i++) { const v = h.afterRender(); if (v) verdicts.push(v); }
  return verdicts;
};

describe('render health check', () => {
  it('reports a fully black frame after two consecutive checks', () => {
    const f = fakeRenderer([0, 0, 0]);
    expect(run(createRenderHealth(f.renderer), 200)).toEqual(['black']);
  });
  it('reports ok for a normal frame and then stops sampling (no ongoing GPU sync)', () => {
    const f = fakeRenderer([10, 14, 18]);
    const h = createRenderHealth(f.renderer);
    expect(run(h, 200)).toEqual(['ok']);
    const readsAfterVerdict = f.reads();
    run(h, 500);
    expect(f.reads()).toBe(readsAfterVerdict);
  });
  it('does not sample during the first frames (intro exposure ramp)', () => {
    const f = fakeRenderer([0, 0, 0]);
    run(createRenderHealth(f.renderer), 44);
    expect(f.reads()).toBe(0);
  });
});
