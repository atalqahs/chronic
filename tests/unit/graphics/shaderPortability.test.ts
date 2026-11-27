/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Shader portability rules (root cause of the iPhone black screen, see docs/RCA-safari-black-screen.md).
 * GLSL ES / Metal leave these UNDEFINED, and Apple GPUs return NaN, which bloom then spreads over the
 * whole frame. Chromium/SwiftShader in CI happens to tolerate them, so we enforce the rules statically.
 */
const ROOT = 'src/graphics';
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
const sources = files(ROOT).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

describe('shader portability (Safari / Apple GPU)', () => {
  it('never calls raw pow() — use spow()/sq() from the SAFE_MATH chunk', () => {
    const offenders = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/(?<![a-zA-Z_])pow\(/g)].map((m) => `${path}:${text.slice(0, m.index).split('\n').length}`))
      .filter((loc) => !loc.startsWith(join(ROOT, 'shaders', 'common.ts')));
    expect(offenders).toEqual([]);
  });

  it('never uses smoothstep with edge0 >= edge1 (undefined in GLSL ES and Metal)', () => {
    const offenders = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/smoothstep\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,/g)]
        .filter((m) => Number(m[1]) >= Number(m[2]))
        .map((m) => `${path}: ${m[0]}`));
    expect(offenders).toEqual([]);
  });
});
