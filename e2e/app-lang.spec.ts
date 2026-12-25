import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('app home: the language sheet opens over the whole screen (not trapped in the header) and switches language', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_locale', value: 'es', url: 'http://localhost:3100' }, { name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/app');
  await page.getByRole('button', { name: /idioma/i }).first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  const box = await dlg.boundingBox();
  expect(box!.y + box!.height).toBeGreaterThan(800); // at the bottom of the screen, not at the top
  expect(box!.y).toBeGreaterThan(300);
  await dlg.getByRole('button', { name: /English/ }).click();
  await expect(page.getByPlaceholder(/What are you looking for|Search/i).first()).toBeVisible();
});
