import { expect, test } from '@playwright/test';
const BASE = 'http://localhost:3100';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => 'base64-' + b64({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
const PAGES = ['/listing/f1000000-0000-0000-0000-000000000001', '/sell', '/me/edit', '/me/blocked', '/help','/', '/search', '/me', '/me/listings', '/me/favorites', '/sell', '/chat', '/notifications', '/plans', '/privacy', '/terms', '/u/a0000000-0000-0000-0000-00000000000a'];
test('no horizontal overflow on phones', async ({ browser }) => {
  for (const w of [360, 390]) {
    const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true });
    await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie('a0000000-0000-0000-0000-00000000000a'), url: BASE }, { name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
    const p = await ctx.newPage();
    for (const path of PAGES) {
      await p.goto(path); await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const vw = document.documentElement.clientWidth; const bad: string[] = [];
        document.querySelectorAll('body *').forEach((e) => { const b = e.getBoundingClientRect(); if (b.width > 0 && (b.right > vw + 1 || b.left < -1)) { let a: Element | null = e, inScroller = false; if (getComputedStyle(e).position === 'fixed') bad.push('FIXED ' + e.className); while ((a = a.parentElement)) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { inScroller = true; break; } } if (!inScroller) bad.push(`${e.tagName}.${(e as HTMLElement).className}`.slice(0, 70) + ` r=${Math.round(b.right)}`); } });
        return { vw, sw: document.documentElement.scrollWidth, bad: bad.slice(0, 5) };
      });
      expect(r.sw, `${w}px ${path} scrolls sideways: ${r.bad.join(' | ')}`).toBeLessThanOrEqual(r.vw);
    }
  }
});
