'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { AppSheet } from '../AppSheet';
import { XIcon } from '../_a/icons';
import { PRICE_CAPS, href, type SP } from './params';

/** Header of the search screen: back (when you went into a category/search), live search box, map and filters. */
export function SearchHead({ sp, deep, barangays }: { sp: SP; deep: boolean; barangays: Record<string, string[]> }) {
  const t = useTranslations('appSearch');
  const router = useRouter();
  const [q, setQ] = useState(sp.q ?? '');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(sp);
  const first = useRef(true);
  const spRef = useRef(sp); spRef.current = sp;

  useEffect(() => { setQ(sp.q ?? ''); }, [sp.q]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = setTimeout(() => {
      const v = q.trim();
      if (v === (spRef.current.q ?? '')) return;
      router.replace(href({ ...spRef.current, q: v || undefined, sub: spRef.current.sub }));
    }, 350);
    return () => clearTimeout(id);
  }, [q, router]);

  const openSheet = () => { setF(sp); setOpen(true); };
  const apply = () => { setOpen(false); router.replace(href({ ...f, q: sp.q, cat: sp.cat, sub: sp.sub, st: sp.st })); };
  const reset = () => { setOpen(false); router.replace(href({ q: sp.q, cat: sp.cat, sub: sp.sub, st: sp.st, sort: 'new' })); };
  const back = () => { if (window.history.length > 1) router.back(); else router.push('/app'); };

  const pill = <K extends keyof SP>(key: K, val: SP[K], label: string) => (
    <button type="button" key={label} className={`chip${f[key] === val ? ' sel' : ''}`} onClick={() => setF({ ...f, [key]: val, ...(key === 'town' ? { bar: undefined } : {}) })}>{label}</button>
  );
  const nf = [sp.max, sp.cond, sp.town, sp.bar, sp.type, sp.pick, sp.deliv, sp.sort !== 'new' ? sp.sort : undefined].filter(Boolean).length;
  const bars = f.town ? barangays[f.town] ?? [] : [];
  const mapHref = `/app/map${sp.cat ? `?cat=${sp.cat}` : ''}`;

  return (
    <>
      <header className="a-search-head">
        {deep && <button type="button" className="ib" onClick={back} aria-label={t('back')}><Icon name="back" size={22} /></button>}
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); router.replace(href({ ...sp, q: q.trim() || undefined })); }}>
          <label htmlFor="sq" className="sr">{t('search')}</label>
          <Icon name="search" size={20} />
          <input id="sq" name="q" type="search" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPh')} autoComplete="off" />
        </form>
        <Link className="ib" href={mapHref} aria-label={t('map')}><Icon name="pin" size={22} /></Link>
        <button type="button" className="ib" onClick={openSheet} aria-label={t('filters')}>
          <XIcon name="filter" size={22} />{nf > 0 && <span className="badge" style={{ top: 2, right: 2 }}>{nf}</span>}
        </button>
      </header>
      <AppSheet open={open} onClose={() => setOpen(false)} title={t('filters')}>
        <p className="a-fgroup">{t('sortBy')}</p>
        <div className="a-fopts">{(['new', 'low', 'high'] as const).map((s) => pill('sort', s, t(`sort_${s}`)))}</div>
        <p className="a-fgroup">{t('price')}</p>
        <div className="a-fopts">
          {pill('max', undefined, t('anyPrice'))}
          {PRICE_CAPS.map((n) => pill('max', n, `≤ ₱${n.toLocaleString('en-US')}`))}
        </div>
        <p className="a-fgroup">{t('condition')}</p>
        <div className="a-fopts">
          {pill('cond', undefined, t('all'))}{pill('cond', 'brand_new', t('brand_new'))}{pill('cond', 'like_new', t('like_new'))}{pill('cond', 'used', t('used'))}
        </div>
        <p className="a-fgroup">{t('sellerType')}</p>
        <div className="a-fopts">{pill('type', undefined, t('all'))}{pill('type', 'ind', t('individual'))}{pill('type', 'biz', t('business'))}</div>
        <p className="a-fgroup">{t('location')}</p>
        <div className="a-fopts">{pill('town', undefined, t('anywhere'))}{pill('town', 'El Nido', 'El Nido')}{pill('town', 'San Vicente', 'Port Barton')}</div>
        {bars.length > 0 && (<>
          <p className="a-fgroup">{t('area')}</p>
          <div className="a-fopts">{pill('bar', undefined, t('all'))}{bars.map((b) => pill('bar', b, b))}</div>
        </>)}
        <div className="a-fopts" style={{ marginBottom: 18 }}>
          <button type="button" className={`chip${f.pick ? ' sel' : ''}`} onClick={() => setF({ ...f, pick: !f.pick })}><Icon name="pin" size={16} />{t('pickup')}</button>
          <button type="button" className={`chip${f.deliv ? ' sel' : ''}`} onClick={() => setF({ ...f, deliv: !f.deliv })}><Icon name="truck" size={16} />{t('delivers')}</button>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn ghost" onClick={reset}>{t('reset')}</button>
          <button type="button" className="btn" onClick={apply}>{t('show')}</button>
        </div>
      </AppSheet>
    </>
  );
}
