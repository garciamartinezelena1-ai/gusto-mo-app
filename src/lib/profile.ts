export type Review = { stars: number; body: string | null; created_at: string; author: string | null };

/** Average rating from real reviews only. No reviews -> null (never a made-up score). */
export function ratingSummary(reviews: { stars: number }[]) {
  if (reviews.length === 0) return null;
  const avg = reviews.reduce((a, r) => a + r.stars, 0) / reviews.length;
  return { average: Math.round(avg * 10) / 10, count: reviews.length };
}

export const cleanAbout = (s: string) => s.replace(/\s+\n/g, '\n').trim().slice(0, 300);
export const validName = (s: string) => { const n = s.trim(); return n.length >= 2 && n.length <= 50; };
export function avatarUrl(path: string | null | undefined) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null;
}
