import { describe, expect, it } from 'vitest';
import { levelFor } from './levels';

describe('levelFor', () => {
  it.each([[0, 'new', 1], [1, 'first_sale', 2], [2, 'first_sale', 2], [3, 'active', 3], [5, 'hot', 4], [10, 'pro', 5], [25, 'gusto_mo_seller', 6], [50, 'top_seller', 7], [400, 'top_seller', 7]])(
    '%i sold -> %s', (n, key, level) => expect(levelFor(n)).toMatchObject({ key, level }));
  it('reports remaining sales', () => expect(levelFor(7).soldToNext).toBe(3));
  it('clamps bad input', () => expect(levelFor(-4).key).toBe('new'));
});
