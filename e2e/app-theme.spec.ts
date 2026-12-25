import { test, expect } from '@playwright/test';

test('app: appearance setting switches the theme and is remembered', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }, { name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/app/me/settings');
  await expect(page.locator('.ga')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /Appearance/ }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect(page.locator('.ga')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/app/search');
  await expect(page.locator('.ga')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/');
  await expect(page.locator('.ga')).toHaveCount(0); // the website never gets the app theme
});
