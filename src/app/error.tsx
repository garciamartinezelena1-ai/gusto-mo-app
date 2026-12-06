'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';

// Friendly screen when a page fails to render (database slow or down, network error). Never shows technical details.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('errors');
  return (
    <div className="shell no-nav">
      <main className="empty" role="alert">
        <span style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--bg-bot)', color: 'var(--brand-deep)', display: 'inline-grid', placeItems: 'center' }}><Icon name="help" size={32} /></span>
        <h1 style={{ fontSize: 22, color: 'var(--ink)', margin: '16px 0 8px' }}>{t('title')}</h1>
        <p>{t('text')}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
          <button className="btn small" onClick={reset}>{t('retry')}</button>
          <Link className="btn small ghost" href="/" style={{ textDecoration: 'none' }}>{t('home')}</Link>
        </div>
      </main>
    </div>
  );
}
