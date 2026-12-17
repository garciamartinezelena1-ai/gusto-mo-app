'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { setLocale } from '@/app/actions';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '../Icon';
import { Flag } from '../Flag';
import { PgLogo } from './PgLogo';

const LANGS = ['tl', 'en', 'es'] as const;

export function PgHeader({ signedIn, initial, avatar, unread, chatUnread, town, activeCat }: {
  signedIn: boolean; initial: string; avatar: string | null; unread: number; chatUnread: number; town: string; activeCat?: string;
}) {
  const t = useTranslations('pg');
  const tc = useTranslations('categories');
  const tl = useTranslations('languages');
  const locale = useLocale() as 'tl' | 'en' | 'es';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const menuRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey); document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);
  const choose = (l: string) => start(async () => { await setLocale(l); setOpen(false); router.refresh(); });
  return (
    <header className="hdr">
      <div className="wrap">
        <div className="row1">
          <PgLogo />
          <form className="sbox" action="/search" method="get" role="search">
            <label htmlFor="gq" className="sr">{t('search')}</label>
            <Icon name="search" size={20} />
            <input id="gq" name="q" type="search" autoComplete="off" maxLength={60} placeholder={t('searchPh')} />
          </form>
          <Link className="pill hide-s" href="/search" aria-label={t('myTown')}><Icon name="pin" size={16} />{town}<Icon name="down" size={14} /></Link>
          <span ref={menuRef} style={{ position: 'relative' }}>
            <button className="hbtn" type="button" aria-label={t('language')} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
              <Flag code={locale} size={22} /><span className="hide-s" style={{ fontWeight: 700, fontSize: 13 }}>{locale.toUpperCase()}</span>
            </button>
            {open && (
              <div style={{ position: 'absolute', right: 0, top: 48, minWidth: 180, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: '0 18px 40px rgba(16,40,35,.16)', padding: 6, zIndex: 60 }}>
                {LANGS.map((l) => (
                  <button key={l} type="button" onClick={() => choose(l)} aria-current={l === locale ? 'true' : undefined}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', border: 0, background: l === locale ? 'var(--l2)' : 'none', borderRadius: 10, padding: '10px 12px', fontWeight: 600 }}>
                    <Flag code={l} size={22} />{tl(l)}
                  </button>))}
              </div>)}
          </span>
          <Link className="hbtn" href="/notifications" aria-label={t('notifications')}><Icon name="bell" size={20} />{unread > 0 && <span className="dot" />}</Link>
          <Link className="hbtn hide-s" href="/inbox" aria-label={t('messages')}><Icon name="chat" size={20} />{chatUnread > 0 && <span className="cnt">{chatUnread}</span>}</Link>
          <Link className="btn hide-s" href="/sell" style={{ textDecoration: 'none' }}><Icon name="plus" size={18} />{t('sell')}</Link>
          {signedIn ? (
            <Link className="hbtn" href="/me" aria-label={t('profile')}>
              {avatar
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={avatar} alt="" width={36} height={36} style={{ borderRadius: '50%', objectFit: 'cover' }} />
                : <span className="av" style={{ width: 36, height: 36, fontSize: 15, background: '#00957F' }}>{initial}</span>}
            </Link>
          ) : <Link className="btn" href="/signin" style={{ textDecoration: 'none' }}>{t('signIn')}</Link>}
        </div>
        <nav className="catbar" aria-label={t('categories')}>
          {cats.map((c) => (
            <div key={c.id}><Link className={`c ${activeCat === c.id ? 'on' : ''}`} href={`/search?cat=${c.id}`}><Icon name={c.icon as IconName} size={16} />{tc(c.id)}</Link></div>
          ))}
        </nav>
      </div>
    </header>
  );
}
