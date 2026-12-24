import type { Metadata } from 'next';
import './app.css';

// The Android/iOS app design. It shares the database, accounts and libraries with the website but none of its screens.
export const metadata: Metadata = { title: 'Gusto Mo', robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <div className="ga">{children}</div>;
}
