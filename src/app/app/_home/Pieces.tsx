'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { setLocale } from '@/app/actions';
import { createClient } from '@/lib/supabase/client';
import { Flag } from '@/components/Flag';
import { Icon } from '@/components/Icon';

const LANGS = ['tl', 'en', 'es'] as const;

/** Language pill of the home header (like the prototype): opens a small sheet with the three languages. */
export function LangPill() {
  const locale = useLocale() as (typeof LANGS)[number];
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const choose = async (l: string) => { await setLocale(l); setOpen(false); router.refresh(); };
  return (
    <>
      <button type="button" aria-label={t('app.langPill')} onClick={() => setOpen(true)} style={{ border: 0, background: 'rgba(255,255,255,.18)', color: '#fff', borderRadius: 999, height: 36, padding: '0 10px', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
        <Flag code={locale} size={20} />{locale.toUpperCase()} ▾
      </button>
      {open && (
        <div className="sheet-bg" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={t('me.language')}>
            <div className="grab" />
            <h3 className="disp" style={{ margin: '0 0 12px', fontSize: 20 }}>{t('me.language')}</h3>
            {LANGS.map((l) => (
              <button key={l} type="button" className="list-item" style={{ borderRadius: 12, width: '100%' }} aria-pressed={l === locale} onClick={() => choose(l)}>
                <Flag code={l} /><span style={{ flex: 1 }}>{t(`languages.${l}`)}</span>{l === locale && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** "Delivery sa Gusto Mo — coming soon": one tap joins the waitlist (needs sign-in; stored per person in delivery_waitlist). */
export function DeliveryCard({ userId, joined }: { userId: string | null; joined: boolean }) {
  const t = useTranslations('app');
  const router = useRouter();
  const [on, setOn] = useState(joined);
  const [err, setErr] = useState('');
  const tap = async () => {
    if (!userId) return router.push('/app/signin?next=/app');
    if (on) return;
    setErr('');
    const { error } = await createClient().from('delivery_waitlist').insert({ user_id: userId });
    if (error && error.code !== '23505') return setErr(t('waitlistErr'));
    setOn(true);
  };
  return (
    <div style={{ margin: '22px 16px 0' }}>
      <button type="button" onClick={tap} style={{ width: '100%', border: 0, padding: 18, borderRadius: 22, background: 'var(--t)', color: '#fff', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', position: 'relative', overflow: 'hidden' }}>
        <span aria-hidden style={{ position: 'absolute', right: -30, top: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(0,194,168,.18)' }} />
        <span style={{ width: 54, height: 54, borderRadius: 16, background: 'var(--p)', color: 'var(--t)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="truck" size={28} /></span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
          <span className="soon" style={{ alignSelf: 'flex-start', background: 'var(--p)', color: 'var(--t)' }}>{t('soon')}</span>
          <b style={{ fontSize: 16 }}>{t('deliveryTitle')}</b>
          <span style={{ fontSize: 12, color: '#BFD9D3' }}>{on ? t('onWaitlist') : t('joinWaitlist')}</span>
        </span>
      </button>
      {err && <p className="error" role="alert" style={{ margin: '6px 4px 0' }}>{err}</p>}
    </div>
  );
}
