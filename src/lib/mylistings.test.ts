import { describe, expect, it } from 'vitest';
import { actionsFor, groupListings, tabOf, usage, wasPrice, type MyListing } from './mylistings';

const L = (id: string, status: string, created: string): MyListing => ({ id, title: id, price_centavos: 1000, previous_price_centavos: null, status, created_at: created, category_id: 'other', photo: null });

describe('tabs', () => {
  it('maps statuses to tabs and hides removed ones', () => {
    expect(tabOf('available')).toBe('active'); expect(tabOf('reserved')).toBe('active');
    expect(tabOf('paused')).toBe('paused'); expect(tabOf('sold')).toBe('sold'); expect(tabOf('removed')).toBeNull();
  });
  it('groups newest first and drops removed', () => {
    const g = groupListings([L('a', 'available', '2026-01-01'), L('b', 'reserved', '2026-01-03'), L('c', 'paused', '2026-01-02'), L('d', 'sold', '2026-01-01'), L('e', 'removed', '2026-01-09')]);
    expect(g.active.map((x) => x.id)).toEqual(['b', 'a']);
    expect(g.paused.map((x) => x.id)).toEqual(['c']);
    expect(g.sold.map((x) => x.id)).toEqual(['d']);
  });
});

describe('actionsFor', () => {
  it('lets owners manage live listings', () => {
    expect(actionsFor('available')).toEqual(['edit', 'reserve', 'pause', 'sold', 'remove']);
    expect(actionsFor('reserved')).toContain('unreserve');
    expect(actionsFor('paused')).toEqual(['edit', 'resume', 'remove']);
  });
  it('closes sold and removed listings', () => {
    expect(actionsFor('sold')).toEqual([]); expect(actionsFor('removed')).toEqual([]);
  });
});

describe('usage and wasPrice', () => {
  it('flags the limit', () => {
    expect(usage(6, 7)).toMatchObject({ atLimit: false, percent: 86 });
    expect(usage(7, 7)).toMatchObject({ atLimit: true, percent: 100 });
    expect(usage(9, 7).percent).toBe(100);
  });
  it('shows a was-price only when it is higher', () => {
    expect(wasPrice({ price_centavos: 800000, previous_price_centavos: 950000 })).toBe(950000);
    expect(wasPrice({ price_centavos: 800000, previous_price_centavos: null })).toBeNull();
    expect(wasPrice({ price_centavos: 800000, previous_price_centavos: 700000 })).toBeNull();
  });
});
