import { test, expect, openApp, docState } from './fixtures';

test.describe('CHRONOS on iPhone viewport', () => {
  test('boots in Arabic RTL with the 3D scene, TODAY label and today\'s date', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('canvas.chr-canvas')).toBeVisible();
    await expect(page.locator('.chr-label--today')).toContainText('TODAY', { timeout: 10_000 });
    const todayLocal = await page.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getDate()]; });
    await expect(page.locator('.chr-label--today .chr-label__sub')).toContainText(String(todayLocal[0]));
    await expect(page.locator('.chr-label--today .chr-label__sub')).toContainText(String(todayLocal[1]));
  });

  test('creates, edits and deletes an event through the UI; data survives reload', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'إنشاء' }).first().click();
    await page.getByRole('button', { name: 'حدث جديد' }).click();
    await page.getByLabel('العنوان').fill('حدث اختبار');
    await page.getByLabel('التاريخ', { exact: true }).fill('2027-03-15');
    await page.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByRole('dialog', { name: 'حدث اختبار' })).toBeVisible();

    await page.getByRole('button', { name: 'تعديل' }).click();
    await page.getByLabel('العنوان').fill('حدث معدّل');
    await page.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByRole('dialog', { name: 'حدث معدّل' })).toBeVisible();

    await page.reload();
    await openApp(page);
    expect(Object.values(await docState(page)).length).toBeGreaterThan(0);
    const titles = Object.values((await docState(page)).items).map((i) => i.title);
    expect(titles).toContain('حدث معدّل');

    await page.getByRole('button', { name: 'بحث' }).click();
    await page.getByRole('searchbox').fill('معدل');
    await page.getByRole('button', { name: /حدث معدّل/ }).click();
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'حذف' }).click();
    await expect.poll(async () => Object.values((await docState(page)).items).length).toBe(0);

    await page.getByRole('button', { name: 'تراجع' }).click();
    await expect.poll(async () => Object.values((await docState(page)).items).map((i) => i.title)).toContain('حدث معدّل');
  });

  test('camera travels forward/back, zooms across levels and returns to TODAY', async ({ page }) => {
    await openApp(page);
    const view = () => page.evaluate(() => (window as unknown as { __chronos: { engine: { getView(): { focusDay: number; zoom: number; level: string } } } }).__chronos.engine.getView());
    await page.waitForTimeout(2500);
    const start = await view();
    const stage = page.getByTestId('stage');
    const box = (await stage.boundingBox())!;
    await page.mouse.move(box.width / 2, box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.width / 2, box.height / 2 + 200, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await view()).focusDay).toBeGreaterThan(start.focusDay + 1);
    await page.getByRole('button', { name: 'سنة' }).click();
    await expect.poll(async () => (await view()).level).toBe('year');
    await page.getByRole('button', { name: 'عقد' }).click();
    await expect.poll(async () => (await view()).level).toBe('decade');
    await page.getByRole('button', { name: 'العودة إلى اليوم' }).click();
    await expect.poll(async () => Math.abs((await view()).focusDay - start.focusDay), { timeout: 8000 }).toBeLessThan(1);
  });

  test('scenario: sandbox edits leave the main timeline intact until applied', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'جرّب ببيانات وهمية' }).click();
    await expect.poll(async () => Object.keys((await docState(page)).items).length).toBeGreaterThan(20);
    const mainBefore = Object.values((await docState(page)).items).filter((i) => i.timelineId === 'main').length;

    await page.getByRole('button', { name: 'المسارات' }).click();
    await page.getByRole('button', { name: 'سيناريو جديد' }).click();
    await expect(page.locator('.chr-banner')).toBeVisible();

    await page.getByRole('button', { name: 'إنشاء' }).first().click();
    await page.getByRole('button', { name: 'محطة جديدة' }).click();
    await page.getByLabel('العنوان').fill('محطة افتراضية');
    await page.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByRole('dialog', { name: 'محطة افتراضية' })).toBeVisible();
    expect(Object.values((await docState(page)).items).filter((i) => i.timelineId === 'main').length).toBe(mainBefore);

    await page.getByRole('button', { name: 'إغلاق' }).click();
    await page.getByRole('button', { name: 'مراجعة واعتماد' }).click();
    await expect(page.getByText('محطة افتراضية')).toBeVisible();
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'اعتماد الكل' }).click();
    await expect.poll(async () => Object.values((await docState(page)).items).filter((i) => i.timelineId === 'main').map((i) => i.title)).toContain('محطة افتراضية');

    await page.getByRole('button', { name: 'العودة إلى المسار الرئيسي' }).click();
    await expect(page.locator('.chr-banner')).toBeHidden();
  });

  test('enters a sub-timeline and comes back', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'جرّب ببيانات وهمية' }).click();
    await expect.poll(async () => Object.keys((await docState(page)).items).length).toBeGreaterThan(20);
    await page.getByRole('button', { name: 'المسارات' }).click();
    await page.getByRole('button', { name: /تفاصيل: مشروع بناء المنزل/ }).click();
    await expect(page.locator('.chr-crumb')).toHaveText('تفاصيل: مشروع بناء المنزل');
    await page.getByRole('button', { name: 'العودة إلى المسار الرئيسي' }).click();
    await expect(page.locator('.chr-crumb')).toBeHidden();
  });

  test('renders 2000 events without collapsing (frame time sampled)', async ({ page }) => {
    await openApp(page);
    await page.evaluate(async () => {
      const { service } = (window as unknown as { __chronos: { service: { loadDemo(b: (i: { now: number; newId(): string }) => unknown): Promise<unknown> } } }).__chronos;
      await service.loadDemo(({ now, newId }) => ({
        label: { action: 'seed.demo' },
        changes: Array.from({ length: 2000 }, (_, i) => {
          const d = new Date(Date.UTC(2000, 0, 1) + i * 5 * 86_400_000);
          return { type: 'item', before: null, after: {
            id: newId(), timelineId: 'main', kind: i % 25 === 0 ? 'milestone' : 'event', title: `Perf ${i}`,
            date: d.toISOString().slice(0, 10), precision: 'day', endDate: null, actualDate: null, actualEndDate: null,
            status: 'expected', importance: (i % 5) + 1, categoryId: null, color: null, notes: '', dependsOn: [], originId: null, createdAt: now, updatedAt: now,
          } };
        }),
      }));
    });
    await page.waitForTimeout(6000);
    const perf = await page.evaluate(() => (window as unknown as { __chronos: { view: { getState(): { perf: { fps: number; frameMs: number; drawCalls: number } | null } } } }).__chronos.view.getState().perf);
    test.info().annotations.push({ type: 'perf', description: JSON.stringify(perf) });
    console.warn('PERF 2000 items (software-rendered Chromium):', JSON.stringify(perf));
    expect(perf).not.toBeNull();
    expect(perf!.drawCalls).toBeLessThan(60);
    await expect(page.locator('.chr-label.is-visible')).not.toHaveCount(0);
  });
});
