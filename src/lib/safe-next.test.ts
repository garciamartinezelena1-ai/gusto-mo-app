import { describe, expect, it } from 'vitest';
import { safeNext } from './safe-next';
describe('safeNext', () => {
  it('keeps same-site paths', () => { expect(safeNext('/me/password')).toBe('/me/password'); expect(safeNext('/search?cat=food')).toBe('/search?cat=food'); });
  it('rejects external and tricky targets', () => {
    for (const x of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '', null, undefined, '/a\nb']) expect(safeNext(x as string)).toBe('/');
  });
  it('uses the fallback', () => { expect(safeNext('http://x', '/home')).toBe('/home'); });
});
