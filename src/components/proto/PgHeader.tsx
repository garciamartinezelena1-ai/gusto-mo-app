'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { setLocale } from '@/app/actions';
import { Icon } from '../Icon';
import { Flag } from '../Flag';
import { PgLogo } from './PgLogo';
import { signOutNow } from '@/lib/signout';

const LANGS = ['tl', 'en', 'es'] as const;

export function PgHeader({ signedIn, initial, avatar, unread, chatUnread, town, hideSearch }: {
  signedIn: boolean; initial: string; avatar: string | null; unread: number; chatUnread: number; town: string; activeCat?: string; hideSearch?: boolean;
}) {
  const t = useTranslations('pg');
  const tl = useTranslations('languages');
  const locale = useLocale() as 'tl' | 'en' | 'es';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLSpanElement>(null);
  const [, start] = useTransition();
  const menuRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open && !langOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setLangOpen(false); } };
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); if (!langRef.current?.contains(e.target as Node)) setLangOpen(false); };
    document.addEventListener('keydown', onKey); document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open, langOpen]);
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
  useEffect(() => { if (hidden) { setOpen(false); setLangOpen(false); } }, [hidden]);
  const choose = (l: string) => start(async () => { await setLocale(l); setLangOpen(false); router.refresh(); });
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
          <Link className="pill hide-s" href="/map" aria-label={t('myTown')}><Icon name="pin" size={16} />{town}</Link>
          {!signedIn && <Link className="hsign" href="/signin"><span>{t('signUp')}</span><i aria-hidden="true" /><span>{t('logIn')}</span></Link>}
          <Link className="btn hsell" href="/sell" style={{ textDecoration: 'none' }}><Icon name="plus" size={18} /><span>{t('sell')}</span></Link>
          {signedIn && <Link className="hbtn hide-s" href="/inbox" aria-label={chatUnread > 0 ? `${t('messages')} (${chatUnread})` : t('messages')}><Icon name="chat" size={22} />{chatUnread > 0 && <span className="hbadge">{chatUnread > 9 ? '9+' : chatUnread}</span>}</Link>}
          {signedIn && <Link className="hbtn hide-s" href="/notifications" aria-label={unread > 0 ? `${t('notifications')} (${unread})` : t('notifications')}><Icon name="bell" size={22} />{unread > 0 && <span className="hbadge">{unread > 9 ? '9+' : unread}</span>}</Link>}
          <Link className="hbtn hide-s" href="/help" aria-label={t('help')}><Icon name="help" size={22} /></Link>
          <span ref={langRef} style={{ position: 'relative' }}>
            <button className="hbtn hlangbtn" type="button" aria-label={t('language')} aria-expanded={langOpen} aria-haspopup="true" onClick={() => { setLangOpen(!langOpen); setOpen(false); }}>
              <span style={{ fontWeight: 700, fontSize: 14 }}>{locale.toUpperCase()}</span><Icon name="down" size={14} />
            </button>
            {langOpen && (
              <div className="hpanel" style={{ minWidth: 170 }} role="menu">
                {LANGS.map((l) => (
                  <button key={l} type="button" role="menuitem" onClick={() => choose(l)} aria-current={l === locale ? 'true' : undefined} className="hlangrow">
                    <Flag code={l} size={22} />{tl(l)}
                  </button>))}
              </div>)}
          </span>
          {signedIn && (
          <span ref={menuRef} style={{ position: 'relative' }}>
            <button className="hbtn hmenu" type="button" aria-label={t('menu')} aria-expanded={open} aria-haspopup="true" onClick={() => { setOpen(!open); setLangOpen(false); }}>
              {avatar
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={avatar} alt="" width={36} height={36} style={{ borderRadius: '50%', objectFit: 'cover' }} />
                : <span className="av" style={{ width: 36, height: 36, fontSize: 15, background: '#00957F' }}>{initial}</span>}
              {(unread + chatUnread) > 0 && <span className="dot" />}
            </button>
            {open && (
              <div className="hpanel" role="menu">
                <Link role="menuitem" href="/me" onClick={() => setOpen(false)}>{t('profile')}</Link>
                <Link role="menuitem" href="/inbox" onClick={() => setOpen(false)}>{t('messages')}{chatUnread > 0 && <span className="cnt" style={{ position: 'static', marginLeft: 'auto' }}>{chatUnread}</span>}</Link>
                <Link role="menuitem" href="/notifications" onClick={() => setOpen(false)}>{t('notifications')}{unread > 0 && <span className="cnt" style={{ position: 'static', marginLeft: 'auto' }}>{unread}</span>}</Link>
                <hr />
                <Link role="menuitem" href="/categories" onClick={() => setOpen(false)}>{t('categories')}</Link>
                <Link role="menuitem" href="/help" onClick={() => setOpen(false)}>{t('help')}</Link>
                <hr />
                <button type="button" role="menuitem" className="hsignout" onClick={() => { setOpen(false); void signOutNow(); }}><span style={{ flex: 1 }}>{t('signOut')}</span><Icon name="logout" size={20} /></button>
              </div>)}
          </span>)}
        </div>
      </div>
    </header>
  );
}
