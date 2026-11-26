import { test as base, expect, type Page } from '@playwright/test';

/** Every test fails on uncaught errors, console errors, or any request leaving the local origin. */
export const test = base.extend<{ guard: undefined }>({
  guard: [async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console.error: ${m.text()}`); });
    page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173/') && !r.url().startsWith('data:')) problems.push(`external request: ${r.url()}`); });
    await use(undefined);
    expect(problems, problems.join('\n')).toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function openApp(page: Page, query = '?debug') {
  await page.goto(query);
  await expect(page.locator('.chr-dock')).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __chronos?: unknown }).__chronos !== undefined);
}

export const docState = (page: Page) =>
  page.evaluate(() => (window as unknown as { __chronos: { service: { store: { getState(): { document: { items: Record<string, { title: string; timelineId: string; date: string }> } } } } } }).__chronos.service.store.getState().document);
