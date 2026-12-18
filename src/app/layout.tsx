import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Instrument_Sans, Nunito, Plus_Jakarta_Sans, Unbounded } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import './globals.css';
import { NativeBridge } from '@/components/NativeBridge';
import { NavProgress } from '@/components/NavProgress';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const unbounded = Unbounded({ subsets: ['latin'], variable: '--font-unbounded', display: 'swap', weight: ['600', '700'] });
const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito', display: 'swap', weight: ['800', '900'] });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage-real', display: 'swap', weight: ['500', '600', '700'] });
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument', display: 'swap', weight: ['400', '500', '600', '700'] });

export const metadata: Metadata = {
  title: { default: 'Gusto Mo', template: '%s · Gusto Mo' },
  description: 'Bili at benta sa Palawan. Buy and sell locally in El Nido and Port Barton.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Gusto Mo',
  appleWebApp: { capable: true, title: 'Gusto Mo', statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: '#00C2A8', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale === 'tl' ? 'fil' : locale} className={`${jakarta.variable} ${unbounded.variable} ${nunito.variable} ${bricolage.variable} ${instrument.variable}`}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}><NativeBridge /><NavProgress />{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
