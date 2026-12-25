import { expect, test } from '@playwright/test';

// /app on small phones and big fonts: nothing scrolls sideways, every button has a name, tap targets are big enough, every screen sets its page title.
const BASE = process.env.APP_BASE ?? 'http://localhost:3100';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cookie = (sub: string) => 'base64-' + b64({ access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, exp: 4102444800, role: 'authenticated' })}.sig`, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { id: sub, aud: 'authenticated' } });
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const L1 = 'f1000000-0000-0000-0000-000000000001';
const PAGES = [
  '/app', '/app/search', '/app/search?q=scooter', `/app/listing/${L1}`, `/app/listing/${L1}/edit`, '/app/sell', '/app/inbox', '/app/chat/22222222-2222-2222-2222-222222222222',
  '/app/me', '/app/me/edit', '/app/me/settings', '/app/me/listings', '/app/me/favorites', '/app/me/following', '/app/me/reviews', '/app/me/sold', '/app/me/badges',
  '/app/me/blocked', '/app/me/help', '/app/me/password', '/app/notifications', '/app/map', '/app/delivery', '/app/signin', '/app/setup', '/app/welcome',
  `/app/u/${SELLER}`, '/app/shop/new',
];
const TITLED = PAGES.filter((p) => !['/app', '/app/welcome', '/app/signin', '/app/setup'].includes(p));

const scan = () => {
  const vw = document.documentElement.clientWidth;
  const bad: string[] = []; const small: string[] = []; const nameless: string[] = [];
  const visible = (e: Element) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  document.querySelectorAll('body *').forEach((e) => {
    const b = e.getBoundingClientRect();
    if (b.width > 0 && (b.right > vw + 1 || b.left < -1)) {
      let a: Element | null = e; let inScroller = false;
      while ((a = a.parentElement)) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { inScroller = true; break; } }
      if (!inScroller) bad.push(`${e.tagName}.${String((e as HTMLElement).className).slice(0, 40)} r=${Math.round(b.right)}`);
    }
  });
  document.querySelectorAll('button, a[href], [role="button"], [role="tab"]').forEach((e) => {
    if (!visible(e)) return;
    const b = e.getBoundingClientRect();
    const name = (e.getAttribute('aria-label') ?? '') + (e.textContent ?? '').trim() + (e.querySelector('img[alt]:not([alt=""])') ? 'x' : '') + (e.getAttribute('title') ?? '');
    if (!name.trim()) nameless.push(`${e.tagName}.${String((e as HTMLElement).className).slice(0, 30)}`);
    if (b.height < 43.5 && !(e as HTMLElement).closest('.chip,.sell-x,[data-small-ok]') && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline')) small.push(`${e.tagName}.${String((e as HTMLElement).className).slice(0, 30)}"${(e.textContent ?? '').trim().slice(0, 18)}" h=${Math.round(b.height)}`);
  });
  document.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea').forEach((e) => {
    if (!visible(e)) return;
    const el = e as HTMLInputElement;
    if (!el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')) nameless.push(`${e.tagName}#${el.id || el.name} (no label)`);
  });
  return { vw, sw: document.documentElement.scrollWidth, bad: bad.slice(0, 5), small: small.slice(0, 8), nameless: nameless.slice(0, 8), title: document.title, lang: document.documentElement.lang };
};

test('app: no sideways scroll on 320-430px phones, big fonts, names and titles', async ({ browser }) => {
  test.setTimeout(600_000);
  for (const w of [320, 360, 390, 430]) {
    const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true });
    await ctx.addCookies([{ name: 'sb-127-auth-token', value: cookie(SELLER), url: BASE }, { name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
    const p = await ctx.newPage();
    for (const big of [false, true]) {
      for (const path of PAGES) {
        if (big && w !== 320) continue;
        await p.goto(path, { waitUntil: 'load' });
        await p.waitForTimeout(350);
        if (big) await p.addStyleTag({ content: 'html{font-size:150% !important} .ga *{ }' });
        const r = await p.evaluate(scan);
        const where = `${w}px${big ? ' big-font' : ''} ${path}`;
        expect(r.sw, `${where} scrolls sideways: ${r.bad.join(' | ')}`).toBeLessThanOrEqual(r.vw);
        if (big) continue;
        expect(r.nameless, `${where} unnamed controls`).toEqual([]);
        expect(r.lang).toBe('en');
        if (w === 390) {
          if (TITLED.includes(path)) expect(r.title, `${where} title`).not.toBe('Gusto Mo');
          if (process.env.AUDIT) console.log(`${path} | ${r.title} | small: ${r.small.join(' ; ')}`);
          else expect(r.small, `${where} small tap targets`).toEqual([]);
        }
      }
    }
    await ctx.close();
  }
});

test('app: signed-out screens fit small phones too and have a title', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const w of [320, 390]) {
    const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true });
    await ctx.addCookies([{ name: 'gm_intro', value: '1', url: BASE }, { name: 'gm_locale', value: 'en', url: BASE }]);
    const p = await ctx.newPage();
    for (const path of ['/app/signin', '/app/signin?error=1', '/app/sell', '/app/inbox', '/app/me', '/app/notifications', '/app/welcome', `/app/listing/${L1}`]) {
      await p.goto(path, { waitUntil: 'load' }); await p.waitForTimeout(350);
      const r = await p.evaluate(scan);
      expect(r.sw, `${w}px ${path} scrolls sideways: ${r.bad.join(' | ')}`).toBeLessThanOrEqual(r.vw);
      expect(r.nameless, `${w}px ${path} unnamed controls`).toEqual([]);
      expect(r.lang).toBe('en');
    }
    await p.goto('/app/signin', { waitUntil: 'load' });
    expect(await p.title()).toMatch(/Sign in/);
    await ctx.close();
  }
});
