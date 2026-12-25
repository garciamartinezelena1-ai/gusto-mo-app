import { test, expect } from '@playwright/test';

test('Google return for the installed app hands only a clean code to the app', async ({ request }) => {
  const ok = await request.get('/auth/callback?native=1&code=abc12345-def_67.8');
  expect(ok.status()).toBe(200);
  const body = await ok.text();
  expect(body).toContain('com.gustomoph.app://auth/callback?code=abc12345-def_67.8');
  const bad = await (await request.get('/auth/callback?native=1&code=%22%3E%3Cscript%3Ealert(1)%3C/script%3E')).text();
  expect(bad).not.toContain('<script>alert');
  expect(bad).toContain('com.gustomoph.app://auth/callback?error=1');
});
