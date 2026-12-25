'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { setLocale } from '@/app/actions';
import { createClient } from '@/lib/supabase/client';
import { signOutNow } from '@/lib/signout';
import { Flag } from '@/components/Flag';
import { Icon } from '@/components/Icon';
import type { ListingCard } from '@/lib/listings';
import { AppSheet } from '../AppSheet';
import { AppCard } from '../AppCard';
import { Ico, type IcoName } from './Ico';

const LANGS = ['tl', 'en', 'es'] as const;

/** A row of the prototype's lists: icon, label, optional value, chevron. */
export function Row({ href, icon, label, value, red, onClick }: { href?: string; icon: IcoName; label: string; value?: React.ReactNode; red?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <Ico name={icon} /><span style={{ flex: 1, fontSize: 15 }}>{label}</span>
      {value != null && value !== '' && <span className="muted" style={{ fontSize: 14 }}>{value}</span>}
      {!red && <Ico name="chev" size={18} />}
    </>
  );
  const style = red ? { color: '#C43D1C' } : undefined;
  return href ? <Link href={href} className="list-item" style={style}>{inner}</Link> : <button type="button" className="list-item" style={style} onClick={onClick}>{inner}</button>;
}

export function LangRow() {
  const locale = useLocale() as (typeof LANGS)[number];
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const choose = async (l: string) => { await setLocale(l); setOpen(false); router.refresh(); };
  return (
    <>
      <button type="button" className="list-item" onClick={() => setOpen(true)}>
        <Ico name="globe" /><span style={{ flex: 1, fontSize: 15 }}>{t('me.language')}</span>
        <span className="muted" style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}><Flag code={locale} size={18} />{t(`languages.${locale}`)}</span><Ico name="chev" size={18} />
      </button>
      <AppSheet open={open} onClose={() => setOpen(false)} title={t('me.language')}>
        {LANGS.map((l) => (
          <button key={l} type="button" className="list-item" style={{ borderRadius: 12 }} aria-pressed={l === locale} onClick={() => choose(l)}>
            <Flag code={l} /><span style={{ flex: 1 }}>{t(`languages.${l}`)}</span>{l === locale && <Icon name="check" size={18} />}
          </button>
        ))}
      </AppSheet>
    </>
  );
}

/** Island Break: pauses all active listings until a date (database functions start_island_break / end_island_break). */
export function VacationRow({ until }: { until: string | null }) {
  const t = useTranslations('appMe');
  const router = useRouter();
  const active = Boolean(until && new Date(until).getTime() > Date.now());
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const min = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const go = async () => {
    setBusy(true); setErr('');
    const db = createClient();
    const { error } = active ? await db.rpc('end_island_break') : await db.rpc('start_island_break', { p_until: new Date(`${date}T23:59:00`).toISOString() });
    setBusy(false);
    if (error) return setErr(error.message.includes('listing_limit') ? t('breakLimit') : t('breakErr'));
    setOpen(false); router.refresh();
  };
  return (
    <>
      <button type="button" className="list-item" onClick={() => { setErr(''); setOpen(true); }}>
        <Ico name="palm" /><span style={{ flex: 1, fontSize: 15 }}>{t('islandBreak')}</span>
        <span className="muted" style={{ fontSize: 14 }}>{active ? t('on') : t('off')}</span><Ico name="chev" size={18} />
      </button>
      <AppSheet open={open} onClose={() => setOpen(false)} title={t('islandBreak')}>
        <div style={{ display: 'grid', gap: 14 }}>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>{active ? t('breakOnText', { date: new Date(until as string).toLocaleDateString() }) : t('breakText')}</p>
          {!active && <div className="field"><label htmlFor="bk">{t('breakUntil')}</label><input id="bk" type="date" min={min} value={date} onChange={(e) => setDate(e.target.value)} /></div>}
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn" disabled={busy || (!active && !date)} onClick={go}>{active ? t('breakEnd') : t('breakStart')}</button>
        </div>
      </AppSheet>
    </>
  );
}

export function IntroAgain() {
  const t = useTranslations('me');
  return (
    <button type="button" className="list-item" style={{ borderRadius: 14, border: '1px solid var(--line)' }} onClick={() => { document.cookie = 'gm_intro=; path=/; max-age=0'; window.location.assign('/app/welcome'); }}>
      <Ico name="play" /><span style={{ flex: 1 }}>{t('seeIntro')}</span>
    </button>
  );
}

export function LogoutButton() {
  const t = useTranslations('me');
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn ghost" disabled={busy} style={{ color: '#C43D1C', borderColor: '#F3C9BD' }} onClick={async () => { setBusy(true); await signOutNow(); }}>
      <Ico name="logout" size={20} />{t('signOut')}
    </button>
  );
}

/** Active / Sold tabs with the person's own listings (like the prototype's profile). */
export function MeTabs({ active, sold }: { active: ListingCard[]; sold: ListingCard[] }) {
  const t = useTranslations('appMe');
  const [tab, setTab] = useState<'active' | 'sold'>('active');
  const list = tab === 'active' ? active : sold;
  return (
    <>
      <div className="tabs" style={{ marginTop: 18 }}>
        <button className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>{t('tabActive')}</button>
        <button className={tab === 'sold' ? 'on' : ''} onClick={() => setTab('sold')}>{t('tabSold')}</button>
      </div>
      <div style={{ padding: '14px 0 20px' }}>
        {list.length ? <div className="grid">{list.map((it) => <AppCard key={it.id} it={it} />)}</div> : <div className="empty" style={{ padding: '24px 32px' }}><p>{tab === 'active' ? t('noActive') : t('noSold')}</p></div>}
      </div>
    </>
  );
}
