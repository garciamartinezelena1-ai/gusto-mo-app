// Pure helpers for send-push (testable with Vitest, runs unchanged in Deno).
export type Locale = 'tl' | 'en' | 'es';
const TITLES: Record<string, Record<Locale, string>> = {
  new_message: { en: 'New message', tl: 'Bagong mensahe', es: 'Mensaje nuevo' },
  new_offer: { en: 'New offer', tl: 'Bagong offer', es: 'Oferta nueva' },
  offer_accepted: { en: 'Offer accepted', tl: 'Tinanggap ang offer', es: 'Oferta aceptada' },
  offer_declined: { en: 'Offer declined', tl: 'Tinanggihan ang offer', es: 'Oferta rechazada' },
  offer_expired: { en: 'Offer expired', tl: 'Nag-expire ang offer', es: 'Oferta caducada' },
  counter_offer: { en: 'Counter-offer', tl: 'Counter-offer', es: 'Contraoferta' },
  product_sold: { en: 'Item sold to you', tl: 'Naibenta sa iyo ang item', es: 'Artículo vendido a ti' },
  new_follower: { en: 'New follower', tl: 'Bagong follower', es: 'Nuevo seguidor' },
  shop_update: { en: 'Shop update', tl: 'Balita mula sa shop', es: 'Novedad de una tienda' },
  boost_expiring: { en: 'Your Boost is ending', tl: 'Matatapos na ang Boost mo', es: 'Tu Boost termina' },
  meetup: { en: 'Meetup proposed', tl: 'May mungkahing meetup', es: 'Propuesta de encuentro' },
};
export const asLocale = (l: unknown): Locale => (l === 'en' || l === 'es' ? l : 'tl');
export const safeLink = (l: unknown): string => (typeof l === 'string' && l.startsWith('/') && !l.startsWith('//') && !l.includes('\\') ? l : '/');

export function buildMessage(token: string, n: { type: string; body?: string | null; link?: string | null; priority?: number }, locale: Locale) {
  return {
    message: {
      token,
      notification: { title: TITLES[n.type]?.[locale] ?? 'Gusto Mo', body: (n.body ?? '').slice(0, 120) },
      data: { link: safeLink(n.link) },
      android: { priority: (n.priority ?? 0) > 0 ? 'HIGH' : 'NORMAL' },
      apns: { headers: { 'apns-priority': (n.priority ?? 0) > 0 ? '10' : '5' } },
    },
  };
}

/** FCM answers 404 / UNREGISTERED / INVALID_ARGUMENT for tokens that will never work again: those get deleted. */
export const isDeadToken = (status: number, body: string) => status === 404 || /UNREGISTERED|registration-token-not-registered/.test(body);
