'use client';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import type { PlanRow } from './page';

export function Plans({ plans, current, signedIn }: { plans: PlanRow[]; current: string | null; signedIn: boolean }) {
  const t = useTranslations('plans');
  const f = useFormatter();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const choose = async (code: string) => {
    setBusy(code); setMsg(null);
    const { data, error } = await createClient().functions.invoke('checkout', { method: 'POST', body: { kind: 'plan', product_id: code } });
    setBusy('');
    // Payments are off until a Philippine provider is connected: the function answers 503/501 and we say so plainly.
    if (error || !data?.ok) return setMsg({ ok: false, text: t('notOpen') });
    setMsg({ ok: true, text: t('testDone') });
  };

  return (
    <>
      <div className="plans-grid">
      {plans.map((p) => (
        <section key={p.code} className="card-box" aria-label={t(`names.${p.code}`)} data-testid={`plan-${p.code}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <h2 style={{ fontSize: 19, fontWeight: 800, flex: 1 }}>{t(`names.${p.code}`)}</h2>
            <b>{p.price_centavos === 0 ? t('free') : t('perMonth', { price: f.number(p.price_centavos / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }) })}</b>
          </div>
          <span><Icon name="check" size={16} /> {t('listings', { n: p.listing_limit })}</span>
          {p.monthly_credits > 0 && <span><Icon name="check" size={16} /> {t('credits', { n: p.monthly_credits })}</span>}
          {p.has_storefront && <span><Icon name="check" size={16} /> {t('storefront')}</span>}
          {p.code === current ? <span className="chip" style={{ alignSelf: 'flex-start' }}>{t('yourPlan')}</span>
            : p.code !== 'free' && signedIn && <button className="btn small" disabled={!!busy} onClick={() => choose(p.code)}>{busy === p.code ? t('working') : t('choose')}</button>}
        </section>))}
      </div>
      {msg && <p className={msg.ok ? 'help' : 'error'} role="status">{msg.text}</p>}
      <p className="help">{t('fine')}</p>
    </>
  );
}
