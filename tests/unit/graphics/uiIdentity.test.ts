/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ADR-019: the UI consumes semantic identity tokens (--ui-*, --s-*), never raw palette colours (--c-*)
 * or literal hex colours. Blue appears only through --ui-today / --ui-todayHigh (TODAY).
 */
const DIR = 'src/design-system/styles';
const sheets = readdirSync(DIR).filter((f) => f.endsWith('.css')).map((f) => ({ f, css: readFileSync(join(DIR, f), 'utf8') }));

describe('UI identity tokens', () => {
  it('stylesheets never reference raw palette variables', () => {
    expect(sheets.flatMap(({ f, css }) => (css.match(/var\(--c-[a-zA-Z]+/g) ?? []).map((m) => `${f}: ${m}`))).toEqual([]);
  });
  it('stylesheets contain no literal hex colours (except the pre-JS boot fallback)', () => {
    const allowed = new Set(['#0d0f12', '#0b4a6b']);
    expect(sheets.flatMap(({ f, css }) => (css.match(/#[0-9a-fA-F]{6}\b/g) ?? []).filter((h) => !allowed.has(h.toLowerCase())).map((h) => `${f}: ${h}`))).toEqual([]);
  });
  it('TODAY blue is used only by TODAY elements', () => {
    const uses = sheets.flatMap(({ css }) => css.split('\n').filter((l) => /--ui-today/.test(l)));
    expect(uses.every((l) => /chr-today|chr-label--today|chr-pulse/.test(l))).toBe(true);
  });
});
