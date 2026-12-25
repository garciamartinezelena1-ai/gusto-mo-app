import { test, expect } from '@playwright/test';

// Search, listing, shop, profile and map screens of the app (/app) against the fake database.
const L1 = '11111111-1111-1111-1111-111111111111';
const SH1 = '33333333-3333-3333-3333-333333333333';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }]);
});

test('app search: category cards first, then results, tabs and the filter sheet', async ({ page }) => {
  await page.goto('/app/search');
  await expect(page.getByText('Pick a category or type in the search.')).toBeVisible();
  await expect(page.getByRole('tab', { name: /Products/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Shops/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Categories/ })).toBeVisible();
  await page.getByPlaceholder('Products, shops, categories…').fill('scooter');
  await expect(page).toHaveURL(/q=scooter/);
  await expect(page.getByText('Scooter 125cc')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
  await page.getByRole('button', { name: 'Filters' }).click();
  await expect(page.getByRole('dialog')).toContainText('Sort by');
  await page.getByRole('button', { name: 'El Nido', exact: true }).click();
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page).toHaveURL(/town=El\+Nido/);
  await page.getByRole('tab', { name: /Shops/ }).click();
  await expect(page).toHaveURL(/st=shops/);
  await expect(page.getByText('Do you have a business?')).toBeVisible();
});

test('app listing: price, chips, safety tip, delivery coming soon and chat', async ({ page }) => {
  await page.goto(`/app/listing/${L1}`);
  await expect(page.getByText('₱48,000')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Scooter 125cc' })).toBeVisible();
  await expect(page.getByText('Never send money in advance.')).toBeVisible();
  await expect(page.getByText('Coming soon')).toBeVisible();
  await expect(page.getByText('Report this listing')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Contact seller' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Seller Ben/ })).toBeVisible();
});

test('app shop and profile: header, catalog, follow and tabs', async ({ page, context }) => {
  await context.addCookies([{ name: 'sb-127-auth-token', value: cookie(BUYER), url: 'http://localhost:3100' }]);
  await page.goto(`/app/shop/${SH1}`);
  await expect(page.getByTestId('shop-head')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Surf Shack' })).toBeVisible();
  await expect(page.getByText('BUSINESS').first()).toBeVisible();
  await expect(page.getByText('Catalog')).toBeVisible();
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();
  await page.goto(`/app/u/${SELLER}`);
  await expect(page.getByTestId('rating')).toBeVisible();
  await page.getByRole('tab', { name: /Reviews/ }).click();
  await expect(page.getByRole('tabpanel')).toBeVisible();
});

test('app map: header, category chips, radius chips and the near-you list', async ({ page }) => {
  await page.goto('/app/map');
  await expect(page.getByRole('heading', { name: 'Palawan map' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Gadgets/ })).toBeVisible();
  await expect(page.getByRole('region', { name: /Map of El Nido/ })).toBeVisible();
  await expect(page.getByText('Near you')).toBeVisible();
  await page.getByRole('button', { name: '10 km' }).click();
  await expect(page.getByText(/in this area/)).toBeVisible();
});
