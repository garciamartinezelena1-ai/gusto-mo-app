import { expect, test } from '@playwright/test';

// These run against a production build with NO real backend. Supabase network calls are mocked where noted.
test('first visit shows the 3-slide intro, dots + back work, Browse leads home', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bili at benta');
  await page.getByRole('button', { name: 'Sunod' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Mag-post');
  await page.getByRole('button', { name: 'Bumalik' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bili at benta');
  await page.getByRole('button', { name: 'Pumunta sa slide 3' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chat, meetup');
  await page.getByRole('button', { name: 'Browse muna' }).click();
  await expect(page).toHaveURL(/localhost:3100\/$/);
});

test('sign-in is email only: junk and phone numbers are rejected, an email gets a sign-in link', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto('/signin');
  await page.getByRole('tab', { name: 'Link sa email' }).click();
  await page.getByLabel('Email', { exact: true }).fill('hello');
  await page.getByRole('button', { name: 'Ipadala', exact: true }).click();
  await expect(page.locator('p.error')).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('0917 123 4567');
  await page.getByRole('button', { name: 'Ipadala', exact: true }).click();
  await expect(page.locator('p.error')).toBeVisible();
  await expect(page.getByLabel('Digit 1')).toHaveCount(0);
  await page.getByLabel('Email', { exact: true }).fill('ana@example.com');
  await page.getByRole('button', { name: 'Ipadala', exact: true }).click();
  await expect(page.getByTestId('email-link-note')).toContainText('ana@example.com');
  await expect(page.getByLabel('Digit 1')).toHaveCount(0);
});

test('Profile: language switches to English', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/me');
  await page.getByRole('button', { name: /Wika ng app/ }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('Sign in to see your profile')).toBeVisible();
  await page.goto('/search');
  await page.getByRole('button', { name: 'Filters' }).click();
  await expect(page.getByRole('complementary').getByRole('button', { name: 'Gadgets' })).toBeVisible();
});

test('no emoji characters on key screens', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  for (const path of ['/', '/search', '/me', '/signin', '/welcome']) {
    await page.goto(path);
    const text = await page.locator('body').innerText();
    expect(/\p{Extended_Pictographic}/u.test(text), path).toBe(false);
  }
});

test('unknown address shows the friendly not-found page in the visitor language', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }]);
  const res = await page.goto('/this-page-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to Home' }).click();
  await expect(page).toHaveURL(/localhost:3100\/$/);
});

test('health endpoint answers ok when the database responds, without leaking details', async ({ request }) => {
  // (The 503 case when the database is unreachable was verified separately: see docs/OPERACION.md.)
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  expect(res.headers()['cache-control']).toContain('no-store');
});

test('sign-in: email + password mode shows validation and a clear wrong-login message', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/auth/v1/token**', (r) => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials', message: 'Invalid login credentials' }) }));
  await page.goto('/signin');
  await expect(page.getByRole('tab', { name: 'Email at password' })).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('Email', { exact: true }).fill('ana@example.com');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Mag-sign in', exact: true }).click();
  await expect(page.locator('p.error')).toContainText('8 character');
  await page.getByLabel('Password').fill('longenough1');
  await page.getByRole('button', { name: 'Mag-sign in', exact: true }).click();
  await expect(page.locator('p.error')).toContainText('Mali ang email o password');
});

test('home: categories section links to the category page; header has no category bar or duplicate search; /categories lists all', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/');
  await expect(page.locator('.catbar')).toHaveCount(0);
  await expect(page.locator('header.hdr form[role="search"]')).toHaveCount(0);
  const sec = page.locator('#categories');
  await expect(sec.locator('a.catc')).toHaveCount(14);
  await sec.locator('a.catc').first().click();
  await expect(page).toHaveURL(/\/search\?cat=gadgets/);
  await page.goto('/categories');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.catgrid a.catc')).toHaveCount(14);
  await expect(page.locator('header.hdr form[role="search"]')).toHaveCount(1);
});

test('header hides when scrolling down and comes back when scrolling up', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/');
  await page.mouse.wheel(0, 900); await page.waitForTimeout(500);
  await expect(page.locator('header.hdr')).toHaveClass(/hdr-hide/);
  await page.mouse.wheel(0, -300); await page.waitForTimeout(500);
  await expect(page.locator('header.hdr')).not.toHaveClass(/hdr-hide/);
});

test('map page: list on the left follows the zoom; the town pill in the header opens it', async ({ page, context }) => {
  test.setTimeout(90_000);
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.getByRole('link', { name: /town|El Nido/i }).first().click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Map' })).toBeVisible();
  const items = page.locator('.mapx-item');
  const all = await items.count();
  expect(all).toBeGreaterThan(0);
  await page.getByRole('button', { name: /^El Nido: / }).dispatchEvent('click'); // zoom in on El Nido
  await expect(page.locator('.mapx-towns button.on')).toContainText('El Nido');
  expect(await items.count()).toBeLessThanOrEqual(all);
  await page.getByRole('button', { name: 'Show the whole area' }).dispatchEvent('click');
  await expect(items).toHaveCount(all);
  await page.getByRole('button', { name: 'Zoom in' }).dispatchEvent('click');
  await expect(page.locator('.mapx-head p')).toContainText('product');
  await page.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/mapx-d.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map'); await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/mapx-m.png' });
});

test('sign-in page: one logo only, and "Create account" is a clear separate screen with a password hint', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/signin');
  await expect(page.locator('main .wordmark, main a[aria-label*="Gusto"]').first()).toHaveCount(0);
  await page.getByRole('button', { name: 'Gumawa ng account', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gumawa ng account');
  await page.getByLabel('Email', { exact: true }).fill('ana@example.com');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Gumawa ng account', exact: true }).click();
  await expect(page.locator('p.error')).toContainText('8 character');
});

test('create account: new email shows the confirm screen with resend and "I confirmed"; an existing email says so', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  let existing = false;
  await page.route('**/auth/v1/signup**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'u1', aud: 'authenticated', email: 'ana@example.com', identities: existing ? [] : [{ id: 'i1' }], user_metadata: {}, app_metadata: {}, created_at: new Date().toISOString() }) }));
  await page.goto('/signin');
  await page.getByRole('button', { name: 'Gumawa ng account', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill('ana@example.com');
  await page.getByLabel('Password').fill('longenough1');
  await page.getByRole('button', { name: 'Gumawa ng account', exact: true }).click();
  await expect(page.getByTestId('email-link-note')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Na-confirm ko na, mag-sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Reenviar|Ulit|Ipadala ulit|ulit/i }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Na-confirm ko na, mag-sign in' }).click();
  existing = true;
  await page.getByRole('button', { name: 'Gumawa ng account', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill('ana@example.com');
  await page.getByLabel('Password').fill('longenough1');
  await page.getByRole('button', { name: 'Gumawa ng account', exact: true }).click();
  await expect(page.locator('p.error')).toContainText('May account na');
});
