import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// Two real browser sessions (buyer and seller) walk the whole conversation against the in-memory Supabase stand-in.
const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const CHAT = '/chat/22222222-2222-2222-2222-222222222222';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sessionCookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};
async function login(ctx: BrowserContext, sub: string) {
  await ctx.addCookies([
    { name: 'sb-127-auth-token', value: sessionCookie(sub), url: BASE },
    { name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE },
  ]);
}
const state = async (page: Page) => (await page.request.get(`${API}/__state`)).json();
const dialog = (p: Page) => p.getByRole('dialog');

test.describe.configure({ mode: 'serial' });

test('buyer and seller: quick replies, offer, counter, accept, meetup, mark sold, review, inbox', async ({ browser }) => {
  const errors: string[] = [];
  const bCtx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  const sCtx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await login(bCtx, BUYER); await login(sCtx, SELLER);
  const buyer = await bCtx.newPage(); const seller = await sCtx.newPage();
  for (const p of [buyer, seller]) p.on('pageerror', (e) => errors.push(e.message));
  await buyer.request.post(`${API}/__reset`);

  // --- buyer opens the chat: listing strip, buyer quick replies, no seller replies
  await buyer.goto(CHAT);
  await expect(buyer.getByRole('heading', { level: 1, name: /Seller Ben/ })).toBeVisible();
  await expect(buyer.getByTestId('chat-profile-link')).toHaveAttribute('href', /^\/u\/[0-9a-f-]{36}$/); // name opens the other person's profile (their listings and reviews)
  await expect(buyer.locator('.strip').getByText('Scooter 125cc')).toBeVisible();
  for (const q of ['Available pa po?', 'Last price po?', 'Pwede GCash?']) await expect(buyer.getByRole('button', { name: q, exact: true })).toBeVisible();
  await expect(buyer.getByRole('button', { name: 'Fixed price na po' })).toHaveCount(0);
  await expect(buyer.getByRole('button', { name: 'Make an offer' })).toBeVisible();
  await expect(buyer.getByRole('button', { name: 'Mark as sold' })).toHaveCount(0);

  // --- quick reply becomes a message
  await buyer.getByRole('button', { name: 'Last price po?', exact: true }).click();
  await expect(buyer.locator('.bubble.me', { hasText: 'Last price po?' })).toBeVisible();
  // the message list must be a single column (not the inbox grid), also on wide screens
  await expect(buyer.locator('.chat .msgs')).toHaveCSS('display', 'flex');

  // --- typed message
  await buyer.getByLabel('Write a message').fill('Pwede po ba ma-check ngayon?');
  await buyer.getByRole('button', { name: 'Send' }).click();
  await expect(buyer.locator('.bubble.me', { hasText: 'Pwede po ba ma-check ngayon?' })).toBeVisible();

  // --- delete my own message
  buyer.once('dialog', (d) => d.accept());
  await buyer.locator('.bubble.me', { hasText: 'Pwede po ba ma-check ngayon?' }).getByTestId('del-msg').click();
  await expect(buyer.locator('.bubble.me', { hasText: 'Message deleted' })).toBeVisible();
  await expect(buyer.getByText('Pwede po ba ma-check ngayon?')).toHaveCount(0);

  // --- offer: must be below the asking price, then succeeds
  await buyer.getByRole('button', { name: 'Make an offer' }).click();
  await dialog(buyer).locator('#amt').fill('48000');
  await dialog(buyer).getByRole('button', { name: 'Send offer' }).click();
  await expect(dialog(buyer).getByRole('alert')).toContainText('must be below');
  await dialog(buyer).locator('#amt').fill('40,000');
  await dialog(buyer).getByRole('button', { name: 'Send offer' }).click();
  const buyerOffer = buyer.getByTestId('offer-card').first();
  await expect(buyerOffer).toContainText('₱40,000');
  await expect(buyerOffer).toContainText('Waiting for a reply');
  await expect(buyerOffer.getByRole('button', { name: 'Cancel offer' })).toBeVisible();
  await expect(buyerOffer.getByRole('button', { name: 'Accept' })).toHaveCount(0);

  // --- seller sees the seller quick replies and can accept / counter / decline, not cancel
  await seller.goto(CHAT);
  for (const q of ['Available pa po', 'Fixed price na po']) await expect(seller.getByRole('button', { name: q, exact: true })).toBeVisible();
  await expect(seller.getByRole('button', { name: 'Mark as sold' })).toBeVisible();
  // the seller can reserve the item for this buyer and take the reservation off again
  await seller.getByRole('button', { name: 'Reserve', exact: true }).click();
  await expect(seller.getByRole('button', { name: 'Remove reservation', exact: true })).toBeVisible();
  await seller.getByRole('button', { name: 'Remove reservation', exact: true }).click();
  await expect(seller.getByRole('button', { name: 'Reserve', exact: true })).toBeVisible();
  const sellerOffer = seller.getByTestId('offer-card').first();
  await expect(sellerOffer).toContainText('₱40,000');
  for (const n of ['Accept', 'Counter', 'Decline']) await expect(sellerOffer.getByRole('button', { name: n, exact: true })).toBeVisible();
  await expect(sellerOffer.getByRole('button', { name: 'Cancel offer' })).toHaveCount(0);

  // --- seller counters
  await sellerOffer.getByRole('button', { name: 'Counter', exact: true }).click();
  await dialog(seller).locator('#amt').fill('44000');
  await dialog(seller).getByRole('button', { name: 'Send counter offer' }).click();
  await expect(seller.getByTestId('offer-card')).toHaveCount(2);
  await expect(seller.getByTestId('offer-card').first()).toContainText('Countered');
  await expect(seller.getByTestId('offer-card').nth(1)).toContainText('₱44,000');

  // --- buyer accepts the counter: ACCEPTED, but the item is NOT sold
  await buyer.reload();
  const counter = buyer.getByTestId('offer-card').nth(1);
  await expect(counter).toContainText('Counter offer from the seller');
  await counter.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(counter).toContainText('Accepted');
  await expect(counter).toContainText('only marked as sold when the seller does it');
  expect((await state(buyer)).listing.status).toBe('available');
  await expect(buyer.getByLabel('Write a message')).toBeVisible();

  // --- meetup: past date refused, future date proposed, other side accepts
  await buyer.getByRole('button', { name: 'Meetup', exact: true }).click();
  await dialog(buyer).locator('#pl').fill('Town plaza');
  await dialog(buyer).locator('#wh').fill('2020-01-01T10:00');
  await dialog(buyer).getByRole('button', { name: 'Propose meetup' }).click();
  await expect(dialog(buyer).getByRole('alert')).toContainText('future');
  const tomorrow = new Date(Date.now() + 26 * 3600e3); const pad = (n: number) => String(n).padStart(2, '0');
  await dialog(buyer).locator('#wh').fill(`${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T10:00`);
  await dialog(buyer).getByRole('button', { name: 'Propose meetup' }).click();
  await expect(buyer.getByTestId('meetup-card')).toContainText('Town plaza');
  await seller.reload();
  const meet = seller.getByTestId('meetup-card');
  await expect(meet).toContainText('Waiting for a reply');
  await meet.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(meet).toContainText('Confirmed');

  // --- seller marks the item sold: first-sale celebration, chat closes
  await seller.getByRole('button', { name: 'Mark as sold' }).click();
  await expect(dialog(seller)).toContainText('Mark as sold to Buyer Ana?');
  await dialog(seller).getByRole('button', { name: 'Yes, mark as sold' }).click();
  await expect(dialog(seller)).toContainText('Your first sale!');
  await dialog(seller).getByRole('button', { name: 'Great' }).click();
  await expect(seller.getByText('This item is sold. The chat is closed.')).toBeVisible();
  await expect(seller.getByLabel('Write a message')).toHaveCount(0);
  await expect(seller.getByRole('button', { name: 'Available pa po', exact: true })).toHaveCount(0);

  // --- buyer: chat closed, rating prompt appears shortly after, review is saved
  await buyer.reload();
  await expect(buyer.getByText('This item is sold. The chat is closed.')).toBeVisible();
  await expect(dialog(buyer)).toContainText('How was your purchase?', { timeout: 6000 });
  await expect(dialog(buyer).getByRole('button', { name: 'Send review' })).toBeDisabled();
  await dialog(buyer).getByRole('radio', { name: '5 stars' }).click();
  await dialog(buyer).locator('#rv').fill('Friendly seller');
  await dialog(buyer).getByRole('button', { name: 'Send review' }).click();
  await expect(dialog(buyer)).toHaveCount(0);
  const st = await state(buyer);
  expect(st.reviews).toHaveLength(1);
  expect(st.reviews[0]).toMatchObject({ author_id: BUYER, subject_user_id: SELLER, stars: 5, body: 'Friendly seller' });

  // --- inbox shows the conversation
  await buyer.goto('/inbox');
  const row = buyer.getByRole('link', { name: /Seller Ben/ });
  await expect(row).toContainText('Scooter 125cc');
  await row.click();
  await expect(buyer).toHaveURL(new RegExp(CHAT));

  expect(errors, 'no uncaught page errors').toEqual([]);
  await bCtx.close(); await sCtx.close();
});

test('desktop: conversation list sits beside the open chat; phone keeps a single column', async ({ browser }) => {
  const d = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 800 } });
  await login(d, BUYER);
  const p = await d.newPage();
  await p.request.post(`${API}/__reset`);
  await p.goto(CHAT);
  const list = p.getByRole('complementary', { name: 'Conversations' });
  await expect(list).toBeVisible();
  await expect(list.locator('a.conv-row.active')).toHaveCount(1);
  await expect(p.getByRole('textbox')).toBeVisible();           // the composer is still there
  const lw = (await list.boundingBox())!.width;
  expect(lw).toBeGreaterThan(300); expect(lw).toBeLessThan(400);
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await p.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/desktop-chat.png' });
  await d.close();

  const m = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 800 } });
  await login(m, BUYER);
  const q = await m.newPage();
  await q.goto(CHAT);
  await expect(q.getByRole('complementary', { name: 'Conversations' })).toBeHidden();
  await expect(q.getByRole('textbox')).toBeVisible();
  await m.close();
});
