import { test, expect } from '@playwright/test';

// Capacitor decides the platform from window.androidBridge; fake the Android shell before the page loads.
const fakeNative = () => { (window as unknown as { androidBridge: unknown }).androidBridge = { postMessage: () => undefined }; };

test('older installed apps that open the website are sent to the app design; a normal browser is not', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/search?q=a');
  await expect(page).toHaveURL(/\/search\?q=a$/); // normal browser: untouched
  await page.addInitScript(fakeNative);
  await page.goto('/search?q=a');
  await expect(page).toHaveURL(/\/app\/search\?q=a$/);
  await page.goto('/terms');
  await expect(page).toHaveURL(/\/terms$/); // legal pages stay on the web
});
