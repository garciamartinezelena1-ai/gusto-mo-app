import { expect, test } from '@playwright/test';

// App sign-in (email link), intro and map render inside the app frame, and the signed-out app asks for sign-in under /app.
test('app: intro, sign-in by email link, map, signed-out screens point to /app/signin', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await context.addCookies([{ name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }]);
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto('/app/welcome');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('button', { name: /Start|Get started|Sign in/i }).first()).toBeVisible();
  await page.goto('/app/signin');
  await expect(page.locator('.ga')).toBeVisible();
  await page.getByRole('tab', { name: 'Email link' }).click();
  await page.getByLabel('Email', { exact: true }).fill('ana@example.com');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByTestId('email-link-note')).toContainText('ana@example.com');
  await page.goto('/app/map');
  await expect(page.getByRole('region', { name: /map/i })).toBeVisible();
  await expect(page.getByText('Scooter 125cc')).toBeVisible();
  await page.goto('/app/inbox');
  await expect(page.getByRole('link', { name: /sign in/i }).first()).toHaveAttribute('href', /^\/app\/signin/);
  expect(errors).toEqual([]);
});
