import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './app.css';
import './a11y.css';
import { OfflineBanner } from './OfflineBanner';

// The Android/iOS app design. It shares the database, accounts and libraries with the website but none of its screens.
export const metadata: Metadata = { title: { absolute: 'Gusto Mo' }, robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const c = (await cookies()).get('gm_theme')?.value;
  const theme = c === 'dark' || c === 'auto' ? c : 'light';
  return <div className="ga" data-theme={theme}><OfflineBanner />{children}</div>;
}
