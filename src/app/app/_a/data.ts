import type { SupabaseClient } from '@supabase/supabase-js';
import { photoUrl } from '@/lib/listings';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = SupabaseClient<any, any, any>;

export const CARD_SELECT = 'id,title,price_centavos,previous_price_centavos,status,category_id,created_at,seller_id,town:places!listings_town_id_fkey(name),barangay:places!listings_barangay_id_fkey(name),listing_photos(path,position)';

export type ACardData = {
  id: string; title: string; price_centavos: number; was: number | null; status: string; category_id: string; created_at: string;
  seller_id: string; town: string | null; place: string | null; photo: string | null;
};
type Row = Record<string, unknown>;

export function toCard(r: Row): ACardData {
  const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).slice().sort((a, b) => a.position - b.position)[0];
  const town = (r.town as { name: string } | null)?.name ?? null;
  return {
    id: r.id as string, title: r.title as string, price_centavos: r.price_centavos as number, was: (r.previous_price_centavos as number | null) ?? null,
    status: r.status as string, category_id: r.category_id as string, created_at: r.created_at as string, seller_id: (r.seller_id as string) ?? '',
    town, place: (r.barangay as { name: string } | null)?.name ?? town, photo: photoUrl(ph?.path ?? null),
  };
}

/** Plus / Business badge of sellers (real, live subscriptions only). If the function is not deployed yet, no badges. */
export async function plansOf(db: Db, ids: string[]): Promise<Map<string, 'plus' | 'business'>> {
  const m = new Map<string, 'plus' | 'business'>();
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return m;
  try {
    const { data, error } = await db.rpc('seller_plans', { p_users: uniq });
    if (error) return m;
    for (const r of (data as { user_id: string; plan: string }[] | null) ?? []) if (r.plan === 'plus' || r.plan === 'business') m.set(r.user_id, r.plan);
  } catch { /* badges are optional */ }
  return m;
}

/** Listings that are being promoted right now ("Boosted"). */
export async function boostedSet(db: Db): Promise<Set<string>> {
  try {
    const { data, error } = await db.rpc('featured_listing_ids', { p_limit: 20 });
    if (error) return new Set();
    return new Set(((data as { listing_id: string }[] | null) ?? []).map((r) => r.listing_id));
  } catch { return new Set(); }
}

export async function favsOf(db: Db, userId: string | null, ids: string[]): Promise<Set<string>> {
  if (!userId || !ids.length) return new Set();
  const { data } = await db.from('favorites').select('listing_id').eq('user_id', userId).in('listing_id', ids);
  return new Set(((data as { listing_id: string }[] | null) ?? []).map((r) => r.listing_id));
}

/** Average of the stars (one decimal) or null. */
export function avgStars(stars: number[]): { avg: number; n: number } | null {
  if (!stars.length) return null;
  return { avg: Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10, n: stars.length };
}
