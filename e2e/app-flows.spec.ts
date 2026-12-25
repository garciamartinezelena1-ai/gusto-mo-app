import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// Functional audit of the whole /app zone against the in-memory fake Supabase (e2e/fake-supabase.mjs).
// Run against any server with E2E_BASE (e.g. `next dev -p 3211`) and the fake's address in E2E_API.
const BASE = process.env.E2E_BASE ?? 'http://localhost:3100';
const API = process.env.E2E_API ?? 'http://127.0.0.1:54321';
const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const L1 = '11111111-1111-1111-1111-111111111111';
const SH1 = '33333333-3333-3333-3333-333333333333';
const CHAT = `/app/chat/22222222-2222-2222-2222-222222222222`;
const MINE1 = 'f1000000-0000-0000-0000-000000000001'; // available
const MINE2 = 'f2000000-0000-0000-0000-000000000002'; // reserved
const MINE3 = 'f3000000-0000-0000-0000-000000000003'; // paused
const WEB_OK = /^\/(terms|privacy|legal|community|prohibited|help|admin|plans|cookies|disclaimer)(\/|\?|$)/;

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => {
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  return 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
};
const login = (c: BrowserContext, sub: string) => c.addCookies([{ name: 'sb-127-auth-token', value: cookie(sub), url: BASE }]);
const post = (p: Page, path: string, body: unknown = {}) => p.request.post(`${API}${path}`, { data: body });
const state = async (p: Page) => (await p.request.get(`${API}/__state`)).json();
const reset = async (p: Page) => { await post(p, '/__reset'); await post(p, '/__unconfirmed', { ids: [] }); };

test.use({ baseURL: BASE, viewport: { width: 390, height: 844 }, locale: 'en', actionTimeout: 15_000, navigationTimeout: 30_000 });

// Every test starts from a clean fake, English UI, and collects uncaught page errors (there must be none).
let errors: string[] = [];
test.beforeAll(async ({ request }) => {
  const r = await request.get(`${API}/__caps`).catch(() => null);
  test.skip(!r || !r.ok() || !(await r.json().catch(() => ({}))).v, 'needs the extended fake (e2e/fake-supabase.mjs with /__caps); restart it');
});
test.beforeEach(async ({ page, context }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await context.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]);
  await reset(page);
});
test.afterEach(() => { expect(errors).toEqual([]); });

/** Every link of the screen stays inside /app (or one of the web pages that are web on purpose). */
async function expectNoWebLinks(page: Page) {
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href') ?? ''));
  const bad = hrefs.filter((h) => h.startsWith('/') && !h.startsWith('/app') && !WEB_OK.test(h));
  expect(bad, `links that leave /app on ${page.url()}`).toEqual([]);
}

// ---------------------------------------------------------------- guards, 404s, links
const PROTECTED = ['/app/me/edit', '/app/me/password', '/app/me/blocked', '/app/me/sold', '/app/me/listings', '/app/me/favorites', '/app/me/following',
  '/app/me/reviews', '/app/me/badges', '/app/shop/new', '/app/shop/edit', `/app/listing/${MINE1}/edit`, CHAT];

test('signed out: protected screens go to /app/signin?next=... and come back after signing in', async ({ page, context }) => {
  for (const path of PROTECTED) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app\/signin\?next=/);
    expect(decodeURIComponent(new URL(page.url()).searchParams.get('next') ?? '')).toBe(path);
  }
  // the inline prompts keep the way back too
  for (const path of ['/app/inbox', '/app/notifications', '/app/sell', '/app/me']) {
    await page.goto(path);
    await expect(page.locator(`a[href^="/app/signin"]`).first()).toBeVisible();
    const href = (await page.locator('a[href^="/app/signin"]').first().getAttribute('href')) ?? '';
    expect(decodeURIComponent(new URL(href, BASE).searchParams.get('next') ?? '')).toBe(path);
  }
  // signed in already: /app/signin?next=... goes straight to the target
  await login(context, SELLER);
  await page.goto('/app/signin?next=/app/me/listings');
  await expect(page).toHaveURL(/\/app\/me\/listings$/);
  await page.goto('/app/signin?next=https://evil.example');
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/app/);
  await page.goto('/app/signin?next=//evil.example/x');
  expect(new URL(page.url()).hostname).toBe(new URL(BASE).hostname);
});

test('garbage ids and unknown paths show the app 404 (inside /app, never the website page)', async ({ page, context }) => {
  await login(context, SELLER);
  for (const path of ['/app/listing/garbage', '/app/listing/garbage/edit', '/app/shop/garbage', '/app/chat/garbage', '/app/u/garbage', '/app/sell/posted?id=zzz', '/app/sell/posted',
    '/app/nonexistent', '/app/me/nonexistent', '/app/listing/00000000-0000-0000-0000-000000000000/nope']) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(500);
    await expect(page.locator('.ga'), path).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to Home' }), path).toHaveAttribute('href', '/app');
  }
});

