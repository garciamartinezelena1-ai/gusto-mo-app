import { expect, test } from '@playwright/test';

// App screens for the signed-in person: profile hub, my listings, edit a listing, favourites, notifications, edit profile.
const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};

test('app: me hub, my listings, edit listing, favourites, notifications, edit profile', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(SELLER), url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
  const p = await ctx.newPage(); const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.request.post(`${API}/__reset`);
  await p.goto('/app/me');
  await expect(p.getByText('Seller Ben').first()).toBeVisible();
  await p.getByRole('link', { name: 'My listings' }).click();
  await expect(p).toHaveURL(/\/app\/me\/listings/);
  await expect(p.getByTestId('usage')).toHaveText('2 of 3 active listings');
  await p.goto('/app/listing/f1000000-0000-0000-0000-000000000001/edit');
  await expect(p.locator('#t')).toHaveValue('Surfboard 6ft');
  await p.goto('/app/me/favorites'); await expect(p.getByRole('heading', { name: 'Favourites' }).or(p.getByText('Favourites')).first()).toBeVisible();
  await p.goto('/app/notifications'); await expect(p.locator('.ga')).toBeVisible();
  await p.goto('/app/me/edit'); await expect(p.locator('#n')).toBeVisible();
  await p.goto('/app/sell'); await expect(p.locator('.ga')).toBeVisible();
  expect(errors).toEqual([]);
});
