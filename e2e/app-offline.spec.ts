import { test, expect } from '@playwright/test';

test('app: offline notice appears and disappears with the connection', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }, { name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/app/search');
  await expect(page.locator('.offline-bar')).toHaveCount(0);
  await context.setOffline(true);
  await expect(page.locator('.offline-bar')).toContainText('No connection');
  await context.setOffline(false);
  await expect(page.locator('.offline-bar')).toHaveCount(0);
});
