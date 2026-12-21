import { test, expect } from '@playwright/test';

test('legal hub links to every policy and each policy renders with the support email', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'en-US' });
  await ctx.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }]);
  const p = await ctx.newPage();
  await p.goto('/legal');
  for (const k of ['terms', 'privacy', 'prohibited', 'community', 'reports', 'disclaimer', 'cookies']) await expect(p.getByTestId(`legal-${k}`)).toBeVisible();
  for (const path of ['/terms', '/privacy', '/prohibited', '/community', '/moderation', '/disclaimer', '/cookies']) {
    const r = await p.goto(path);
    expect(r?.status(), path).toBe(200);
    await expect(p.locator('h2').first()).toBeVisible();
    expect(await p.locator('body').innerText()).not.toContain('{email}');
  }
  await ctx.close();
});
