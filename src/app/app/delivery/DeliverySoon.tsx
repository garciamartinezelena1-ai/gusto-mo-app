'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon, type IconName } from '@/components/Icon';
import { PageTitle } from '../_a/PageTitle';
import { LogoMark } from '@/components/Logo';
import { LocationPicker, placeText, type PickedPlace } from '@/components/LocationPicker';

export function DeliverySoon({ userId, joined, title }: { userId: string | null; joined: boolean; title: string }) {
  const t = useTranslations('appSell');
  const tc = useTranslations('common');
  const router = useRouter();
  const [on, setOn] = useState(joined);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const join = async () => {
    if (!userId) return router.push('/app/signin?next=/app/delivery');
    setBusy(true); setErr('');
    const db = createClient().from('delivery_waitlist');
    const label = place ? placeText(place) : null;
    let { error } = await db.insert(label ? { user_id: userId, place: label } : { user_id: userId });
    // the optional "place" column comes with migration 0032: without it, join without the area
    if (error && error.code !== '23505' && label) ({ error } = await createClient().from('delivery_waitlist').insert({ user_id: userId }));
    setBusy(false);
    if (error && error.code !== '23505') return setErr(t('delErr'));
    setOn(true);
  };
  const leave = async () => {
    if (!userId) return;
    setBusy(true);
    const { error } = await createClient().from('delivery_waitlist').delete().eq('user_id', userId);
    setBusy(false);
    if (error) return setErr(t('delErr'));
    setOn(false);
  };
  const rows: [IconName, string][] = [['chat', t('delChat')], ['pin', t('delMeet')], ['truck', t('delSoon')]];
  return (
    <div className="view scroll dl"><PageTitle title={title.replace(/\n/g, ' ')} />
      <header style={{ padding: '14px 16px' }}><button type="button" className="ib" aria-label={tc('back')} onClick={() => (window.history.length > 1 ? router.back() : router.push('/app'))}><Icon name="back" size={22} /></button></header>
      <div className="dl-body">
        <div style={{ position: 'relative', width: 220, height: 200, marginTop: 10 }}>
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle,rgba(0,194,168,.35),transparent 70%)' }} />
          <div style={{ position: 'absolute', left: 30, top: 30, width: 140, height: 140, borderRadius: 40, background: 'var(--p)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(-8deg)' }}><LogoMark size={86} light /></div>
          <div style={{ position: 'absolute', right: 6, bottom: 6, width: 84, height: 84, borderRadius: 26, background: '#fff', color: 'var(--t)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 24px rgba(0,0,0,.3)' }}><Icon name="truck" size={44} stroke={1.8} /></div>
        </div>
        <span className="soon" style={{ background: 'var(--p)', color: 'var(--t)' }}>{t('soon')}</span>
        <h1 className="disp" style={{ margin: 0, fontSize: 34, lineHeight: 1.05, whiteSpace: 'pre-line' }}>{title}</h1>
        <p style={{ margin: 0, color: '#BFD9D3', lineHeight: 1.55 }}>{t('delText')}</p>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', marginTop: 6 }}>
          {rows.map(([i, label], n) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, background: `rgba(255,255,255,${n === 2 ? 0.04 : 0.08})`, border: n === 2 ? '1px dashed rgba(0,194,168,.6)' : undefined }}>
              <span style={{ width: 36, height: 36, borderRadius: 10, background: n === 2 ? 'transparent' : 'var(--p)', color: n === 2 ? 'var(--p)' : 'var(--t)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={i} size={20} /></span>
              <b style={{ fontSize: 14 }}>{label}</b>
            </div>))}
        </div>
        {on ? (
          <>
            <div data-testid="waitlist-in" style={{ width: '100%', padding: 16, borderRadius: 16, background: 'rgba(0,194,168,.15)', color: 'var(--l)', display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}><Icon name="check" size={22} />{t('delJoined')}</div>
            <button type="button" disabled={busy} onClick={leave} style={{ background: 'none', border: 0, color: '#BFD9D3', textDecoration: 'underline', minHeight: 44 }}>{t('delLeave')}</button>
          </>
        ) : (
          <>
            {userId && <div className="field" style={{ width: '100%', textAlign: 'left' }}><label htmlFor="wa">{t('delPlace')}</label>
              <button id="wa" type="button" className="sell-sel" onClick={() => setOpen(true)}><Icon name="pin" size={18} /><span style={{ flex: 1, color: place ? 'var(--t)' : 'var(--m)' }}>{place ? placeText(place) : t('delPlace')}</span><Icon name="down" size={18} /></button></div>}
            <button type="button" className="btn" style={{ background: 'var(--p)', color: 'var(--t)' }} disabled={busy} onClick={join} data-testid="waitlist-join">
              <Icon name="bell" size={20} />{userId ? t('delNotify') : t('delSignIn')}</button>
          </>
        )}
        {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
      <LocationPicker open={open} onClose={() => setOpen(false)} onPick={setPlace} />
    </div>
  );
}
