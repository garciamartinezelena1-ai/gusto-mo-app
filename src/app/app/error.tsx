'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';

// A screen of the app failed to render (database slow or down): friendly retry, never a blank page or the website error page.
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('errors');
  return (
    <div className="view scroll" role="alert" data-testid="app-error">
      <div className="empty">
        <Icon name="help" size={44} />
        <p><b>{t('title')}</b></p>
        <p className="muted" style={{ fontSize: 13 }}>{t('text')}</p>
        <button type="button" className="btn gm-cta" onClick={reset}>{t('retry')}</button>
        <p><Link href="/app" className="muted">{t('home')}</Link></p>
      </div>
    </div>
  );
}
