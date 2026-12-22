'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Icon } from './Icon';
import { Avatar } from './Avatar';

/** Every screen has a back button - including Profile and Messages when opened from Home. */
export function TopBar({ title, fallbackHref = '/', right, titleHref, titleAvatar, titleHint }: { title?: string; fallbackHref?: string; right?: React.ReactNode; titleHref?: string; titleAvatar?: string | null; titleHint?: string }) {
  const t = useTranslations('common');
  const router = useRouter();
  const back = () => (window.history.length > 1 ? router.back() : router.push(fallbackHref));
  return (
    <header className="topbar">
      <button type="button" className="icon-btn" onClick={back} aria-label={t('back')}><Icon name="back" /></button>
      {title && (titleHref
        ? <h1><Link href={titleHref} data-testid="chat-profile-link" aria-label={titleHint ? `${title} · ${titleHint}` : title} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'inherit', textDecoration: 'none' }}><Avatar path={titleAvatar} name={title} size={32} /><span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}><span>{title}</span>{titleHint && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--action, #008F7A)' }}>{titleHint}</span>}</span></Link></h1>
        : <h1>{title}</h1>)}
      {right}
    </header>
  );
}
