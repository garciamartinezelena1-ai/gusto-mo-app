import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';

// 404 inside the app: keeps the phone frame and sends people back to the app home, never to the website.
export default async function AppNotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="view scroll" data-testid="app-not-found">
      <div className="empty">
        <Icon name="search" size={44} />
        <p><b>{t('title')}</b></p>
        <p className="muted" style={{ fontSize: 13 }}>{t('text')}</p>
        <Link href="/app" className="btn gm-cta">{t('home')}</Link>
      </div>
    </div>
  );
}
