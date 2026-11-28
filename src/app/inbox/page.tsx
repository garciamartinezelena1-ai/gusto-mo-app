import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';

// Honest placeholder: this screen is built in the next phase (see STATUS.md). No fake content.
export default async function Page() {
  const t = await getTranslations('soon');
  return (
    <div className="shell">
      <TopBar />
      <main className="empty"><h1 style={{ fontSize: 22, color: 'var(--ink)' }}>{t('title')}</h1><p>{t('text')}</p><Link href="/" className="btn small" style={{ textDecoration: 'none' }}>{t('back')}</Link></main>
      <BottomNav />
    </div>
  );
}
