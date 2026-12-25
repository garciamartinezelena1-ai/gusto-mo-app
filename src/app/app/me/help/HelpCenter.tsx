'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Ico } from '../../_b/Ico';

/** FAQ with search (the real help texts). "Contact us" opens the support email: there is no ticket table, so nothing is faked. */
export function HelpCenter({ items, email }: { items: { h: string; p: string }[]; email: string | null }) {
  const t = useTranslations('appMe');
  const th = useTranslations('help');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const needle = q.trim().toLowerCase();
  const shown = items.map((it, i) => ({ ...it, i })).filter((it) => !needle || `${it.h} ${it.p}`.toLowerCase().includes(needle));
  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <h1 className="disp" style={{ margin: '0 0 6px', fontSize: 24 }}>{t('helpHero')}</h1>
        <p className="muted" style={{ margin: '0 0 12px', fontSize: 13 }}>{th('intro')}</p>
        <div className="search"><label htmlFor="hq2" className="sr">{t('helpSearch')}</label><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input id="hq2" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('helpPh')} /></div>
      </div>
      {shown.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>{t('helpNone')}</p>}
      {shown.map((it) => {
        const on = open === it.i || Boolean(needle);
        return (
          <div key={it.i} className="box" data-testid="faq">
            <button type="button" aria-expanded={on} onClick={() => setOpen(open === it.i ? null : it.i)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 44, boxSizing: 'border-box' }}>
              <b style={{ flex: 1 }}>{it.h}</b><span style={{ transform: on ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}><Ico name="chevd" size={20} /></span>
            </button>
            {on && <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.5 }}>{it.p}</p>}
          </div>
        );
      })}
      {email
        ? <a className="btn" href={`mailto:${email}`}><Ico name="mail" size={20} />{t('contactUs')}</a>
        : <p className="muted" style={{ textAlign: 'center', fontSize: 13 }}>{th('noEmail')}</p>}
    </div>
  );
}
