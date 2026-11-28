'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from './Icon';

/** Every screen has a back button - including Profile and Messages when opened from Home. */
export function TopBar({ title, fallbackHref = '/', right }: { title?: string; fallbackHref?: string; right?: React.ReactNode }) {
  const t = useTranslations('common');
  const router = useRouter();
  const back = () => (window.history.length > 1 ? router.back() : router.push(fallbackHref));
  return (
    <header className="topbar">
      <button type="button" className="icon-btn" onClick={back} aria-label={t('back')}><Icon name="back" /></button>
      {title && <h1>{title}</h1>}
      {right}
    </header>
  );
}