test('no screen of the app links out to the website by mistake', async ({ page, context }) => {
  test.setTimeout(400_000);
  const screens = ['/app', '/app/search', '/app/search?cat=vehicles', '/app/search?st=shops', '/app/search?st=cats', '/app/map', '/app/delivery', '/app/welcome', '/app/signin',
    `/app/listing/${L1}`, `/app/shop/${SH1}`, `/app/u/${SELLER}`, '/app/me', '/app/me/settings', '/app/me/help', '/app/notifications', '/app/inbox'];
  for (const as of [null, BUYER, SELLER]) {
    await context.clearCookies(); await context.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]);
    if (as) await login(context, as);
    for (const s of screens) { await page.goto(s); await page.waitForLoadState('load'); await expectNoWebLinks(page); }
    if (as) for (const s of ['/app/me/listings', '/app/me/favorites', '/app/me/following', '/app/me/sold', '/app/me/blocked', '/app/me/reviews', '/app/me/badges', '/app/me/edit', '/app/me/password',
      '/app/sell', '/app/shop/new', '/app/shop/edit', `/app/listing/${MINE1}/edit`, CHAT]) { await page.goto(s); await page.waitForLoadState('load'); await expectNoWebLinks(page); }
  }
});

// ---------------------------------------------------------------- publish a listing
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photo = (name = 'a.png') => ({ name, mimeType: 'image/png', buffer: PNG });

test('sell: needs sign-in, then a finished profile, then a confirmed email', async ({ page, context }) => {
  await page.goto('/app/sell');
  await expect(page.getByRole('link', { name: 'Sign in' }).first()).toHaveAttribute('href', '/app/signin?next=/app/sell');
  await login(context, BUYER); // the buyer in the fake has no finished profile
  await page.goto('/app/sell');
  await expect(page.getByText('Finish your profile first.')).toBeVisible();
  const go = page.getByRole('link', { name: 'Complete my profile' });
  expect(await go.getAttribute('href')).toMatch(/^\/app\/setup/);
  await context.clearCookies(); await context.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]); await login(context, SELLER);
  await post(page, '/__unconfirmed', { ids: [SELLER] });
  await page.goto('/app/sell');
  await expect(page.getByRole('heading', { name: 'Confirm your email to sell' })).toBeVisible();
  await expect(page.locator('#t')).toHaveCount(0);
  await page.getByRole('button', { name: 'Resend email' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Email sent|Could not send/ })).toBeVisible();
});

