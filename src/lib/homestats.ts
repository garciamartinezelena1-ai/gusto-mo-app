import { unstable_cache } from 'next/cache';
import { createClient as createAnonClient } from '@supabase/supabase-js';
import { FEED_CACHE_TAG, FEED_REVALIDATE_SECONDS } from '@/lib/cache-policy';

export type HomeStats = { byCategory: Record<string, number>; byTown: Record<string, number>; total: number };
const EMPTY: HomeStats = { byCategory: {}, byTown: {}, total: 0 };

/** Counts of live listings per category and per town, computed from real rows (anonymous view, cached with the feed). */
export function tally(rows: { category_id: string; town: { name: string } | null }[]): HomeStats {
  const s: HomeStats = { byCategory: {}, byTown: {}, total: rows.length };
  for (const r of rows) {
    s.byCategory[r.category_id] = (s.byCategory[r.category_id] ?? 0) + 1;
    if (r.town?.name) s.byTown[r.town.name] = (s.byTown[r.town.name] ?? 0) + 1;
  }
  return s;
}

const cached = unstable_cache(async (): Promise<HomeStats> => {
  const db = createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from('listings').select('category_id,town:places!listings_town_id_fkey(name)').in('status', ['available', 'reserved']).limit(5000);
  if (error || !data) throw new Error('stats_failed'); // never cached
  return tally(data as unknown as { category_id: string; town: { name: string } | null }[]);
}, ['home-stats'], { revalidate: FEED_REVALIDATE_SECONDS, tags: [FEED_CACHE_TAG] });

export async function fetchHomeStats(): Promise<HomeStats> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return EMPTY;
  try { return await cached(); } catch { return EMPTY; }
}
