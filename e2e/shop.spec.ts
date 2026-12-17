import { expect, test, type BrowserContext } from '@playwright/test';

const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const SHOP = '33333333-3333-3333-3333-333333333333';
const cookie = (sub: string) => 'base64-' + Buffer.from(JSON.stringify({ access_token: `x.${Buffer.from(JSON.stringify({ sub, exp: 4102444800, role: 'authenticated' })).toString('base64url')}.y`, refresh_token: 'r', expires_at: 4102444800, expires_in: 99999, token_type: 'bearer', user: { id: sub, aud: 'authenticated', role: 'authenticated', email: 'x@y.co' } })).toString('base64url');
async function login(ctx: BrowserContext, sub?: string) {
  const c = [{ name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }];
  if (sub) c.push({ name: 'sb-127-auth-token', value: cookie(sub), url: BASE });
  await ctx.addCookies(c);
}

test('shop page: visitors see it and can follow; the owner can edit; junk ids are 404', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 900 } });
  await login(ctx, BUYER);
  const p = await ctx.newPage(); await p.request.post(`${API}/__reset`);
  await p.goto(`/shop/${SHOP}`);
  await expect(p.locator('.shop-head h1')).toHaveText('Surf Shack');
  await expect(p.getByText('Boards and repairs')).toBeVisible();
  await expect(p.getByText('Near the market', { exact: false }).first()).toBeVisible();
  await p.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/shop-desk.png' });
  const btn = p.getByRole('button', { name: 'Follow', exact: true });
  await btn.click();
  await expect(p.getByRole('button', { name: 'Following' })).toBeVisible();
  await p.reload();
  await expect(p.getByRole('button', { name: 'Following' })).toBeVisible();
  await p.getByRole('button', { name: 'Following' }).click();
  await expect(p.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  expect((await p.goto('/shop/not-a-uuid'))?.status()).toBe(404);
  await ctx.close();

  const o = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await login(o, SELLER);
  const q = await o.newPage();
  await q.goto(`/shop/${SHOP}`);
  await expect(q.getByRole('button', { name: 'Follow', exact: true })).toHaveCount(0);
  await q.getByRole('link', { name: 'Edit shop' }).click();
  await q.locator('#sd').fill('Boards, repairs and rentals');
  await q.getByRole('button', { name: 'Save' }).click();
  await expect(q.getByText('Boards, repairs and rentals')).toBeVisible();
  await o.close();
});
