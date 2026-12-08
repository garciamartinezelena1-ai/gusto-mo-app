import { describe, expect, it } from 'vitest';
import { activeFilterCount, hasAnyCriteria, parseSearch, toSearchParams } from './search';

describe('parseSearch', () => {
  it('drops junk and unknown values', () => {
    const f = parseSearch({ q: '  surf ', cat: 'nope', sub: 'x', min: '-5', max: 'abc', cond: 'broken', town: 'Manila', sort: 'zzz' });
    expect(f).toEqual({ q: 'surf', cat: undefined, sub: undefined, minPesos: undefined, maxPesos: undefined, cond: undefined, town: undefined, sort: 'new' });
    expect(hasAnyCriteria(f)).toBe(true); // q alone is a criterion
  });
  it('keeps valid values and only accepts a subcategory of the chosen category', () => {
    expect(parseSearch({ cat: 'gadgets', sub: 'mobiles' })).toMatchObject({ cat: 'gadgets', sub: 'mobiles' });
    expect(parseSearch({ cat: 'fashion', sub: 'mobiles' }).sub).toBeUndefined();
    expect(parseSearch({ sub: 'mobiles' }).sub).toBeUndefined();
  });
  it('swaps an inverted price range and rejects absurd prices', () => {
    expect(parseSearch({ min: '5000', max: '100' })).toMatchObject({ minPesos: 100, maxPesos: 5000 });
    expect(parseSearch({ max: '99999999999' }).maxPesos).toBeUndefined();
    expect(parseSearch({ min: '0' }).minPesos).toBe(0);
  });
  it('handles repeated params and the URL round-trip', () => {
    const f = parseSearch({ q: ['a', 'b'], cond: 'used', town: 'El Nido', sort: 'low', min: '100' });
    expect(f.q).toBe('a');
    expect(parseSearch(Object.fromEntries(new URLSearchParams(toSearchParams(f))))).toEqual(f);
  });
  it('counts filters', () => {
    expect(activeFilterCount(parseSearch({}))).toBe(0);
    expect(hasAnyCriteria(parseSearch({}))).toBe(false);
    expect(activeFilterCount(parseSearch({ min: '1', max: '9', cond: 'used', sort: 'high' }))).toBe(3);
  });
});
