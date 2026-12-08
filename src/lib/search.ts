// Search filters travel in the URL (shareable, back button works). Everything is sanitised here, once.
import cats from '@/data/categories.json';

export const SORTS = ['new', 'low', 'high'] as const;
export const CONDITIONS = ['brand_new', 'like_new', 'used'] as const;
export const TOWNS = ['El Nido', 'San Vicente'] as const; // launch area (Port Barton is in San Vicente)
export const MAX_PESOS = 10_000_000;

export type SearchFilters = {
  q?: string; cat?: string; sub?: string; minPesos?: number; maxPesos?: number;
  cond?: (typeof CONDITIONS)[number]; town?: (typeof TOWNS)[number]; sort: (typeof SORTS)[number];
};
type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const pesos = (v: string | undefined) => {
  if (!v || !/^\d{1,8}(\.\d{1,2})?$/.test(v)) return undefined;
  const n = Number(v);
  return n >= 0 && n <= MAX_PESOS ? n : undefined;
};

export function parseSearch(raw: Raw): SearchFilters {
  const q = one(raw.q)?.trim().slice(0, 60) || undefined;
  const cat = cats.find((c) => c.id === one(raw.cat));
  const sub = cat && (cat.subs as string[]).includes(one(raw.sub) ?? '') ? one(raw.sub) : undefined;
  let minPesos = pesos(one(raw.min)); let maxPesos = pesos(one(raw.max));
  if (minPesos !== undefined && maxPesos !== undefined && minPesos > maxPesos) [minPesos, maxPesos] = [maxPesos, minPesos];
  const cond = CONDITIONS.find((c) => c === one(raw.cond));
  const town = TOWNS.find((c) => c === one(raw.town));
  const sort = SORTS.find((c) => c === one(raw.sort)) ?? 'new';
  return { q, cat: cat?.id, sub, minPesos, maxPesos, cond, town, sort };
}

export function toSearchParams(f: SearchFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.cat) p.set('cat', f.cat);
  if (f.sub) p.set('sub', f.sub);
  if (f.minPesos !== undefined) p.set('min', String(f.minPesos));
  if (f.maxPesos !== undefined) p.set('max', String(f.maxPesos));
  if (f.cond) p.set('cond', f.cond);
  if (f.town) p.set('town', f.town);
  if (f.sort !== 'new') p.set('sort', f.sort);
  return p.toString();
}

/** Filters other than the text box and the category (those have their own controls). */
export const activeFilterCount = (f: SearchFilters) =>
  [f.sub, f.minPesos !== undefined || f.maxPesos !== undefined ? 'price' : undefined, f.cond, f.town, f.sort !== 'new' ? f.sort : undefined].filter(Boolean).length;

export const hasAnyCriteria = (f: SearchFilters) => !!(f.q || f.cat || activeFilterCount(f));
