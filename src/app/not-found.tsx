import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="shell no-nav">
      <main className="empty">
        <h1 style={{ fontSize: 22, color: 'var(--ink)', margin: '0 0 8px' }}>{t('title')}</h1>
        <p>{t('text')}</p>
        <Link href="/" className="btn small" style={{ textDecoration: 'none', marginTop: 18 }}>{t('home')}</Link>
      </main>
    </div>
  );
}
