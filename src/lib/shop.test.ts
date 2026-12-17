import { describe, expect, it } from 'vitest';
import { cleanShopText, isUuid, validShopName } from './shop';

describe('shop helpers', () => {
  it('validates names by trimmed length', () => {
    expect(validShopName(' a ')).toBe(false);
    expect(validShopName('Surf Shack')).toBe(true);
    expect(validShopName('x'.repeat(61))).toBe(false);
  });
  it('cleans text: trims, caps, empty -> null', () => {
    expect(cleanShopText('   ', 10)).toBeNull();
    expect(cleanShopText('  hola  ', 10)).toBe('hola');
    expect(cleanShopText('abcdefghij', 4)).toBe('abcd');
  });
  it('recognises uuids only', () => {
    expect(isUuid('11111111-1111-1111-1111-111111111111')).toBe(true);
    expect(isUuid('../etc/passwd')).toBe(false);
  });
});
