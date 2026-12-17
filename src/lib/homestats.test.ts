import { describe, expect, it } from 'vitest';
import { tally } from './homestats';

describe('tally', () => {
  it('counts per category and per town from real rows', () => {
    const s = tally([
      { category_id: 'food', town: { name: 'El Nido' } }, { category_id: 'food', town: { name: 'San Vicente' } },
      { category_id: 'home', town: { name: 'El Nido' } }, { category_id: 'home', town: null },
    ]);
    expect(s.total).toBe(4);
    expect(s.byCategory).toEqual({ food: 2, home: 2 });
    expect(s.byTown).toEqual({ 'El Nido': 2, 'San Vicente': 1 });
  });
  it('is empty for no rows', () => expect(tally([])).toEqual({ byCategory: {}, byTown: {}, total: 0 }));
});
