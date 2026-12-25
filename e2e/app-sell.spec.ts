import { expect, test } from '@playwright/test';

// App: publish/edit, posted, welcome, sign-in, profile setup, delivery waitlist and shop screens.
const BASE = process.env.E2E_BASE ?? 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const L1 = 'f1000000-0000-0000-0000-000000000001';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};

test('app: welcome, sign-in, edit form, posted, delivery, shop', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]);
  const p = await ctx.newPage(); const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/app/welcome');
  await expect(p.getByRole('heading', { name: /Buy and sell/ })).toBeVisible();
  await p.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(p.getByRole('heading', { name: /Post in under a minute/ })).toBeVisible();
  await p.goto('/app/signin');
  await expect(p.getByRole('heading', { name: 'Sign in to Gusto Mo' })).toBeVisible();
  await p.goto('/app/delivery');
  await expect(p.getByRole('heading', { name: /Delivery/ })).toBeVisible();
  await expect(p.getByTestId('waitlist-join')).toContainText('Sign in');

  await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(SELLER), url: BASE }]);
  await p.request.post(`${API}/__reset`);
  await p.goto(`/app/listing/${L1}/edit`);
  await expect(p.locator('#t')).toHaveValue('Surfboard 6ft');
  await expect(p.getByRole('button', { name: /Sports/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(p.getByTestId('tg-pickup')).toHaveAttribute('aria-checked', 'true');
  await p.getByTestId('tg-delivery').click();
  await expect(p.getByTestId('tg-delivery')).toHaveAttribute('aria-checked', 'true');
  await expect(p.getByTestId('sell-preview')).toBeVisible();
  await p.goto(`/app/sell/posted?id=${L1}`);
  await expect(p.getByRole('heading', { name: 'Posted!' })).toBeVisible();
  await expect(p.getByRole('link', { name: 'View listing' })).toHaveAttribute('href', `/app/listing/${L1}`);
  await p.goto('/app/delivery');
  await expect(p.getByTestId('waitlist-join')).toContainText('Notify me');
  await p.goto('/app/shop/edit');
  await expect(p.locator('#sn')).toBeVisible();
  await p.goto('/app/setup'); // the seller already finished the profile: back to the app home
  await expect(p).toHaveURL(/\/app$/);
  await ctx.clearCookies(); await ctx.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }, { name: 'sb-127-auth-token', value: cookie('b0000000-0000-0000-0000-00000000000b'), url: BASE }]);
  await p.goto('/app/setup'); // the buyer has not: the form
  await expect(p.locator('#name')).toBeVisible();
  expect(errors).toEqual([]);
});
