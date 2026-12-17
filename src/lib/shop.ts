// Shop (storefront) helpers. The database enforces the same limits (see 0001_core.sql); this keeps forms friendly.
export const SHOP_LIMITS = { name: 60, description: 1000, location: 120, hours: 200, contact: 80 } as const;
export const validShopName = (s: string) => { const n = s.trim(); return n.length >= 2 && n.length <= SHOP_LIMITS.name; };
/** Trim, collapse blank-line padding and cap length; empty becomes null so the column stays clean. */
export const cleanShopText = (s: string, max: number): string | null => { const v = s.replace(/\s+\n/g, '\n').trim().slice(0, max); return v || null; };
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function shopImageUrl(path: string | null) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/shop-media/${path}` : null;
}
