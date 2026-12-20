// Pure logic for the chat screen (no network, no React) so it can be unit-tested.
import { toCentavos } from './money';

export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'COUNTERED' | 'EXPIRED' | 'CANCELLED';
export type Role = 'buyer' | 'seller';

export type Offer = {
  id: string; listing_id: string; buyer_id: string; seller_id: string; conversation_id: string; parent_offer_id: string | null;
  made_by: Role; original_price_centavos: number; offer_price_centavos: number; message: string | null;
  status: OfferStatus; created_at: string; expires_at: string;
};
export type Message = {
  id: string; conversation_id: string; sender_id: string | null; kind: 'text' | 'offer' | 'meetup' | 'system';
  body: string | null; image_path?: string | null; deleted_at?: string | null; ref_id: string | null; read_at: string | null; created_at: string;
};
export type Meetup = {
  id: string; conversation_id: string; proposed_by: string; place_text: string; scheduled_at: string;
  status: 'proposed' | 'accepted' | 'declined' | 'cancelled'; created_at: string;
};

/** Quick replies from the brief. They are local Taglish phrases and stay the same in every UI language.
 *  Meetups are NOT a quick reply: they have their own button. */
export const QUICK_REPLIES: Record<Role, string[]> = {
  buyer: ['Available pa po?', 'Last price po?', 'Pwede GCash?', 'Pa-reserve po?'],
  seller: ['Available pa po', 'Fixed price na po'],
};

/** A PENDING offer past its expiry is shown as EXPIRED even before the server job marks it. */
export function effectiveStatus(o: Pick<Offer, 'status' | 'expires_at'>, now = Date.now()): OfferStatus {
  return o.status === 'PENDING' && new Date(o.expires_at).getTime() <= now ? 'EXPIRED' : o.status;
}

/** Who may do what with an offer. Accepting never marks the item sold; only the seller's "Mark as sold" does. */
export function offerActions(o: Offer, me: string, now = Date.now()) {
  const none = { accept: false, decline: false, counter: false, cancel: false };
  if (effectiveStatus(o, now) !== 'PENDING') return none;
  const maker = o.made_by === 'buyer' ? o.buyer_id : o.seller_id;
  const recipient = o.made_by === 'buyer' ? o.seller_id : o.buyer_id;
  if (me === recipient) return { accept: true, decline: true, counter: true, cancel: false };
  if (me === maker) return { ...none, cancel: true };
  return none;
}

export type AmountResult = { ok: true; centavos: number } | { ok: false; reason: 'empty' | 'invalid' | 'too_high' };
/** Parses a peso amount typed by a person ("4500", "4,500", "4500.50"). Offers must be below the asking price. */
export function parsePesos(input: string, listPriceCentavos: number): AmountResult {
  const raw = input.trim().replace(/[₱\s]/g, '').replace(/,/g, '');
  if (!raw) return { ok: false, reason: 'empty' };
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return { ok: false, reason: 'invalid' };
  const centavos = toCentavos(Number(raw));
  if (centavos <= 0) return { ok: false, reason: 'invalid' };
  if (centavos >= listPriceCentavos) return { ok: false, reason: 'too_high' };
  return { ok: true, centavos };
}

export function discountPercent(offerCentavos: number, originalCentavos: number): number {
  return originalCentavos > 0 ? Math.round((1 - offerCentavos / originalCentavos) * 100) : 0;
}

/** Adds or replaces rows by id and keeps chronological order. Used by realtime events and refetches alike. */
export function mergeById<T extends { id: string; created_at: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map(current.map((r) => [r.id, r]));
  for (const r of incoming) map.set(r.id, r);
  return [...map.values()].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
}

export const isOpenForChat = (status: string) => status === 'available' || status === 'reserved';
