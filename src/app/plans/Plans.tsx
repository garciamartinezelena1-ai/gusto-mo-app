'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Icon, type IconName } from '@/components/Icon';
import type { PlanRow } from './page';
import { PayPanel } from './PayPanel';
import { isNative } from '@/lib/native';

// Google Play / App Store require their own billing for digital plans bought INSIDE the app.
// Until that is decided, plans can only be bought on the website. Set to false to sell plans inside the apps again.
const HIDE_PLAN_PURCHASE_IN_APPS = true;

const LOOK: Record<PlanRow['code'], { icon: IconName; bg: string; fg: string }> = {
  free: { icon: 'tag', bg: 'var(--bg)', fg: 'var(--m)' },
  plus: { icon: 'chart', bg: 'var(--l)', fg: 'var(--b)' },
  business: { icon: 'store', bg: 'var(--biz-l)', fg: 'var(--biz)' },
};

export function Plans({ plans, current, signedIn }: { plans: PlanRow[]; current: string | null; signedIn: boolean }) {
  const t = useTranslations('plans');
  const f = useFormatter();

  const [payFor, setPayFor] = useState<string | null>(null);
  const [inApp, setInApp] = useState(false);
  useEffect(() => { setInApp(HIDE_PLAN_PURCHASE_IN_APPS && isNative()); }, []);
  const choose = (code: string) => setPayFor(code);

  return (
    <>
      <div className="plans">
        {plans.map((p) => {
          const L = LOOK[p.code];
          return (
            <section key={p.code} className={`plan ${p.code === 'plus' ? 'feat' : ''} ${p.code === 'business' ? 'bz' : ''}`} aria-label={t(`names.${p.code}`)} data-testid={`plan-${p.code}`}>
              {p.code === 'plus' && <span style={{ position: 'absolute', top: -12, right: 20, background: 'var(--b)', color: '#fff', font: "800 11px var(--font-nunito),sans-serif", padding: '5px 12px', borderRadius: 999 }}>{t('popular')}</span>}
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span className="ico" style={{ background: L.bg, color: L.fg }}><Icon name={L.icon} size={24} /></span>
                <h2 className="disp" style={{ fontSize: 22, flex: 1 }}>{t(`names.${p.code}`)}</h2>
                {p.code === current && <span className="st ok">{t('yourPlan')}</span>}
              </div>
              <div><b className="disp plan-price" style={{ fontSize: 40 }}>{p.price_centavos === 0 ? t('free') : t('perMonth', { price: f.number(p.price_centavos / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }) })}</b></div>
              <div style={{ background: L.bg, borderRadius: 16, padding: '14px 16px' }}>
                <b className="disp" style={{ fontSize: 20, color: L.fg }}>“{t(`ph.${p.code}`)}”</b>
                <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{t(`de.${p.code}`)}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <div className="li"><Icon name="check" size={18} /><span>{t('listings', { n: p.listing_limit })}</span></div>
                {p.monthly_credits > 0 && <div className="li"><Icon name="check" size={18} /><span>{t('credits', { n: p.monthly_credits })}</span></div>}
                {p.has_storefront && <div className="li"><Icon name="check" size={18} /><span>{t('storefront')}</span></div>}
              </div>
              {inApp && p.code !== 'free' ? null : p.code === 'free'
                ? <Link href="/sell" className="btn ghost" style={{ height: 52, textDecoration: 'none' }}>{t('startSelling')}</Link>
                : p.code === current ? null
                : signedIn
                  ? <button className={`btn ${p.code === 'business' ? 'biz' : ''}`} style={{ height: 52 }} onClick={() => choose(p.code)}>{t('choose')}</button>
                  : <Link href="/signin?next=/plans" className={`btn ${p.code === 'business' ? 'biz' : ''}`} style={{ height: 52, textDecoration: 'none' }}>{t('signIn')}</Link>}
            </section>
          );
        })}
      </div>
      {inApp && <p className="muted" role="note" style={{ textAlign: 'center', marginTop: 20 }}>{t('inAppNote')}</p>}
      <PayPanel plan={payFor} planName={payFor ? t(`names.${payFor as 'plus'}`) : ''} onClose={() => setPayFor(null)} />
      <p className="muted" style={{ textAlign: 'center', marginTop: 20, fontSize: 14 }}>{t('fine')}</p>
    </>
  );
}
