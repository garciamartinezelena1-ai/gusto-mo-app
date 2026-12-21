import { expect, test, type BrowserContext } from '@playwright/test';

// "My listings": tabs, plan limit, pause/resume, reserve, sold, remove and edit, against the in-memory Supabase stand-in.
const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => 'base64-' + b64({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
async function login(ctx: BrowserContext, sub: string) {
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(sub), url: BASE }, { name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
}

test('manage my listings: limit, pause, resume, reserve, sold, remove and edit', async ({ browser }) => {
  const errors: string[] = [];
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await login(ctx, SELLER);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.request.post(`${API}/__reset`);
  const dialog = p.getByRole('dialog');
  const rows = p.getByTestId('my-listing');

  await p.goto('/me');
  await p.locator('.dnav').getByRole('link', { name: 'My listings' }).click();
  await expect(p.getByTestId('usage')).toHaveText('2 of 3 active listings');
  await expect(rows).toHaveCount(2);
  await expect(p.getByRole('button', { name: 'Paused · 2' })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Sold · 1' })).toBeVisible();

  // sold listings are closed: no actions menu
  await p.getByRole('button', { name: 'Sold · 1' }).click();
  await expect(rows).toHaveCount(1);
  await expect(p.getByRole('button', { name: /More actions/ })).toHaveCount(0);

  // resume one paused listing: fits the plan (3 of 3), then the next one is refused
  await p.getByRole('button', { name: 'Paused · 2' }).click();
  await p.getByRole('button', { name: 'More actions for Standing fan' }).click();
  await dialog.getByRole('button', { name: 'Make active' }).click();
  await expect(p.getByTestId('usage')).toHaveText('3 of 3 active listings');
  await expect(p.getByText('You reached your limit')).toBeVisible();
  await p.getByRole('button', { name: 'Paused · 1' }).click();
  await p.getByRole('button', { name: 'More actions for Desk lamp' }).click();
  await dialog.getByRole('button', { name: 'Make active' }).click();
  await expect(p.getByRole('alert').first()).toContainText('reached your active listing limit');
  await p.keyboard.press('Escape');

  // pause frees a place; reserve changes the label
  await p.getByRole('button', { name: /^Active/ }).click();
  await p.getByRole('button', { name: 'More actions for Surfboard 6ft' }).click();
  await dialog.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(p.getByTestId('usage')).toHaveText('2 of 3 active listings');
  await p.getByRole('button', { name: 'More actions for Standing fan' }).click();
  await dialog.getByRole('button', { name: 'Mark as reserved' }).click();
  await expect(rows.filter({ hasText: 'Standing fan' }).getByTestId('status')).toHaveText('Reserved');

  // sold: choose "outside Gusto Mo" -> moves to Sold tab
  await p.getByRole('button', { name: 'More actions for Rice cooker' }).click();
  await dialog.getByRole('button', { name: 'Mark as sold' }).click();
  await expect(dialog).toContainText('Who bought it?');
  await expect(dialog.getByRole('button', { name: 'Buyer Ana' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Sold outside Gusto Mo' }).click();
  await expect(p.getByRole('button', { name: 'Sold · 2' })).toBeVisible();

  // remove asks for confirmation and disappears
  await p.getByRole('button', { name: 'Paused · 2' }).click();
  await p.getByRole('button', { name: 'More actions for Desk lamp' }).click();
  await dialog.getByRole('button', { name: 'Remove listing' }).click();
  await expect(dialog).toContainText('Remove this listing?');
  await dialog.getByRole('button', { name: 'Yes, remove it' }).click();
  await expect(p.getByRole('button', { name: 'Paused · 1' })).toBeVisible();

  // edit: lowering the price shows the old one crossed out
  await p.goto('/listing/f1000000-0000-0000-0000-000000000001/edit');
  await expect(p.getByLabel('Title')).toHaveValue('Surfboard 6ft');
  await p.getByLabel('Price (₱)').fill('2800');
  await p.getByRole('button', { name: 'Save changes' }).click();
  await expect(p).toHaveURL(/f1000000-0000-0000-0000-000000000001$/);
  await expect(p.locator('s')).toContainText('₱3,500');
  await expect(p.getByRole('link', { name: 'Edit listing' })).toBeVisible();
  const st = await (await p.request.get(`${API}/__state`)).json();
  const m1 = st.mine.find((l: { id: string }) => l.id.startsWith('f1'));
  expect(m1.price_centavos).toBe(280000);
  expect(m1.previous_price_centavos).toBe(350000);

  // sold listings cannot be opened for editing
  const closed = await p.goto('/listing/f4000000-0000-0000-0000-000000000004/edit');
  expect(closed?.status()).toBe(404);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('public profile shows level, listings and honest empty reviews; favourites page opens', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await login(ctx, SELLER);
  const p = await ctx.newPage();
  await p.request.post(`${API}/__reset`);
  await p.goto(`/u/${SELLER}`);
  await expect(p.getByRole('heading', { name: 'Seller Ben' })).toBeVisible();
  await expect(p.getByTestId('rating')).toContainText('No reviews yet');
  await expect(p.getByRole('link', { name: /Surfboard 6ft/ })).toBeVisible();
  await expect(p.getByRole('link', { name: /Old phone/ })).toBeVisible(); // fake returns all of the seller's rows; real RLS query filters on status
  await p.goto('/me/favorites');
  await expect(p.getByText('Tap the heart on a listing')).toBeVisible();
  await p.goto('/me');
  await expect(p.getByRole('link', { name: 'My public profile' })).toBeVisible();
  await ctx.close();
});

test('manual payment: plan shows accounts, reference and amount, then "I paid"', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await login(ctx, SELLER);
  const p = await ctx.newPage();
  await p.route('**/rest/v1/payment_methods*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 'm1', label: 'GCash', account_name: 'Test Owner', account_number: '0900 000 0000', note: null }]) }));
  let sent = false;
  await p.route('**/rest/v1/rpc/request_manual_payment', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ id: 'p1', ref: 'GM-ABC123', amount_centavos: 14900, plan: 'plus', submitted: false }]) }));
  await p.route('**/rest/v1/rpc/mark_payment_sent', (r) => { sent = true; return r.fulfill({ status: 204, body: '' }); });
  await p.goto('/plans');
  await p.getByTestId('plan-plus').getByRole('button', { name: 'Choose' }).click();
  await expect(p.getByText('GM-ABC123').first()).toBeVisible();
  await expect(p.getByText('₱149').first()).toBeVisible();
  await expect(p.getByText('GCash')).toBeVisible();
  await p.getByRole('button', { name: 'I have paid' }).click();
  await expect(p.getByText(/Received!/)).toBeVisible();
  expect(sent).toBe(true);
  await ctx.close();
});

test('plans page lists the plans; payments closed message; legal pages have real text', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await login(ctx, SELLER);
  const p = await ctx.newPage();
  await p.goto('/plans');
  await expect(p.getByTestId('plan-free')).toContainText('Up to 7 active listings');
  await expect(p.getByTestId('plan-plus')).toContainText('₱149 / month');
  await expect(p.getByTestId('plan-free')).toContainText('Your plan');
  await p.route('**/rest/v1/payment_methods*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await p.getByTestId('plan-plus').getByRole('button', { name: 'Choose' }).click();
  await expect(p.getByText('Payments are not open yet')).toBeVisible();
  await p.goto('/privacy');
  await expect(p.getByText('Who we are')).toBeVisible();
  await expect(p.getByText(/DRAFT/)).toHaveCount(0);
  await p.goto('/terms');
  await expect(p.getByText('Who we are and how it works')).toBeVisible();
  await ctx.close();
});

test('desktop sell page shows a live preview of the card; phone does not', async ({ browser }) => {
  const d = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 900 } });
  await login(d, SELLER);
  const p = await d.newPage(); await p.request.post(`${API}/__reset`);
  await p.goto('/listing/f1000000-0000-0000-0000-000000000001/edit');
  const prev = p.getByTestId('sell-preview');
  await expect(prev).toBeVisible();
  await expect(prev).toContainText('Surfboard 6ft');
  await p.locator('#t').fill('Brand new title');
  await p.locator('#p').fill('1234');
  await expect(prev).toContainText('Brand new title');
  await expect(prev).toContainText('1,234');
  await p.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/sell-desk.png' });
  await p.goto('/plans'); await p.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/plans-desk.png' });
  await d.close();
  const m = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 800 } });
  await login(m, SELLER);
  const q = await m.newPage();
  await q.goto('/listing/f1000000-0000-0000-0000-000000000001/edit');
  await expect(q.getByTestId('sell-preview')).toBeHidden();
  await m.close();
});