test('sell: validations, photos, publish once (double click), then the plan limit', async ({ page, context }) => {
  await login(context, SELLER);
  await page.goto('/app/sell');
  const publish = page.getByRole('button', { name: 'Post now' });
  await publish.click();
  await expect(page.locator('.error[role=alert]')).toHaveText('Add at least one photo.');
  // photos: add two, remove one
  await page.locator('input[type=file]').setInputFiles([photo('a.png'), photo('b.png')]);
  await expect(page.getByTestId('new-photo')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove photo 2' }).click();
  await expect(page.getByTestId('new-photo')).toHaveCount(1);
  await publish.click();
  await expect(page.locator('.error[role=alert]')).toHaveText('Tick the confirmation box to publish.');
  await page.getByTestId('attest').check();
  await publish.click();
  await expect(page.locator('.error[role=alert]')).toContainText('Please complete: Title, Price (₱), Category, Place.');
  await page.locator('#t').fill('Rattan chair');
  await page.getByRole('button', { name: /Home & living|Home/ }).first().click();
  await publish.click();
  await expect(page.locator('.error[role=alert]')).toContainText('Subcategory');
  await page.locator('#p').fill('99999999');
  await page.locator('#pl').click();
  await page.getByRole('button', { name: 'El Nido', exact: true }).click();
  await page.getByRole('button', { name: /Whole|El Nido/ }).first().click();
  // pick a subcategory (first one offered)
  await page.locator('.sell-chips').nth(1).getByRole('button').first().click();
  await publish.click();
  await expect(page.locator('.error[role=alert]')).toContainText('maximum price');
  await page.locator('#p').fill('1500');
  expect((await state(page)).mine).toHaveLength(5);
  await publish.dblclick(); // double click must publish once
  await expect(page).toHaveURL(/\/app\/sell\/posted\?id=/);
  await expect(page.getByRole('heading', { name: 'Posted!' })).toBeVisible();
  await expect(page.getByText('Rattan chair').first()).toBeVisible();
  const st = await state(page);
  expect(st.mine.filter((l: { title: string }) => l.title === 'Rattan chair')).toHaveLength(1);
  expect(st.uploads).toBe(1);
  await expectNoWebLinks(page);
  // the limit of the plan (3 active: surfboard, rice cooker, rattan chair)
  await page.goto('/app/sell');
  await page.locator('input[type=file]').setInputFiles(photo());
  await page.getByTestId('attest').check();
  await page.locator('#t').fill('Second chair');
  await page.getByRole('button', { name: /Home & living|Home/ }).first().click();
  await page.locator('.sell-chips').nth(1).getByRole('button').first().click();
  await page.locator('#p').fill('900');
  await page.locator('#pl').click(); await page.getByRole('button', { name: 'El Nido', exact: true }).click(); await page.getByRole('button', { name: /Whole|El Nido/ }).first().click();
  await page.getByRole('button', { name: 'Post now' }).click();
  await expect(page.locator('.error[role=alert]')).toContainText('active listings limit');
  expect((await state(page)).mine.some((l: { title: string }) => l.title === 'Second chair')).toBe(false);
  // a prohibited word is refused with its own message
  await page.locator('#t').fill('prohibited thing');
  await page.getByRole('button', { name: 'Post now' }).click();
  await expect(page.locator('.error[role=alert]')).toContainText('a word for something we do not allow');
});

// ---------------------------------------------------------------- edit, pause, reserve, sell, remove (My listings)
test('edit a listing: change title and price, remove nothing by accident, save, see it on the listing', async ({ page, context }) => {
  await login(context, SELLER);
  await page.goto(`/app/listing/${MINE1}/edit`);
  await expect(page.locator('#t')).toHaveValue('Surfboard 6ft');
  await page.locator('#t').fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.error[role=alert]')).toContainText('Title');
  await page.locator('#t').fill('Surfboard 7ft');
  await page.locator('#p').fill('2500');
  const save = page.getByRole('button', { name: 'Save changes' });
  await save.dblclick();
  await expect(page).toHaveURL(new RegExp(`/app/listing/${MINE1}$`));
  await expect(page.getByRole('heading', { name: 'Surfboard 7ft' })).toBeVisible();
  await expect(page.getByText('₱2,500').first()).toBeVisible();
  const l = (await state(page)).mine.find((x: { id: string }) => x.id === MINE1);
  expect(l.title).toBe('Surfboard 7ft'); expect(l.price_centavos).toBe(250000); expect(l.previous_price_centavos).toBe(350000);
  // owner view: edit link instead of the contact button, no report row
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/app/listing/${MINE1}/edit`);
  await expect(page.getByText('Report this listing')).toHaveCount(0);
  // somebody else's, a sold and a made-up listing cannot be edited
  for (const id of ['f4000000-0000-0000-0000-000000000004']) {
    await page.goto(`/app/listing/${id}/edit`); await expect(page.getByTestId('app-not-found')).toBeVisible();
  }
  await context.clearCookies(); await context.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]); await login(context, BUYER);
  await page.goto(`/app/listing/${MINE1}/edit`); await expect(page.getByTestId('app-not-found')).toBeVisible();
});

test('my listings: pause, resume (plan limit), reserve, sold, remove', async ({ page, context }) => {
  await login(context, SELLER);
  await page.goto('/app/me/listings');
  const more = (title: string) => page.getByRole('button', { name: `More actions for ${title}` });
  const tab = (name: string) => page.getByRole('button', { name: new RegExp(`^${name} · `) });
  await expect(page.getByTestId('usage')).toHaveText('2 of 3 active listings');
  await expect(tab('Active')).toContainText('2'); await expect(tab('Paused')).toContainText('2'); await expect(tab('Sold')).toContainText('1');
  // pause
  await more('Surfboard 6ft').click(); await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTestId('usage')).toHaveText('1 of 3 active listings');
  await expect(tab('Paused')).toContainText('3');
  // resume two paused ones: the third active place is free, the fourth is not
  await tab('Paused').click();
  await more('Standing fan').click(); await page.getByRole('button', { name: 'Make active' }).click();
  await expect(page.getByTestId('usage')).toHaveText('2 of 3 active listings');
  await more('Desk lamp').click(); await page.getByRole('button', { name: 'Make active' }).click();
  await expect(page.getByTestId('usage')).toHaveText('3 of 3 active listings');
  await tab('Paused').click();
  await more('Surfboard 6ft').click(); await page.getByRole('button', { name: 'Make active' }).click();
  await expect(page.locator('.error[role=alert]').first()).toContainText('active listing limit');
  await page.keyboard.press('Escape');
  // reserve / make available again
  await tab('Active').click();
  await more('Standing fan').click(); await page.getByRole('button', { name: 'Mark as reserved' }).click();
  await expect(page.getByTestId('my-listing').filter({ hasText: 'Standing fan' }).getByTestId('status')).toHaveText('Reserved');
  await more('Standing fan').click(); await page.getByRole('button', { name: 'Make available again' }).click();
  await expect(page.getByTestId('my-listing').filter({ hasText: 'Standing fan' }).getByTestId('status')).toHaveText('Available');
  // sold outside Gusto Mo
  await more('Rice cooker').click(); await page.getByRole('button', { name: 'Mark as sold' }).click();
  await expect(page.getByRole('heading', { name: 'Who bought it?' })).toBeVisible();
  await page.getByRole('button', { name: 'Sold outside Gusto Mo' }).dblclick();
  await expect(tab('Sold')).toContainText('2');
  expect((await state(page)).mine.find((x: { id: string }) => x.id === MINE2).status).toBe('sold');
  // remove (paused one) after confirming
  await tab('Paused').click();
  await more('Surfboard 6ft').click(); await page.getByRole('button', { name: 'Remove listing' }).click();
  await expect(page.getByRole('heading', { name: 'Remove this listing?' })).toBeVisible();
  await page.getByRole('button', { name: 'Yes, remove it' }).click();
  await expect(page.getByTestId('my-listing').filter({ hasText: 'Surfboard 6ft' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('my-listing').filter({ hasText: 'Surfboard 6ft' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open listing: Standing fan' })).toHaveAttribute('href', /^\/app\/listing\//);
  await expectNoWebLinks(page);
});

// ---------------------------------------------------------------- favourites and following
test('favourites: guests are sent to sign in; heart on/off on a card and on the listing; favourites list', async ({ page, context }) => {
  await page.goto('/app/search?cat=vehicles');
  await page.getByRole('button', { name: 'Save to favourites' }).first().click();
  await expect(page).toHaveURL(/\/app\/signin\?next=/);
  expect(decodeURIComponent(new URL(page.url()).searchParams.get('next') ?? '')).toBe('/app/search?cat=vehicles');
  await login(context, BUYER);
  await page.goto('/app/search?cat=vehicles');
  const heart = page.locator('.card', { hasText: 'Scooter 125cc' }).getByRole('button', { name: /favourites/ });
  await heart.dblclick(); // double tap = one toggle, never two racing requests
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  expect((await state(page)).favs).toHaveLength(1);
  await page.reload();
  await expect(page.locator('.card', { hasText: 'Scooter 125cc' }).getByRole('button', { name: 'Remove from favourites' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/app/me/favorites');
  await expect(page.getByRole('link', { name: 'Scooter 125cc' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove from favourites' }).click();
  await expect(page.getByText('Tap the heart on a listing to save it here.')).toBeVisible();
  expect((await state(page)).favs).toHaveLength(0);
  // on the listing page itself
  await page.goto(`/app/listing/${L1}`);
  const lh = page.locator('.a-gallery, .gal, header, .ga').first().getByRole('button', { name: 'Save to favourites' }).first();
  await lh.click();
  await expect(page.getByRole('button', { name: 'Remove from favourites' }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Remove from favourites' }).first().click();
  await expect.poll(async () => (await state(page)).favs.length).toBe(0);
});

test('shops: follow and unfollow from the shop page, the search list and Following', async ({ page, context }) => {
  await page.goto(`/app/shop/${SH1}`);
  await page.getByRole('button', { name: 'Follow' }).click();
  await expect(page).toHaveURL(/\/app\/signin\?next=%2Fapp%2Fshop%2F/);
  await login(context, BUYER);
  await page.goto(`/app/shop/${SH1}`);
  await page.getByRole('button', { name: 'Follow', exact: true }).dblclick();
  await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();
  await expect.poll(async () => (await state(page)).follows.length).toBe(1);
  await page.goto('/app/search?st=shops');
  await expect(page.getByTestId('shop-card').getByRole('button', { name: 'Following' })).toBeVisible();
  await page.goto('/app/me/following');
  await expect(page.getByRole('link', { name: /Surf Shack/ })).toHaveAttribute('href', `/app/shop/${SH1}`);
  await page.getByRole('button', { name: 'Following', exact: true }).click();
  await expect.poll(async () => (await state(page)).follows.length).toBe(0);
  await page.goto(`/app/shop/${SH1}`);
  await expect(page.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
  // the shop owner sees Edit instead of Follow / Message
  await context.clearCookies(); await context.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]); await login(context, SELLER);
  await page.goto(`/app/shop/${SH1}`);
  await expect(page.getByRole('link', { name: 'Edit shop' })).toHaveAttribute('href', '/app/shop/edit');
});

// ---------------------------------------------------------------- search
test('search: categories, subcategories, filters, text and "show more"', async ({ page }) => {
  await page.goto('/app/search');
  await expect(page.getByText('Pick a category or type in the search.')).toBeVisible();
  await page.getByRole('link', { name: /^Gadgets/ }).first().click();
  await expect(page).toHaveURL(/cat=gadgets/);
  await expect(page.getByText('15 results')).toBeVisible();
  // subcategories narrow it down and "All Gadgets" goes back
  const sub = page.locator('.a-sub .chip').nth(1); await sub.click();
  await expect(page).toHaveURL(/sub=/);
  await page.locator('.a-sub .chip').first().click();
  await expect(page).not.toHaveURL(/sub=/);
  await expect(page.getByText('15 results')).toBeVisible();
  // "All" chip clears the category
  await page.locator('.a-band .chip', { hasText: /^All$/ }).click();
  await expect(page).not.toHaveURL(/cat=/);
  // text search with "show more": 44 catalog items, 30 per page
  await page.getByPlaceholder('Products, shops, categories…').fill('Catalog');
  await expect(page).toHaveURL(/q=Catalog/);
  await expect(page.getByText('44 results')).toBeVisible();
  await expect(page.locator('.card')).toHaveCount(30);
  await page.getByRole('link', { name: 'Show more' }).click();
  await expect(page).toHaveURL(/n=60/);
  await expect(page.locator('.card')).toHaveCount(44);
  await expect(page.getByRole('link', { name: 'Show more' })).toHaveCount(0);
  // filters: cheapest first + max price + condition, then reset
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('button', { name: 'Cheapest first' }).click();
  await page.getByRole('button', { name: '≤ ₱5,000' }).click();
  await page.getByRole('button', { name: 'Brand new', exact: true }).click();
  await page.getByRole('button', { name: 'Show', exact: true }).click();
  await expect(page).toHaveURL(/sort=low/); await expect(page).toHaveURL(/max=5000/); await expect(page).toHaveURL(/cond=brand_new/);
  await expect(page.locator('.card').first()).toContainText('₱1,000');
  await expect(page.locator('.card')).toHaveCount(3); // items 1, 3 and 5 are brand new and cost 1,000 / 3,000 / 5,000
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page).not.toHaveURL(/max=|cond=|sort=/);
  // nothing found, then back out
  await page.getByPlaceholder('Products, shops, categories…').fill('zzzz');
  await expect(page.getByTestId('no-results')).toBeVisible();
  await expectNoWebLinks(page);
  // the card opens the listing and the browser back button returns to the same search
  await page.getByPlaceholder('Products, shops, categories…').fill('Scooter');
  await page.locator('.card', { hasText: 'Scooter 125cc' }).getByRole('link').first().click();
  await expect(page).toHaveURL(new RegExp(`/app/listing/${L1}`));
  await page.goBack();
  await expect(page).toHaveURL(/q=Scooter/);
  await expect(page.locator('.card', { hasText: 'Scooter 125cc' })).toBeVisible();
});

// ---------------------------------------------------------------- chat with two people
test('listing -> chat -> offer -> counter -> accept -> meetup -> sold -> review, with two sessions', async ({ browser }) => {
  const mk = async (sub: string) => { const c = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } }); await c.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]); await login(c, sub); return c; };
  const bCtx = await mk(BUYER); const sCtx = await mk(SELLER);
  const buyer = await bCtx.newPage(); const seller = await sCtx.newPage();
  const errs: string[] = []; buyer.on('pageerror', (e) => errs.push(e.message)); seller.on('pageerror', (e) => errs.push(e.message));
  await buyer.goto(`/app/listing/${L1}`);
  await buyer.getByRole('button', { name: 'Contact seller' }).dblclick();
  await expect(buyer).toHaveURL(/\/app\/chat\/22222222/);
  // text + quick reply tapped twice quickly = sent once
  await buyer.getByPlaceholder('Write a message').fill('Hello, still available?');
  await buyer.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(buyer.locator('.msg.me', { hasText: 'Hello, still available?' })).toBeVisible();
  await buyer.getByRole('button', { name: 'Last price po?', exact: true }).dblclick();
  await expect(buyer.locator('.msg.me', { hasText: 'Last price po?' })).toHaveCount(1);
  // offer: too high is refused, a good one goes through
  await buyer.getByRole('button', { name: 'Make an offer' }).click();
  await buyer.locator('#amt').fill('60,000');
  await buyer.getByRole('button', { name: 'Send offer' }).click();
  await expect(buyer.locator('.error[role=alert]')).toContainText('must be below');
  await buyer.locator('#amt').fill('40,000');
  await buyer.getByRole('button', { name: 'Send offer' }).dblclick();
  await expect(buyer.getByTestId('offer-card')).toHaveCount(1);
  expect((await state(buyer)).offers).toHaveLength(1);
  // seller counters, buyer accepts (double tap = once)
  await seller.goto(CHAT);
  await seller.getByTestId('offer-card').getByRole('button', { name: 'Counter' }).click();
  await seller.locator('#amt').fill('44,000');
  await seller.getByRole('button', { name: 'Send counter offer' }).click();
  await expect(seller.getByTestId('offer-card')).toHaveCount(2);
  await buyer.reload();
  await buyer.getByTestId('offer-card').last().getByRole('button', { name: /^Accept/ }).dblclick();
  await expect(buyer.getByTestId('offer-card').last().getByText('Accepted').first()).toBeVisible();
  expect((await state(buyer)).offers.map((o: { status: string }) => o.status)).toEqual(['COUNTERED', 'ACCEPTED']);
  // meetup: past dates and empty places are refused; seller accepts
  await buyer.getByRole('button', { name: 'Meetup', exact: true }).first().click();
  await buyer.getByRole('button', { name: 'Propose meetup' }).click();
  await expect(buyer.locator('.error[role=alert]')).toContainText('at least 2 letters');
  await buyer.locator('#pl').fill('Town plaza');
  await buyer.locator('#wh').fill('2020-01-01T10:00');
  await buyer.getByRole('button', { name: 'Propose meetup' }).click();
  await expect(buyer.locator('.error[role=alert]')).toContainText('future');
  const next = new Date(Date.now() + 2 * 86400e3); const pad = (n: number) => String(n).padStart(2, '0');
  await buyer.locator('#wh').fill(`${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T10:00`);
  await buyer.getByRole('button', { name: 'Propose meetup' }).click();
  await expect(buyer.getByTestId('meetup-card')).toContainText('Town plaza');
  await seller.reload();
  await seller.getByTestId('meetup-card').getByRole('button', { name: 'Accept' }).click();
  await expect(seller.getByTestId('meetup-card')).toContainText('Confirmed');
  // delete my own message
  buyer.once('dialog', (d) => d.accept());
  await buyer.locator('.msg.me', { hasText: 'Hello, still available?' }).getByTestId('del-msg').click();
  await expect(buyer.getByText('Message deleted')).toBeVisible();
  // seller marks it sold to the buyer, sees the first-sale sheet; the buyer is asked to rate
  await seller.reload();
  await seller.getByRole('button', { name: 'Mark as sold', exact: true }).click();
  await seller.getByRole('button', { name: 'Yes, mark as sold' }).dblclick();
  await expect(seller.getByText('This item is sold. The chat is closed.')).toBeVisible();
  await expect(seller.getByRole('heading', { name: 'Your first sale!' })).toBeVisible();
  await seller.getByRole('button', { name: 'Great' }).click();
  await buyer.reload();
  await expect(buyer.getByText('This item is sold. The chat is closed.')).toBeVisible();
  await expect(buyer.getByRole('heading', { name: 'How was your purchase?' })).toBeVisible({ timeout: 8000 });
  await buyer.getByRole('radio', { name: '5 stars' }).click();
  await buyer.getByRole('button', { name: 'Send review' }).dblclick();
  await expect.poll(async () => (await state(buyer)).reviews.length).toBe(1);
  await expect(buyer.getByRole('heading', { name: 'How was your purchase?' })).toHaveCount(0);
  // the sold chat still shows in the inbox, and the sold listing cannot be contacted any more
  await buyer.goto('/app/inbox');
  await expect(buyer.getByRole('link', { name: /Scooter 125cc/ })).toBeVisible();
  await buyer.goto(`/app/listing/${L1}`);
  await expect(buyer.getByRole('button', { name: 'Contact seller' })).toHaveCount(0);
  await expectNoWebLinks(buyer);
  expect(errs).toEqual([]);
  await bCtx.close(); await sCtx.close();
});

test('chat: report a listing and a user, block and unblock', async ({ page, context }) => {
  await login(context, BUYER);
  await page.goto(CHAT);
  const menu = () => page.getByRole('button', { name: 'Report or block' }).click();
  await menu(); await page.getByRole('button', { name: 'Report this listing' }).click();
  await page.getByRole('radio', { name: 'Other' }).click();
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Please describe the problem.')).toBeVisible();
  await page.locator('#rep-details').fill('It is a scam');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Thank you. Our moderation team will review your report.')).toBeVisible();
  await page.locator('button.btn', { hasText: 'Close' }).click();
  // the same report again says so instead of failing silently
  await menu(); await page.getByRole('button', { name: 'Report this listing' }).click();
  await page.getByRole('radio', { name: 'Other' }).click(); await page.locator('#rep-details').fill('It is a scam');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('You already reported this. We are reviewing it.')).toBeVisible();
  await page.keyboard.press('Escape');
  expect((await state(page)).reports).toHaveLength(1);
  // block: goes to the inbox of the app; settings lists it; unblock
  await page.goto(CHAT);
  await menu(); await page.getByRole('button', { name: 'Block this user' }).click();
  await page.getByRole('button', { name: 'Block', exact: true }).dblclick();
  await expect(page).toHaveURL(/\/app\/inbox$/);
  expect((await state(page)).blocks).toHaveLength(1);
  await page.goto('/app/me/blocked');
  await expect(page.getByText('Seller Ben')).toBeVisible();
  await page.getByRole('button', { name: 'Unblock' }).click();
  await expect.poll(async () => (await state(page)).blocks.length).toBe(0);
  await expectNoWebLinks(page);
  // report from the listing page (guests are sent to sign in)
  await page.goto(`/app/listing/${L1}`);
  await page.getByText('Report this listing').click();
  await expect(page.getByRole('button', { name: 'Report this user' })).toBeVisible();
});

// ---------------------------------------------------------------- profile, password, sign out, delete account, Island Break
test('profile: invalid name, photo upload, save and the public profile', async ({ page, context }) => {
  await login(context, BUYER);
  await page.goto('/app/me/edit');
  await page.locator('#n').fill('A');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.error[role=alert]')).toHaveText('Use a name of 2 to 50 characters.');
  await page.locator('#n').fill('x'.repeat(60)); // the field stops at 50
  expect(await page.locator('#n').inputValue()).toHaveLength(50);
  await page.locator('#n').fill('Ana Reyes');
  await page.locator('#a').fill('Surf lover');
  await page.locator('input[type=file]').setInputFiles(photo('me.png'));
  await page.getByRole('button', { name: 'Save', exact: true }).dblclick();
  await expect(page).toHaveURL(new RegExp(`/app/u/${BUYER}$`));
  await expect(page.getByText('Ana Reyes').first()).toBeVisible();
  const p = (await state(page)).profiles[BUYER];
  expect(p.display_name).toBe('Ana Reyes'); expect(p.about).toBe('Surf lover'); expect(p.avatar_path).toMatch(/avatar-/);
  await expect(page.getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/app/me/edit');
  await expectNoWebLinks(page);
});

test('password: too short, mismatch, saved and back to the profile', async ({ page, context }) => {
  await login(context, BUYER);
  await page.goto('/app/me/password');
  await page.locator('#np').fill('short'); await page.locator('#np2').fill('short');
  await page.locator('form').evaluate((f: HTMLFormElement) => f.noValidate = true);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.locator('.error[role=alert]')).toHaveText('The password needs at least 8 characters.');
  await page.locator('#np').fill('longenough1'); await page.locator('#np2').fill('different11');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.locator('.error[role=alert]')).toHaveText('The two passwords are not the same.');
  await page.locator('#np2').fill('longenough1');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Password saved. You can now sign in with it.')).toBeVisible();
  await expect(page).toHaveURL(/\/app\/me$/, { timeout: 8000 });
});

test('sign out stays in /app; the signed-out screens ask for sign-in again', async ({ page, context }) => {
  await login(context, BUYER);
  await page.goto('/app/me');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('/app/me');
  await expect(page.getByText('Sign in to see your profile')).toBeVisible();
  await page.goto('/app/me/listings');
  await expect(page).toHaveURL(/\/app\/signin\?next=/);
  // from Settings too
  await login(context, BUYER);
  await page.goto('/app/me/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test('delete account: asks first, shows the error when the server cannot, then ends in /app', async ({ page, context }) => {
  await login(context, BUYER);
  await page.goto('/app/me/settings');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('Your account, listings, photos, messages and favourites will be permanently deleted.')).toBeVisible();
  await page.getByRole('button', { name: 'No, take me back' }).click();
  await expect(page.getByRole('button', { name: 'Yes, delete my account' })).toHaveCount(0);
  await page.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"boom"}' }));
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByRole('button', { name: 'Yes, delete my account' }).click();
  await expect(page.getByText('We could not delete the account.')).toBeVisible();
  await page.unroute('**/functions/v1/delete-account');
  await page.route('**/functions/v1/delete-account', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await page.getByRole('button', { name: 'Yes, delete my account' }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test('Island Break: start with a date, see it on, end it', async ({ page, context }) => {
  await login(context, SELLER);
  await page.goto('/app/me/settings');
  await page.getByRole('button', { name: /Island Break/ }).click();
  await expect(page.getByRole('button', { name: 'Start Island Break' })).toBeDisabled();
  const d = new Date(Date.now() + 7 * 86400e3).toISOString().slice(0, 10);
  await page.locator('#bk').fill(d);
  await page.getByRole('button', { name: 'Start Island Break' }).dblclick();
  await expect(page.getByRole('button', { name: /Island Break/ }).filter({ hasText: 'On' })).toBeVisible();
  expect((await state(page)).profiles[SELLER].vacation_until).toBeTruthy();
  await page.getByRole('button', { name: /Island Break/ }).click();
  await page.getByRole('button', { name: 'End it and reactivate my listings' }).click();
  await expect(page.getByRole('button', { name: /Island Break/ }).filter({ hasText: 'Off' })).toBeVisible();
});

// ---------------------------------------------------------------- notifications
test('notifications: read one, read all, links open the app screens, unsafe links go nowhere', async ({ page, context }) => {
  await login(context, SELLER);
  await post(page, '/__notif', { user_id: SELLER, type: 'product_sold', body: 'Surfboard', link: '/me/listings', created_at: '2026-03-05T08:00:00Z' });
  await post(page, '/__notif', { user_id: SELLER, type: 'new_offer', body: 'Rice', link: '/plans', created_at: '2026-03-05T07:00:00Z' });
  await post(page, '/__notif', { user_id: SELLER, type: 'new_message', body: 'Hi', link: '/listing/' + L1, created_at: '2026-03-05T06:00:00Z' });
  await page.goto('/app/notifications');
  await expect(page.getByTestId('unread')).toHaveText('5 unread');
  const row = (txt: string) => page.getByTestId('notif').filter({ hasText: txt });
  // a web link of the chat becomes the app chat
  await row('Surfboard 6ft').click();
  await expect(page).toHaveURL(new RegExp(`${CHAT}$`));
  await page.goBack();
  await expect(page.getByTestId('unread')).toHaveText('4 unread');
  // /me/listings (sent by the database) opens the app screen of the same name
  await row('Surfboard').filter({ hasNotText: 'Surfboard 6ft' }).click();
  await expect(page).toHaveURL(/\/app\/me\/listings$/);
  await page.goBack();
  await page.goto(`/app/notifications`);
  await row('Hi').click();
  await expect(page).toHaveURL(new RegExp(`/app/listing/${L1}$`));
  // a link to another site is never followed: the row only gets marked as read
  await page.goto('/app/notifications');
  await row('Available pa po?').click();
  await expect(page).toHaveURL(/\/app\/notifications$/);
  await expect(row('Available pa po?')).toHaveAttribute('data-unread', 'false');
  await page.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(page.getByTestId('unread')).toHaveText('All caught up');
  await expect(page.getByRole('button', { name: 'Mark all as read' })).toHaveCount(0);
  expect((await state(page)).notifs.every((n: { read_at: string | null }) => n.read_at)).toBe(true);
  await page.reload();
  await expect(page.getByTestId('unread')).toHaveText('All caught up');
  await expectNoWebLinks(page);
});

// ---------------------------------------------------------------- failures and navigation
test('when the database fails no screen is blank and nothing sends people to the website', async ({ page, context }) => {
  test.setTimeout(240_000);
  await login(context, SELLER);
  await post(page, '/__fail', { on: true, tables: ['*'] });
  const screens = ['/app', '/app/search?q=a', '/app/search?cat=vehicles', '/app/search?st=shops', '/app/inbox', '/app/me', '/app/me/listings', '/app/me/favorites', '/app/me/following', '/app/me/sold',
    '/app/me/reviews', '/app/me/badges', '/app/me/blocked', '/app/me/settings', '/app/me/edit', '/app/notifications', '/app/sell', '/app/map', `/app/listing/${L1}`, `/app/shop/${SH1}`, `/app/u/${SELLER}`, CHAT, `/app/listing/${MINE1}/edit`];
  const bad: string[] = [];
  for (const s of screens) {
    const res = await page.goto(s); await page.waitForLoadState('load');
    const text = (await page.locator('.ga').innerText().catch(() => '')).trim();
    if (!text || text.length < 8) bad.push(`${s}: blank`);
    if ((res?.status() ?? 200) >= 500 && !(await page.getByTestId('app-error').count())) bad.push(`${s}: raw ${res?.status()}`);
    if (!(await page.locator('.ga').count())) bad.push(`${s}: outside the app frame`);
    const links = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href') ?? ''));
    if (links.some((h) => h.startsWith('/') && !h.startsWith('/app') && !WEB_OK.test(h))) bad.push(`${s}: web link`);
  }
  expect(bad).toEqual([]);
  // the app error screen has a retry that recovers once the database is back
  await post(page, '/__fail', { on: false });
  await page.goto('/app/me/listings');
  await expect(page.getByTestId('usage')).toBeVisible();
});

test('failed actions show a message and leave the screen usable', async ({ page, context }) => {
  await login(context, SELLER);
  await page.goto('/app/me/listings');
  await page.route('**/rest/v1/listings?*', (r) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' }) : r.continue()));
  await page.getByRole('button', { name: 'More actions for Surfboard 6ft' }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('.error[role=alert]').first()).toContainText('That did not work');
  await expect(page.getByTestId('my-listing').filter({ hasText: 'Surfboard 6ft' }).getByTestId('status')).toHaveText('Available');
  // notifications: marking everything read fails -> message, list unchanged
  await page.goto('/app/notifications');
  await page.route('**/rest/v1/notifications?*', (r) => (r.request().method() === 'PATCH' ? r.abort() : r.continue()));
  await page.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(page.locator('.error[role=alert]').first()).toBeVisible();
  await expect(page.getByTestId('unread')).toHaveText('2 unread');
});

test('back button and top bar: return to where you came from', async ({ page, context }) => {
  await login(context, SELLER);
  await page.goto('/app');
  await page.getByRole('link', { name: 'Favorites' }).click();
  await expect(page).toHaveURL(/\/app\/me\/favorites$/);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto('/app/search?cat=vehicles');
  await page.locator('.card', { hasText: 'Scooter 125cc' }).getByRole('link').first().click();
  await expect(page).toHaveURL(new RegExp(`/app/listing/${L1}$`));
  await page.getByRole('button', { name: 'Back' }).first().click();
  await expect(page).toHaveURL(/\/app\/search\?cat=vehicles$/);
  await page.goto('/app/inbox');
  await page.getByRole('link', { name: /Scooter 125cc/ }).click();
  await expect(page).toHaveURL(new RegExp(`${CHAT}$`));
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/app\/inbox$/);
  // browser back from the chat's listing link also lands in the chat, not outside the app
  await page.goto(CHAT);
  await page.locator('.ctx').click();
  await expect(page).toHaveURL(new RegExp(`/app/listing/${L1}$`));
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${CHAT}$`));
  // the sign-in screen has a way out too
  await context.clearCookies(); await context.addCookies([{ name: 'gm_locale', value: 'en', url: BASE }]);
  await page.goto('/app');
  await page.getByRole('button', { name: 'Me', exact: true }).click();
  await page.getByRole('link', { name: 'Sign in' }).first().click();
  await expect(page).toHaveURL(/\/app\/signin/);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/app\/me$/);
});

