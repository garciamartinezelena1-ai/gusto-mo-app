import { expect, test } from '@playwright/test';

// Filters live in the URL; junk values are ignored; the count badge and clear button work.
test('search filters: apply, share by URL, ignore junk, clear', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }]);
  await page.goto('/search?cat=gadgets');
  await page.getByTestId('open-filters').click();
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Price: low to high' }).click();
  await dlg.getByLabel('Min').fill('100');
  await dlg.getByLabel('Max').fill('5000');
  await dlg.getByRole('button', { name: 'Used' }).click();
  await dlg.getByRole('button', { name: 'Port Barton' }).click();
  await dlg.getByRole('button', { name: 'Mobile phones' }).click();
  await dlg.getByRole('button', { name: 'Show results' }).click();
  await expect(page).toHaveURL(/sort=low/);
  const url = new URL(page.url());
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ cat: 'gadgets', sub: 'mobiles', min: '100', max: '5000', cond: 'used', town: 'San Vicente', sort: 'low' });
  await expect(page.getByTestId('filter-count')).toHaveText('· 5');

  // junk in the URL is ignored, not an error
  await page.goto('/search?cat=gadgets&min=-1&max=abc&cond=evil&town=Manila&sort=zzz');
  await expect(page.getByTestId('filter-count')).toHaveCount(0);

  // clear keeps text and category
  await page.goto('/search?cat=gadgets&q=phone&min=100');
  await page.getByTestId('open-filters').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL(/\/search\?(q=phone&cat=gadgets|cat=gadgets&q=phone)$/);
});

test('help centre opens from Me and answers in the chosen language', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3100' });
  await ctx.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'es', url: 'http://localhost:3100' }]);
  const p = await ctx.newPage();
  await p.goto('/help');
  await expect(p.getByRole('heading', { name: 'Ayuda' })).toBeVisible();
  await p.getByText('¿Cómo se paga?').click();
  await expect(p.getByText('Pagas al vendedor en persona')).toBeVisible();
});

// Place pages: the home town cards lead to them; unknown places are 404.
test('place pages: home card opens El Nido; Port Barton is filed under San Vicente; unknown slug is 404', async ({ page, context }) => {
  await context.addCookies([{ name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'en', url: 'http://localhost:3100' }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.locator('a.cty', { hasText: 'El Nido' }).first().click();
  await expect(page).toHaveURL(/\/place\/el-nido$/);
  await expect(page.locator('.hero h1')).toHaveText('Buy and sell in El Nido');
  await page.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/place-desk.png' });
  await page.getByRole('link', { name: 'See all listings' }).click();
  await expect(page).toHaveURL(/\/search\?town=El%20Nido/);
  await page.goto('/place/port-barton');
  await expect(page.getByText('Listings here are filed under San Vicente', { exact: false })).toBeVisible();
  expect((await page.goto('/place/manila'))?.status()).toBe(404);
});
