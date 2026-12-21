import { unstable_cache } from 'next/cache';
import { cookies } from 'next/headers';
import { createClient as createAnonClient, type SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import type { SearchFilters } from '@/lib/search';
import { FEED_CACHE_TAG, FEED_REVALIDATE_SECONDS, canUseSharedCache, hasSessionCookie } from '@/lib/cache-policy';

export type ListingCard = {
  id: string; title: string; price_centavos: number; status: string; category_id: string; created_at: string; was?: number | null;
  town: string | null; photo: string | null;
  /** barangay when set (e.g. Port Barton), else the municipality */
  place?: string | null;
};

const SELECT = 'id,title,price_centavos,previous_price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),barangay:places!listings_barangay_id_fkey(name),listing_photos(path,position)';

export function photoUrl(path: string | null) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-photos/${path}` : null;
}

type Opts = { q?: string; cat?: string; limit?: number; filters?: SearchFilters };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

function mapRows(data: Record<string, unknown>[]): ListingCard[] {
  return data.map((r) => {
    const photos = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position);
    const town = r.town as { name: string } | null;
    const bar = r.barangay as { name: string } | null;
    return { id: r.id as string, title: r.title as string, price_centavos: r.price_centavos as number, status: r.status as string,
      category_id: r.category_id as string, created_at: r.created_at as string, was: (r.previous_price_centavos as number | null) ?? null, town: town?.name ?? null, place: bar?.name ?? town?.name ?? null, photo: photoUrl(photos[0]?.path ?? null) };
  });
}

async function query(db: Db, opts: Opts): Promise<ListingCard[]> {
  const fl = opts.filters;
  // !inner turns the town embed into a filter: only listings whose town matches are returned.
  const select = fl?.town ? SELECT.replace('town:places!listings_town_id_fkey(name)', 'town:places!listings_town_id_fkey!inner(name)') : SELECT;
  let qb = db.from('listings').select(select).in('status', ['available', 'reserved']).limit(opts.limit ?? 40);
  qb = fl?.sort === 'low' ? qb.order('price_centavos', { ascending: true }) : fl?.sort === 'high' ? qb.order('price_centavos', { ascending: false }) : qb.order('created_at', { ascending: false });
  if (opts.cat) qb = qb.eq('category_id', opts.cat);
  if (fl?.sub) qb = qb.eq('subcategory_id', fl.sub);
  if (fl?.minPesos !== undefined) qb = qb.gte('price_centavos', Math.round(fl.minPesos * 100));
  if (fl?.maxPesos !== undefined) qb = qb.lte('price_centavos', Math.round(fl.maxPesos * 100));
  if (fl?.cond) qb = qb.eq('condition', fl.cond);
  if (fl?.town) qb = qb.eq('town.name', fl.town);
  if (opts.q) qb = qb.ilike('title', `%${opts.q.replace(/[%_\\]/g, '\\$&').slice(0, 60)}%`);
  const { data, error } = await qb;
  if (error || !data) throw new Error('listings_query_failed'); // thrown on purpose: unstable_cache never stores a failure
  return mapRows(data as unknown as Record<string, unknown>[]);
}

/** Anonymous reads share a server-side cache for FEED_REVALIDATE_SECONDS; it is purged when someone publishes (see /api/revalidate). */
const cachedAnonymousFeed = unstable_cache(
  async (cat: string | null, limit: number) =>
    query(createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }),
      { cat: cat ?? undefined, limit }),
  ['listing-feed'],
  { revalidate: FEED_REVALIDATE_SECONDS, tags: [FEED_CACHE_TAG] },
);

// Cold-cache stampede guard: when many visitors arrive at once before the first fill, they share ONE query.
const inflight = new Map<string, Promise<ListingCard[]>>();
function once(key: string, fn: () => Promise<ListingCard[]>): Promise<ListingCard[]> {
  const running = inflight.get(key);
  if (running) return running;
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Returns real rows only (RLS decides what the viewer may see). Never fabricates data. */
export async function fetchListings(opts: Opts = {}): Promise<{ items: ListingCard[]; error: boolean }> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return { items: [], error: true };
  try {
    const signedIn = hasSessionCookie((await cookies()).getAll().map((c) => c.name));
    if (canUseSharedCache({ signedIn, q: opts.q, filtered: !!opts.filters })) return { items: await once(`${opts.cat ?? ''}|${opts.limit ?? 40}`, () => cachedAnonymousFeed(opts.cat ?? null, opts.limit ?? 40)), error: false };
    return { items: await query(await createClient(), opts), error: false };
  } catch { return { items: [], error: true }; }
}
