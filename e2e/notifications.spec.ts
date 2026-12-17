import { expect, test } from '@playwright/test';

const BASE = 'http://localhost:3100';
const API = 'http://127.0.0.1:54321';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => 'base64-' + b64({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });

test('notifications: unread count, open marks read and follows, unsafe links are not followed, mark all', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 } });
  await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(SELLER), url: BASE }, { name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
  const p = await ctx.newPage();
  await p.request.post(`${API}/__reset`);

  await p.goto('/me');
  await expect(p.getByTestId('me-unread')).toHaveText('2');
  await p.locator('.dnav').getByRole('link', { name: /Notifications/ }).click();
  await expect(p.getByTestId('unread')).toHaveText('2 unread');
  await expect(p.getByTestId('notif')).toHaveCount(3);

  // an external link in a notification is never followed, but it is marked as read
  await p.getByTestId('notif').filter({ hasText: 'New message' }).click();
  await expect(p.getByTestId('unread')).toHaveText('1 unread');
  await expect(p).toHaveURL(/\/notifications$/);

  // an internal link is followed
  await p.getByTestId('notif').filter({ hasText: 'New offer' }).click();
  await expect(p).toHaveURL(/\/chat\/2222/);

  // mark all
  await p.request.post(`${API}/__reset`);
  await p.goto('/notifications');
  await expect(p.getByTestId('unread')).toHaveText('2 unread');
  await p.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(p.getByTestId('unread')).toHaveText('All caught up');
  const st = await (await p.request.get(`${API}/__state`)).json();
  expect(st.notifs.every((n: { read_at: string | null }) => n.read_at)).toBe(true);
  await ctx.close();
});
