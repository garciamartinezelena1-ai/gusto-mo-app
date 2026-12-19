import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import './globals.css';
import { NativeBridge } from '@/components/NativeBridge';
import { NavProgress } from '@/components/NavProgress';

// Fonts are bundled in the repo (src/fonts, latin subset, variable weight): no build-time download from Google, no third-party request for visitors.
const jakarta = localFont({ src: '../fonts/jakarta.woff2', weight: '200 800', variable: '--font-jakarta', display: 'swap' });
const unbounded = localFont({ src: '../fonts/unbounded.woff2', weight: '200 900', variable: '--font-unbounded', display: 'swap' });
const nunito = localFont({ src: '../fonts/nunito.woff2', weight: '200 1000', variable: '--font-nunito', display: 'swap' });
const bricolage = localFont({ src: '../fonts/bricolage.woff2', weight: '200 800', variable: '--font-bricolage-real', display: 'swap' });
const instrument = localFont({ src: '../fonts/instrument.woff2', weight: '400 700', variable: '--font-instrument', display: 'swap' });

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