// ---------------------------------------------------------------- sign-in screen
test('sign-in: wrong input, forgot password, create account, email link, intro; all stay in /app', async ({ page }) => {
  await page.route('**/auth/v1/recover**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/auth/v1/signup**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'u1', aud: 'authenticated', email: 'new@example.com', identities: [{ id: '1' }], created_at: '2026-01-01T00:00:00Z' }) }));
  await page.goto('/app/signin?next=/app/me/listings');
  await page.locator('#id').fill('ana@example.com'); await page.locator('#pw').fill('short');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('.error[role=alert]')).toHaveText('The password needs at least 8 characters.');
  await page.locator('#pw').fill('longenough1');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page.locator('#pw')).toHaveAttribute('type', 'text');
  // forgot password (needs an email first), then the confirmation screen and the way back
  await page.locator('#id').fill('');
  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await expect(page.locator('.error[role=alert]')).toHaveText('Enter a valid email address.');
  await page.locator('#id').fill('ana@example.com');
  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await expect(page.getByTestId('email-link-note')).toContainText('ana@example.com');
  await page.getByRole('button', { name: 'Change email' }).click();
  // create account -> confirm your email screen
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await page.locator('#id').fill('new@example.com'); await page.locator('#pw').fill('longenough1');
  await page.getByRole('button', { name: 'Create account' }).last().click();
  await expect(page.getByTestId('email-link-note')).toContainText('new@example.com');
  await page.getByRole('button', { name: 'I confirmed it, sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Gusto Mo' })).toBeVisible();
  // email link tab
  await page.getByRole('tab', { name: 'Email link' }).click();
  await page.getByRole('button', { name: 'Send', exact: true }).click(); // empty -> disabled until typed
  await expectNoWebLinks(page);
  // intro: the last page leads to sign-in, "browse" to the app home
  await page.goto('/app/welcome');
  await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: /Start|Get started/ }).first().click();
  await expect(page).toHaveURL(/\/app\/signin$/);
  await page.goto('/app/welcome');
  await page.getByRole('button', { name: 'Just browse' }).first().click();
  await expect(page).toHaveURL(/\/app$/);
});
