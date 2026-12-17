import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Wordmark } from './Logo';

export function SiteFooter() {
  const t = useTranslations('footer');
  return (
    <footer className="site-footer">
      <div>
        <Wordmark size={22} />
        <p>{t('tag')}</p>
      </div>
      <nav aria-label={t('help')}>
        <b>{t('help')}</b>
        <Link href="/help">{t('helpCentre')}</Link>
        <Link href="/plans">{t('plans')}</Link>
        <Link href="/terms">{t('terms')}</Link>
        <Link href="/privacy">{t('privacy')}</Link>
      </nav>
      <nav aria-label={t('places')}>
        <b>{t('places')}</b>
        <Link href="/place/el-nido">El Nido</Link>
        <Link href="/place/port-barton">Port Barton</Link>
      </nav>
      <p className="site-footer-legal">Gusto Mo {new Date().getFullYear()}</p>
    </footer>
  );
}
