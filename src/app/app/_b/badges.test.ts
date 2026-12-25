import { describe, expect, it } from 'vitest';
import { badgesOf, levelProgress } from './badges';

describe('badges and level progress', () => {
  it('earns badges only from real numbers', () => {
    const none = badgesOf({ emailConfirmed: false, sold: 0, listings: 0, ratingCount: 0, ratingAvg: 0 });
    expect(none.filter((b) => b.ok)).toHaveLength(0);
    const all = badgesOf({ emailConfirmed: true, sold: 2, listings: 5, ratingCount: 3, ratingAvg: 4.6 });
    expect(all.filter((b) => b.ok).map((b) => b.id)).toEqual(['ver', 'first', 'active', 'top']);
    expect(all.find((b) => b.id === 'ship')?.soon).toBe(true);
  });
  it('needs 3 ratings of 4.5 or more for top rated', () => {
    expect(badgesOf({ emailConfirmed: false, sold: 0, listings: 0, ratingCount: 2, ratingAvg: 5 }).find((b) => b.id === 'top')?.ok).toBe(false);
    expect(badgesOf({ emailConfirmed: false, sold: 0, listings: 0, ratingCount: 3, ratingAvg: 4.4 }).find((b) => b.id === 'top')?.ok).toBe(false);
  });
  it('level progress runs from the current level to the next one', () => {
    expect(levelProgress(0)).toMatchObject({ level: 1, percent: 0, soldToNext: 1, nextKey: 'first_sale' });
    expect(levelProgress(4)).toMatchObject({ level: 3, percent: 50, nextKey: 'hot' });
    expect(levelProgress(80)).toMatchObject({ isMax: true, percent: 100, nextKey: null });
  });
});
