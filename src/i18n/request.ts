import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';

export const locales = ['tl', 'en', 'es'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'tl'; // Taglish by default
export const LOCALE_COOKIE = 'gm_locale';

export default getRequestConfig(async () => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = (locales as readonly string[]).includes(c ?? '') ? (c as Locale) : defaultLocale;
  const ui = (await import(`../../messages/ui/${locale}.json`)).default;
  const catalog = (await import(`../../messages/catalog/${locale}.json`)).default;
  return { locale, timeZone: 'Asia/Manila', messages: { ...ui, ...catalog } }; // one fixed zone: server and phone format dates the same
});
