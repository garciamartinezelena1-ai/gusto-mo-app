import { expect, test } from '@playwright/test';

// App screens of zone B: inbox, notifications, profile hub, levels and badges, help, settings, sold, reviews, following.
const BASE = process.env.E2E_BASE ?? 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const CHAT = '/app/chat/22222222-2222-2222-2222-222222222222';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};

test('app zone B: profile hub, levels, badges, help, settings and the other detail screens', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(SELLER), url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
  const p = await ctx.newPage(); const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.request.post(`${API}/__reset`);

  await p.goto('/app/me');
  await expect(p.getByText('Seller Ben').first()).toBeVisible();
  await expect(p.getByText('Level 1 · NEW')).toBeVisible();
  await expect(p.getByRole('link', { name: /^Badges/ })).toHaveCount(1);

  await p.goto('/app/me/badges');
  await expect(p.getByTestId('level-row')).toHaveCount(7);
  await expect(p.getByTestId('badge-row')).toHaveCount(5);

  await p.goto('/app/me/help');
  await expect(p.getByTestId('faq').first()).toBeVisible();
  await p.locator('#hq2').fill('offers');
  await expect(p.getByTestId('faq')).toHaveCount(1);
  await p.locator('#hq2').fill('zzzzzz');
  await expect(p.getByTestId('faq')).toHaveCount(0);

  await p.goto('/app/me/settings');
  await expect(p.getByRole('link', { name: 'Help Center' })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Island Break' })).toBeVisible();

  for (const path of ['/app/me/sold', '/app/me/reviews', '/app/me/following', '/app/me/favorites', '/app/notifications']) {
    await p.goto(path);
    await expect(p.locator('.ga .top')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('app zone B: the inbox shows the offer state and the chat has offer cards and actions', async ({ browser }) => {
  const mk = async (sub: string) => {
    const c = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
    await c.addCookies([{ name: 'sb-127-auth-token', value: cookie(sub), url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
    return c.newPage();
  };
  const buyer = await mk(BUYER); const seller = await mk(SELLER);
  await buyer.request.post(`${API}/__reset`);
  await buyer.goto(CHAT);
  await buyer.getByRole('button', { name: 'Make an offer' }).click();
  await buyer.locator('#amt').fill('43,200');
  await buyer.getByRole('button', { name: 'Send offer' }).click();
  await expect(buyer.getByTestId('offer-card')).toBeVisible();
  await buyer.goto('/app/inbox');
  await expect(buyer.getByText('Offer ₱43,200 · Pending')).toBeVisible();
  await expect(buyer.locator('.list-item .stt', { hasText: 'Offer' })).toBeVisible();
  await seller.goto(CHAT);
  const card = seller.getByTestId('offer-card');
  await expect(card.getByRole('button', { name: /Accept/ })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Decline' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Counter' })).toBeVisible();
  await seller.getByRole('button', { name: 'Meetup' }).first().click();
  await expect(seller.getByRole('dialog')).toBeVisible();
  await seller.goto('/app/notifications');
  await expect(seller.getByText('Delivery — Coming soon')).toBeVisible();
});
