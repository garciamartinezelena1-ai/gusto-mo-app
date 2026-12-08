// Pure rules for the "My listings" screen.
export type MyListing = {
  id: string; title: string; price_centavos: number; previous_price_centavos: number | null; status: string; created_at: string;
  category_id: string; photo: string | null;
};
export type TabKey = 'active' | 'paused' | 'sold';
export type Action = 'edit' | 'reserve' | 'unreserve' | 'pause' | 'resume' | 'sold' | 'remove';

/** Which tab a listing lives in. Removed listings are not shown anywhere. */
export function tabOf(status: string): TabKey | null {
  if (status === 'available' || status === 'reserved') return 'active';
  if (status === 'paused') return 'paused';
  if (status === 'sold') return 'sold';
  return null;
}

export function groupListings(list: MyListing[]): Record<TabKey, MyListing[]> {
  const out: Record<TabKey, MyListing[]> = { active: [], paused: [], sold: [] };
  for (const l of [...list].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))) { const t = tabOf(l.status); if (t) out[t].push(l); }
  return out;
}

/** What the owner may do. Sold listings are closed: no edits, no pause, no removal (the sale and reviews must stay true). */
export function actionsFor(status: string): Action[] {
  switch (status) {
    case 'available': return ['edit', 'reserve', 'pause', 'sold', 'remove'];
    case 'reserved': return ['edit', 'unreserve', 'pause', 'sold', 'remove'];
    case 'paused': return ['edit', 'resume', 'remove'];
    default: return [];
  }
}

/** Plan usage: sold and paused listings do not count, only active (available + reserved). */
export function usage(active: number, limit: number) {
  return { active, limit, atLimit: active >= limit, percent: limit > 0 ? Math.min(100, Math.round((active / limit) * 100)) : 100 };
}

/** The database stores the old price when the price goes down; show it only if it is really higher. */
export function wasPrice(l: { price_centavos: number; previous_price_centavos: number | null }): number | null {
  return l.previous_price_centavos && l.previous_price_centavos > l.price_centavos ? l.previous_price_centavos : null;
}
