import { CARD_SELECT, toCard, type ACardData, type Db } from '../_a/data';
import type { SP } from './params';

/** Products of the search tab. RLS decides what the viewer may see; nothing is made up. */
export async function searchProducts(db: Db, sp: SP, limit: number): Promise<{ items: ACardData[]; total: number; error: boolean }> {
  try {
    let select = CARD_SELECT;
    if (sp.town) select = select.replace('town:places!listings_town_id_fkey(name)', 'town:places!listings_town_id_fkey!inner(name)');
    if (sp.bar) select = select.replace('barangay:places!listings_barangay_id_fkey(name)', 'barangay:places!listings_barangay_id_fkey!inner(name)');
    let qb = db.from('listings').select(select, { count: 'exact' }).in('status', ['available', 'reserved']).limit(limit);
    qb = sp.sort === 'low' ? qb.order('price_centavos', { ascending: true }) : sp.sort === 'high' ? qb.order('price_centavos', { ascending: false }) : qb.order('created_at', { ascending: false });
    if (sp.cat) qb = qb.eq('category_id', sp.cat);
    if (sp.sub) qb = qb.eq('subcategory_id', sp.sub);
    if (sp.max) qb = qb.lte('price_centavos', sp.max * 100);
    if (sp.cond) qb = qb.eq('condition', sp.cond);
    if (sp.town) qb = qb.eq('town.name', sp.town);
    if (sp.bar) qb = qb.eq('barangay.name', sp.bar);
    if (sp.pick) qb = qb.eq('pickup_available', true);
    if (sp.deliv) qb = qb.eq('seller_delivery', true);
    if (sp.q) qb = qb.ilike('title', `%${sp.q.replace(/[%_\\]/g, '\\$&').slice(0, 60)}%`);
    if (sp.type) {
      // "Business" = sellers that run a shop (shops belong to the Business plan).
      const owners = (((await db.from('shops').select('owner_id').limit(500)).data ?? []) as { owner_id: string }[]).map((s) => s.owner_id);
      if (sp.type === 'biz') { if (!owners.length) return { items: [], total: 0, error: false }; qb = qb.in('seller_id', owners); }
      else if (owners.length) qb = qb.not('seller_id', 'in', `(${owners.join(',')})`);
    }
    const { data, error, count } = await qb;
    if (error || !data) return { items: [], total: 0, error: true };
    return { items: (data as unknown as Record<string, unknown>[]).map(toCard), total: count ?? data.length, error: false };
  } catch { return { items: [], total: 0, error: true }; }
}

export type ShopRow = { id: string; owner_id: string; name: string; logo_path: string | null; town: string | null; n: number; avg: number | null; cats: string[] };

/** Shops tab: real shops, with their open listings, rating and categories. */
export async function searchShops(db: Db, sp: SP): Promise<ShopRow[]> {
  try {
    let qb = db.from('shops').select('id,owner_id,name,logo_path,town:places!shops_town_id_fkey(name)').order('created_at', { ascending: false }).limit(60);
    if (sp.q) qb = qb.ilike('name', `%${sp.q.replace(/[%_\\]/g, '\\$&').slice(0, 60)}%`);
    const { data, error } = await qb;
    if (error || !data) return [];
    const shops = data as unknown as { id: string; owner_id: string; name: string; logo_path: string | null; town: { name: string } | null }[];
    if (!shops.length) return [];
    const owners = shops.map((s) => s.owner_id);
    const [ls, rv] = await Promise.all([
      db.from('listings').select('seller_id,category_id').in('seller_id', owners).in('status', ['available', 'reserved']).limit(3000),
      db.from('reviews').select('subject_user_id,stars').in('subject_user_id', owners).limit(3000),
    ]);
    const lrows = (ls.data ?? []) as { seller_id: string; category_id: string }[];
    const rrows = (rv.data ?? []) as { subject_user_id: string; stars: number }[];
    const rows = shops.map((s) => {
      const mine = lrows.filter((l) => l.seller_id === s.owner_id);
      const st = rrows.filter((r) => r.subject_user_id === s.owner_id).map((r) => r.stars);
      return { id: s.id, owner_id: s.owner_id, name: s.name, logo_path: s.logo_path, town: s.town?.name ?? null, n: mine.length,
        avg: st.length ? Math.round((st.reduce((a, b) => a + b, 0) / st.length) * 10) / 10 : null, cats: [...new Set(mine.map((l) => l.category_id))] };
    });
    return sp.cat ? rows.filter((r) => r.cats.includes(sp.cat!)) : rows;
  } catch { return []; }
}
