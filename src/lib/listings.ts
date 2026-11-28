import { createClient } from '@/lib/supabase/server';

export type ListingCard = {
  id: string; title: string; price_centavos: number; status: string; category_id: string; created_at: string;
  town: string | null; photo: string | null;
};

const SELECT = 'id,title,price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position)';

export function photoUrl(path: string | null) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-photos/${path}` : null;
}

/** Returns real rows only (RLS decides what the viewer may see). Never fabricates data. */
export async function fetchListings(opts: { q?: string; cat?: string; limit?: number } = {}): Promise<{ items: ListingCard[]; error: boolean }> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return { items: [], error: true };
  try {
    const supabase = await createClient();
    let query = supabase.from('listings').select(SELECT).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(opts.limit ?? 40);
    if (opts.cat) query = query.eq('category_id', opts.cat);
    if (opts.q) query = query.ilike('title', `%${opts.q.replace(/[%_\\]/g, '\\$&').slice(0, 60)}%`);
    const { data, error } = await query;
    if (error || !data) return { items: [], error: true };
    const items = data.map((r) => {
      const photos = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position);
      const town = r.town as unknown as { name: string } | null;
      return { id: r.id, title: r.title, price_centavos: r.price_centavos, status: r.status, category_id: r.category_id, created_at: r.created_at,
        town: town?.name ?? null, photo: photoUrl(photos[0]?.path ?? null) };
    });
    return { items, error: false };
  } catch { return { items: [], error: true }; }
}
