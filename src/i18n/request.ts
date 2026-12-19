import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';

export const locales = ['tl', 'en', 'es'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'tl'; // Taglish by default
export const LOCALE_COOKIE = 'gm_locale';

export default getRequestConfig(async () => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  let locale: Locale = defaultLocale;
  if ((locales as readonly string[]).includes(c ?? '')) locale = c as Locale;
  else {
    // First visit (or a link opened in another browser): use the phone's language when we support it.
    const al = ((await headers()).get('accept-language') ?? '').toLowerCase();
    const pref = al.split(',').map((x) => x.trim().slice(0, 2)).find((x) => (locales as readonly string[]).includes(x));
    if (pref) locale = pref as Locale;
  }
  const ui = (await import(`../../messages/ui/${locale}.json`)).default;
  const catalog = (await import(`../../messages/catalog/${locale}.json`)).default;
  return { locale, timeZone: 'Asia/Manila', messages: { ...ui, ...catalog } }; // one fixed zone: server and phone format dates the same
});
