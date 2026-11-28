// Seller levels count SOLD items only. Mirrors the brief: 0 / 1 / 3 / 5 / 10 / 25 / 50.
export const LEVELS = [
  { key: 'new', min: 0 }, { key: 'first_sale', min: 1 }, { key: 'active', min: 3 }, { key: 'hot', min: 5 },
  { key: 'pro', min: 10 }, { key: 'gusto_mo_seller', min: 25 }, { key: 'top_seller', min: 50 },
] as const;
export type LevelKey = (typeof LEVELS)[number]['key'];

export function levelFor(soldCount: number) {
  const sold = Math.max(0, Math.floor(soldCount));
  let idx = 0;
  LEVELS.forEach((l, i) => { if (sold >= l.min) idx = i; });
  const next = LEVELS[idx + 1];
  return { level: idx + 1, key: LEVELS[idx].key as LevelKey, soldToNext: next ? next.min - sold : 0, isMax: !next };
}
