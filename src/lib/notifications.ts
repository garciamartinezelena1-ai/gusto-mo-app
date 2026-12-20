export const NOTIF_TYPES = ['new_message', 'new_offer', 'offer_accepted', 'offer_declined', 'offer_expired', 'counter_offer', 'product_sold', 'new_follower', 'shop_update', 'boost_expiring', 'meetup', 'new_review'] as const;
export type NotifType = (typeof NOTIF_TYPES)[number];
export type Notif = { id: string; type: string; body: string | null; link: string | null; read_at: string | null; created_at: string; img?: string | null };

/** Only same-app relative links are followed (a notification can never send someone to another site). */
export function safeLink(link: string | null | undefined): string | null {
  return link && link.startsWith('/') && !link.startsWith('//') && !link.includes('\\') ? link : null;
}
export const unreadCount = (list: { read_at: string | null }[]) => list.filter((n) => !n.read_at).length;
export const knownType = (t: string): t is NotifType => (NOTIF_TYPES as readonly string[]).includes(t);
