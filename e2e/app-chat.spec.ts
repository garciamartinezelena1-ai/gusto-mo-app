import { expect, test, type BrowserContext } from '@playwright/test';

// The app's chat (/app/chat) runs the same logic as the web chat: message, offer, accept, inbox.
const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const CHAT = '/app/chat/22222222-2222-2222-2222-222222222222';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};
const login = (c: BrowserContext, sub: string) => c.addCookies([
  { name: 'sb-127-auth-token', value: cookie(sub), url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);

test('app chat: message, offer, accept and the inbox', async ({ browser }) => {
  const bCtx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
  const sCtx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
  await login(bCtx, BUYER); await login(sCtx, SELLER);
  const buyer = await bCtx.newPage(); const seller = await sCtx.newPage();
  await buyer.request.post(`${API}/__reset`);
  await buyer.goto(CHAT);
  await expect(buyer.locator('.strip').getByText('Scooter 125cc')).toBeVisible();
  await buyer.getByRole('button', { name: 'Last price po?', exact: true }).click();
  await expect(buyer.locator('.msg.me', { hasText: 'Last price po?' })).toBeVisible();
  await buyer.getByRole('button', { name: 'Make an offer' }).click();
  await buyer.locator('#amt').fill('40,000');
  await buyer.getByRole('button', { name: 'Send offer' }).click();
  await expect(buyer.getByTestId('offer-card')).toBeVisible();
  await seller.goto(CHAT);
  await seller.getByTestId('offer-card').getByRole('button', { name: 'Accept' }).click();
  await expect(seller.getByTestId('offer-card').getByText('Accepted').first()).toBeVisible();
  await buyer.goto('/app/inbox');
  await expect(buyer.getByRole('link', { name: /Scooter 125cc/ })).toBeVisible();
});
