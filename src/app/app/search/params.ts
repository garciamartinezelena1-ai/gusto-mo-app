import cats from '@/data/categories.json';
import { CONDITIONS, SORTS, TOWNS, MAX_PESOS } from '@/lib/search';

export const TABS = ['products', 'shops', 'cats'] as const;
export const TYPES = ['ind', 'biz'] as const;
export const PRICE_CAPS = [500, 1000, 5000, 20000] as const;

export type SP = {
  q?: string; cat?: string; sub?: string; sort: (typeof SORTS)[number]; max?: number; cond?: (typeof CONDITIONS)[number];
  town?: (typeof TOWNS)[number]; bar?: string; type?: (typeof TYPES)[number]; pick?: boolean; deliv?: boolean; st: (typeof TABS)[number];
};
type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseSP(raw: Raw): SP {
  const q = one(raw.q)?.trim().slice(0, 60) || undefined;
  const cat = cats.find((c) => c.id === one(raw.cat));
  const sub = cat && (cat.subs as string[]).includes(one(raw.sub) ?? '') ? one(raw.sub) : undefined;
  const mx = one(raw.max);
  const max = mx && /^\d{1,8}$/.test(mx) && Number(mx) > 0 && Number(mx) <= MAX_PESOS ? Number(mx) : undefined;
  const bar = one(raw.bar)?.trim().slice(0, 60) || undefined;
  return {
    q, cat: cat?.id, sub, max, bar,
    sort: SORTS.find((c) => c === one(raw.sort)) ?? 'new',
    cond: CONDITIONS.find((c) => c === one(raw.cond)),
    town: TOWNS.find((c) => c === one(raw.town)),
    type: TYPES.find((c) => c === one(raw.type)),
    pick: one(raw.pick) === '1', deliv: one(raw.deliv) === '1',
    st: TABS.find((c) => c === one(raw.st)) ?? 'products',
  };
}

export function toQS(sp: Partial<SP>, extra?: Record<string, string>): string {
  const p = new URLSearchParams();
  if (sp.q) p.set('q', sp.q);
  if (sp.cat) p.set('cat', sp.cat);
  if (sp.sub) p.set('sub', sp.sub);
  if (sp.sort && sp.sort !== 'new') p.set('sort', sp.sort);
  if (sp.max) p.set('max', String(sp.max));
  if (sp.cond) p.set('cond', sp.cond);
  if (sp.town) p.set('town', sp.town);
  if (sp.bar) p.set('bar', sp.bar);
  if (sp.type) p.set('type', sp.type);
  if (sp.pick) p.set('pick', '1');
  if (sp.deliv) p.set('deliv', '1');
  if (sp.st && sp.st !== 'products') p.set('st', sp.st);
  for (const [k, v] of Object.entries(extra ?? {})) p.set(k, v);
  return p.toString();
}

/** Filters of the sheet (everything except the text, the category and the tab). */
export const filterCount = (sp: SP) => [sp.max, sp.cond, sp.town, sp.bar, sp.type, sp.pick, sp.deliv, sp.sort !== 'new' ? sp.sort : undefined].filter(Boolean).length;
export const href = (sp: Partial<SP>, extra?: Record<string, string>) => { const q = toQS(sp, extra); return q ? `/app/search?${q}` : '/app/search'; };
