import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// Report, block, unblock and the admin moderation queue, against the in-memory Supabase stand-in.
const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const ADMIN = 'ad000000-0000-0000-0000-0000000000ad';
const LISTING = '/listing/11111111-1111-1111-1111-111111111111';
const CHAT = '/chat/22222222-2222-2222-2222-222222222222';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => 'base64-' + b64({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
async function login(ctx: BrowserContext, sub: string) {
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(sub), url: BASE }, { name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
}
const state = async (p: Page) => (await p.request.get(`${API}/__state`)).json();
const dialog = (p: Page) => p.getByRole('dialog');

test.describe.configure({ mode: 'serial' });

test('report a listing, block and unblock a user, and moderate from the admin queue', async ({ browser }) => {
  const errors: string[] = [];
  const mk = async (sub: string) => { const c = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } }); await login(c, sub); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(e.message)); return { c, p }; };
  const buyer = await mk(BUYER); const seller = await mk(SELLER); const admin = await mk(ADMIN);
  await buyer.p.request.post(`${API}/__reset`);

  // --- sellers cannot report their own listing; buyers can
  await seller.p.goto(LISTING);
  await expect(seller.p.getByRole('heading', { name: 'Scooter 125cc' })).toBeVisible();
  await expect(seller.p.getByRole('button', { name: 'Report or block' })).toHaveCount(0);
  await buyer.p.goto(LISTING);
  await buyer.p.getByRole('button', { name: 'Report or block' }).click();
  await dialog(buyer.p).getByRole('button', { name: 'Report this listing' }).click();
  await expect(dialog(buyer.p)).toContainText('Why are you reporting this?');
  await expect(dialog(buyer.p).getByRole('button', { name: 'Send report' })).toBeDisabled();
  for (const r of ['Scam or fraud', 'Fake or counterfeit', 'Inappropriate content', 'Prohibited item', 'Spam', 'Other']) await expect(dialog(buyer.p).getByRole('radio', { name: r })).toBeVisible();

  // --- "Other" needs text for the moderation team
  await dialog(buyer.p).getByRole('radio', { name: 'Other' }).click();
  await expect(dialog(buyer.p).getByLabel('Tell our team what happened')).toBeVisible();
  await dialog(buyer.p).getByRole('button', { name: 'Send report' }).click();
  await expect(dialog(buyer.p).getByRole('alert')).toContainText('describe the problem');
  await dialog(buyer.p).getByLabel('Tell our team what happened').fill('Asked me to pay by GCash first and vanished');
  await dialog(buyer.p).getByRole('button', { name: 'Send report' }).click();
  await expect(dialog(buyer.p)).toContainText('Our moderation team will review your report');
  await dialog(buyer.p).getByRole('button', { name: 'Close', exact: true }).last().click();
  let st = await state(buyer.p);
  expect(st.reports).toHaveLength(1);
  expect(st.reports[0]).toMatchObject({ reporter_id: BUYER, target_type: 'listing', reason: 'other', details: 'Asked me to pay by GCash first and vanished', status: 'open' });

  // --- reporting the same thing twice is refused politely
  await buyer.p.getByRole('button', { name: 'Report or block' }).click();
  await dialog(buyer.p).getByRole('button', { name: 'Report this listing' }).click();
  await dialog(buyer.p).getByRole('radio', { name: 'Spam' }).click();
  await dialog(buyer.p).getByRole('button', { name: 'Send report' }).click();
  await expect(dialog(buyer.p).getByRole('alert')).toContainText('already reported');
  expect((await state(buyer.p)).reports).toHaveLength(1);
  await buyer.p.keyboard.press('Escape');

  // --- block from the chat, see it in Blocked users, unblock
  await buyer.p.goto(CHAT);
  await buyer.p.getByRole('button', { name: 'Report or block' }).click();
  await dialog(buyer.p).getByRole('button', { name: 'Block this user' }).click();
  await expect(dialog(buyer.p)).toContainText('Block Seller Ben?');
  await dialog(buyer.p).getByRole('button', { name: 'Block', exact: true }).click();
  await expect(buyer.p).toHaveURL(/\/inbox$/);
  st = await state(buyer.p);
  expect(st.blocks).toHaveLength(1);
  expect(st.blocks[0]).toMatchObject({ blocker_id: BUYER, blocked_id: SELLER });
  await buyer.p.goto('/me/blocked');
  await expect(buyer.p.getByTestId('blocked-row')).toContainText('Seller Ben');
  await buyer.p.getByRole('button', { name: 'Unblock' }).click();
  await expect(buyer.p.getByText('You have not blocked anyone.')).toBeVisible();
  expect((await state(buyer.p)).blocks).toHaveLength(0);

  // --- non-admins get a 404 on the moderation page
  const res = await buyer.p.goto('/admin');
  expect(res?.status()).toBe(404);

  // --- admin: queue shows the report with its text; removing the listing closes it
  await admin.p.goto('/admin');
  await expect(admin.p.getByTestId('queue-count')).toContainText('1 open report');
  const row = admin.p.getByTestId('report-row');
  await expect(row).toContainText('Scooter 125cc');
  await expect(row).toContainText('Asked me to pay by GCash first and vanished');
  await expect(row).toContainText('Reported by Buyer Ana');
  for (const a of ['Dismiss', 'Remove listing', 'Flag listing', 'Ban user']) await expect(row.getByRole('button', { name: a, exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Remove listing', exact: true }).click();
  await expect(row).toContainText('Remove this listing from Gusto Mo?');
  await row.getByRole('button', { name: 'Confirm' }).click();
  await expect(admin.p.getByText('No open reports.')).toBeVisible();
  st = await state(admin.p);
  expect(st.listing.status).toBe('removed');
  expect(st.reports[0].status).toBe('removed');

  expect(errors, 'no uncaught page errors').toEqual([]);
  for (const x of [buyer, seller, admin]) await x.c.close();
});
