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

test('sign-in auto-detects phone/email, rejects junk, and reaches the code step (OTP endpoint mocked)', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/auth/v1/otp**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.goto('/signin');
  await page.getByLabel('Mobile number o email').fill('hello');
  await page.getByRole('button', { name: 'Ipadala', exact: true }).click();
  await expect(page.locator('p.error')).toContainText('Hindi valid');
  await page.getByLabel('Mobile number o email').fill('0917 123 4567');
  await page.getByRole('button', { name: 'Ipadala', exact: true }).click();
  await expect(page.getByText('Pinadala sa +639171234567')).toBeVisible();
  await expect(page.getByLabel('Digit 6')).toBeVisible();
  // email: a sign-in link is sent, so there are no code boxes
  await page.getByRole('button', { name: 'Palitan ang number/email' }).click();
  await page.getByLabel('Mobile number o email').fill('ana@example.com');
  await page.getByRole('button', { name: 'Ipadala', exact: true }).click();
  await expect(page.getByTestId('email-link-note')).toContainText('ana@example.com');
  await expect(page.getByLabel('Digit 1')).toHaveCount(0);
});

test('Profile has a back button; language switches to English', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  await page.goto('/me');
  await expect(page.getByRole('button', { name: 'Bumalik' })).toBeVisible();
  await page.getByRole('button', { name: /Wika ng app/ }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByText('Sign in to see your profile')).toBeVisible();
  await page.goto('/search');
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
