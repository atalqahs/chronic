import { chromium, devices } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect } from './fixtures';

test('data survives closing and reopening the browser (persistent profile)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'chronos-profile-'));
  const { defaultBrowserType: _ignored, ...iphone } = devices['iPhone 15 Pro'];
  void _ignored;
  try {
    let ctx = await chromium.launchPersistentContext(dir, { ...iphone, baseURL: 'http://localhost:4173/chronic/' });
    let page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto('?debug');
    await page.waitForFunction(() => 'service' in ((window as unknown as { __chronos?: object }).__chronos ?? {}));
    await page.evaluate(async () => {
      const c = (window as unknown as { __chronos: { service: { items: { create(t: string, d: object): Promise<unknown> } } } }).__chronos;
      await c.service.items.create('main', { kind: 'event', title: 'Persisted', date: '2030-01-01', precision: 'day', endDate: null, actualDate: null, actualEndDate: null, status: 'expected', importance: 3, categoryId: null, color: null, notes: '', dependsOn: [] });
    });
    await ctx.close();

    ctx = await chromium.launchPersistentContext(dir, { ...iphone, baseURL: 'http://localhost:4173/chronic/' });
    page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto('?debug');
    await page.waitForFunction(() => 'service' in ((window as unknown as { __chronos?: object }).__chronos ?? {}));
    const titles = await page.evaluate(() => Object.values((window as unknown as { __chronos: { service: { store: { getState(): { document: { items: Record<string, { title: string }> } } } } } }).__chronos.service.store.getState().document.items).map((i) => i.title));
    expect(titles).toContain('Persisted');
    await ctx.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
