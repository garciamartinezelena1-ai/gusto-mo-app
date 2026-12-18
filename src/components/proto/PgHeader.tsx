'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { setLocale } from '@/app/actions';
import { Icon } from '../Icon';
import { Flag } from '../Flag';
import { PgLogo } from './PgLogo';

const LANGS = ['tl', 'en', 'es'] as const;

export function PgHeader({ signedIn, initial, avatar, unread, chatUnread, town, hideSearch }: {
  signedIn: boolean; initial: string; avatar: string | null; unread: number; chatUnread: number; town: string; activeCat?: string; hideSearch?: boolean;
}) {
  const t = useTranslations('pg');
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
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > last + 6 && y > 140) setHidden(true);
      else if (y < last - 4 || y < 60) setHidden(false);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { if (hidden && open) setOpen(false); }, [hidden, open]);
  const choose = (l: string) => start(async () => { await setLocale(l); setOpen(false); router.refresh(); });
  return (
    <header className={`hdr${hidden ? ' hdr-hide' : ''}${hideSearch ? ' nosearch' : ''}`}>
      <div className="wrap">
        <div className="row1">
          <PgLogo />
          {hideSearch ? <span className="grow" /> : <form className="sbox" action="/search" method="get" role="search">
            <label htmlFor="gq" className="sr">{t('search')}</label>
            <Icon name="search" size={20} />
            <input id="gq" name="q" type="search" autoComplete="off" maxLength={60} placeholder={t('searchPh')} />
          </form>}
          <Link className="btn hsell" href="/sell" style={{ textDecoration: 'none' }}><Icon name="plus" size={18} /><span>{t('sell')}</span></Link>
          {!signedIn && <Link className="hsign" href="/signin">{t('signIn')}</Link>}
          <span ref={menuRef} style={{ position: 'relative' }}>
            <button className="hbtn hmenu" type="button" aria-label={t('menu')} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
              {signedIn
                ? (avatar
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={avatar} alt="" width={36} height={36} style={{ borderRadius: '50%', objectFit: 'cover' }} />
                  : <span className="av" style={{ width: 36, height: 36, fontSize: 15, background: '#00957F' }}>{initial}</span>)
                : <Icon name="menu" size={22} />}
              {(unread + chatUnread) > 0 && <span className="dot" />}
            </button>
            {open && (
              <div className="hpanel" role="menu">
                <Link role="menuitem" href="/categories" onClick={() => setOpen(false)}>{t('categories')}</Link>
                <Link role="menuitem" href="/#negocios" onClick={() => setOpen(false)}>{t('business')}</Link>
                <Link role="menuitem" href="/map" onClick={() => setOpen(false)}><Icon name="pin" size={16} />{town}</Link>
                <hr />
                <Link role="menuitem" href="/inbox" onClick={() => setOpen(false)}>{t('messages')}{chatUnread > 0 && <span className="cnt" style={{ position: 'static', marginLeft: 'auto' }}>{chatUnread}</span>}</Link>
                <Link role="menuitem" href="/notifications" onClick={() => setOpen(false)}>{t('notifications')}{unread > 0 && <span className="cnt" style={{ position: 'static', marginLeft: 'auto' }}>{unread}</span>}</Link>
                {signedIn && <Link role="menuitem" href="/me" onClick={() => setOpen(false)}>{t('profile')}</Link>}
                <hr />
                <div className="hlang" role="group" aria-label={t('language')}>
                  {LANGS.map((l) => (
                    <button key={l} type="button" onClick={() => choose(l)} aria-current={l === locale ? 'true' : undefined} aria-label={tl(l)} title={tl(l)}>
                      <Flag code={l} size={20} />{l.toUpperCase()}
                    </button>))}
                </div>
              </div>)}
          </span>
        </div>
      </div>
    </header>
  );
}
