'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { PageTitle } from './_a/PageTitle';

/** Header of inner screens: back button and title (same as the prototype). */
export function TopBar({ title, back = '/app', children }: { title?: string; back?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const tc = useTranslations('common');
  return (
    <header className="top">
      <PageTitle title={title} />
      <button type="button" className="ib" aria-label={tc('back')} onClick={() => (window.history.length > 1 ? router.back() : router.push(back))}><Icon name="back" size={22} /></button>
      <h2 className="disp">{title}</h2>
      {children}
    </header>
  );
}
