import { LEVELS, levelFor } from '@/lib/levels';

export type BadgeId = 'ver' | 'first' | 'active' | 'top' | 'ship';
export type BadgeInfo = { id: BadgeId; ok: boolean; soon?: boolean };

/** Achievements computed only from real data: confirmed email, sold items, listings posted and received ratings. */
export function badgesOf(i: { emailConfirmed: boolean; sold: number; listings: number; ratingCount: number; ratingAvg: number }): BadgeInfo[] {
  return [
    { id: 'ver', ok: i.emailConfirmed },
    { id: 'first', ok: i.sold >= 1 },
    { id: 'active', ok: i.listings >= 5 },
    { id: 'top', ok: i.ratingCount >= 3 && i.ratingAvg >= 4.5 },
    { id: 'ship', ok: false, soon: true }, // delivery is "coming soon"
  ];
}

/** Progress inside the current level (0-100) and what is left, from the real sold count. */
export function levelProgress(sold: number) {
  const lv = levelFor(sold);
  const cur = LEVELS[lv.level - 1].min;
  const next = LEVELS[lv.level]?.min;
  const percent = next === undefined ? 100 : Math.round(((Math.max(0, sold) - cur) / (next - cur)) * 100);
  return { ...lv, percent, nextKey: next === undefined ? null : LEVELS[lv.level].key };
}
