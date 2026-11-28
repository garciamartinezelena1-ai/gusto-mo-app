import { describe, expect, it } from 'vitest';
import { parseIdentifier } from './identifier';

describe('parseIdentifier', () => {
  it('detects and lowercases emails', () => expect(parseIdentifier(' Ana@Example.com ')).toEqual({ kind: 'email', value: 'ana@example.com' }));
  it('rejects malformed emails', () => expect(parseIdentifier('ana@')).toEqual({ kind: 'invalid' }));
  it.each(['0917 123 4567', '917-123-4567', '639171234567', '+63 917 123 4567'])('normalises PH mobile %s', (v) =>
    expect(parseIdentifier(v)).toEqual({ kind: 'phone', value: '+639171234567' }));
  it('accepts explicit international numbers (foreigners)', () => expect(parseIdentifier('+44 7700 900123')).toEqual({ kind: 'phone', value: '+447700900123' }));
  it('rejects bare foreign numbers and junk', () => {
    expect(parseIdentifier('07700900123')).toEqual({ kind: 'invalid' });
    expect(parseIdentifier('hello')).toEqual({ kind: 'invalid' });
    expect(parseIdentifier('')).toEqual({ kind: 'invalid' });
  });
});
