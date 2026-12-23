import { expect, test } from '@playwright/test';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
test('sign out clears the session cookie and returns home', async ({ browser }) => {
  const sub = 'b0000000-0000-0000-0000-00000000000b';
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  const val = 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3100', viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: val, url: 'http://localhost:3100' }, { name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'es', url: 'http://localhost:3100' }]);
  const p = await ctx.newPage(); await p.goto('/me');
  await p.getByRole('button', { name: 'Cerrar sesión' }).click();
  await p.waitForURL('**/');
  const names = (await ctx.cookies()).map((c) => c.name);
  expect(names.some((n) => n.startsWith('sb-127-auth-token'))).toBe(false);
});

test('sign out from the avatar menu in the header', async ({ browser }) => {
  const sub = 'b0000000-0000-0000-0000-00000000000b';
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`;
  const val = 'base64-' + b64({ access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
  const ctx = await browser.newContext({ baseURL: 'http://localhost:3100', viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: val, url: 'http://localhost:3100' }, { name: 'gm_intro', value: '1', url: 'http://localhost:3100' }, { name: 'gm_locale', value: 'es', url: 'http://localhost:3100' }]);
  const p = await ctx.newPage(); await p.goto('/');
  await p.locator('.hmenu').click();
  await p.screenshot({ path: '/tmp/claude-0/-home-user/b6d96f2a-6efa-5c79-819f-27acb896ef71/scratchpad/menu.png', clip: { x: 0, y: 0, width: 390, height: 420 } });
  await p.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await p.waitForURL('**/');
  await expect.poll(async () => (await ctx.cookies()).some((c) => c.name.startsWith('sb-127-auth-token'))).toBe(false);
});
