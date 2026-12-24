import { test, expect } from '@playwright/test';

// The app design lives under /app (separate from the website). These check the screens render with real (fake-db) data and link to each other.
test('app: home, search, listing, shop and profile', async ({ page }) => {
  await page.goto('/app');
  await expect(page.locator('.ga')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Gusto Mo' })).toBeVisible();
  await page.goto('/app/search?q=scooter');
  await expect(page.getByText('Scooter 125cc')).toBeVisible();
  await page.getByText('Scooter 125cc').click();
  await expect(page).toHaveURL(/\/app\/listing\//);
  await expect(page.getByText('₱48,000')).toBeVisible();
  await page.getByRole('link', { name: /Surf Shack/ }).click();
  await expect(page).toHaveURL(/\/app\/shop\//);
  await expect(page.getByTestId('shop-head')).toBeVisible();
  await page.getByRole('link').filter({ hasText: /seller|vendedor|nagbebenta/i }).first().click();
  await expect(page).toHaveURL(/\/app\/u\//);
  await expect(page.getByTestId('rating')).toBeVisible();
});

test('app: the website is untouched by the app styles', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.ga')).toHaveCount(0);
});
