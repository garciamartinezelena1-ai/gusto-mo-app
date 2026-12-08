import { describe, expect, it } from 'vitest';
import { canUseSharedCache, hasSessionCookie } from './cache-policy';

describe('hasSessionCookie', () => {
  it('detects a Supabase session cookie, plain or chunked', () => {
    expect(hasSessionCookie(['gm_locale', 'sb-abcd-auth-token'])).toBe(true);
    expect(hasSessionCookie(['sb-abcd-auth-token.0', 'sb-abcd-auth-token.1'])).toBe(true);
  });
  it('ignores unrelated cookies and the PKCE verifier', () => {
    expect(hasSessionCookie(['gm_locale', 'gm_intro'])).toBe(false);
    expect(hasSessionCookie(['sb-abcd-auth-token-code-verifier'])).toBe(false);
    expect(hasSessionCookie([])).toBe(false);
  });
});

describe('canUseSharedCache', () => {
  it('caches the anonymous feed and category pages', () => {
    expect(canUseSharedCache({ signedIn: false })).toBe(true);
    expect(canUseSharedCache({ signedIn: false, q: '' })).toBe(true);
    expect(canUseSharedCache({ signedIn: false, filtered: true })).toBe(false);
  });
  it('never caches for signed-in visitors (blocked sellers must stay hidden)', () => {
    expect(canUseSharedCache({ signedIn: true })).toBe(false);
  });
  it('never caches free-text searches', () => {
    expect(canUseSharedCache({ signedIn: false, q: 'surfboard' })).toBe(false);
  });
});
