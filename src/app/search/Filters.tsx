'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import cats from '@/data/categories.json';
import { CONDITIONS, TOWNS, SORTS, parseSearch, toSearchParams, type SearchFilters } from '@/lib/search';

export function Filters({ filters, count }: { filters: SearchFilters; count: number }) {
  const t = useTranslations('filters');
  const th = useTranslations('home');
  const ts = useTranslations('sell');
  const tc = useTranslations('subcategories');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [d, setD] = useState({ sub: filters.sub ?? '', min: filters.minPesos?.toString() ?? '', max: filters.maxPesos?.toString() ?? '', cond: filters.cond ?? '', town: filters.town ?? '', sort: filters.sort as string });
  const [q, setQ] = useState(filters.q ?? '');

  const go = (next: SearchFilters) => { const qs = toSearchParams(next); router.push(qs ? `/search?${qs}` : '/search'); };
  const base = (over: Record<string, string>): SearchFilters => parseSearch({ q, cat: filters.cat, sub: d.sub, min: d.min, max: d.max, cond: d.cond, town: d.town, sort: d.sort, ...over });
  const subs = (cats.find((c) => c.id === filters.cat)?.subs ?? []) as string[];
  const chip = (label: string, on: boolean, set: () => void) => <button key={label} type="button" className="chip" aria-pressed={on} onClick={set}>{label}</button>;

  return (
    <>
      <form role="search" style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); go(base({})); }}>
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={th('searchPlaceholder')} aria-label={th('searchPlaceholder')} style={{ flex: 1 }} />
        <button type="button" className="chip" onClick={() => setOpen(true)} data-testid="open-filters">
          <Icon name="list" size={18} />{t('title')}{count > 0 && <b data-testid="filter-count"> · {count}</b>}</button>
      </form>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('title')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field"><label>{t('sort')}</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{SORTS.map((s) => chip(t(`sorts.${s}`), d.sort === s, () => setD({ ...d, sort: s })))}</div></div>
          <div className="field"><label>{t('price')}</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input" inputMode="numeric" aria-label={t('min')} placeholder={t('min')} value={d.min} onChange={(e) => setD({ ...d, min: e.target.value.replace(/[^\d.]/g, '') })} />
              <input className="input" inputMode="numeric" aria-label={t('max')} placeholder={t('max')} value={d.max} onChange={(e) => setD({ ...d, max: e.target.value.replace(/[^\d.]/g, '') })} /></div></div>
          <div className="field"><label>{t('condition')}</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{CONDITIONS.map((c) => chip(ts(c), d.cond === c, () => setD({ ...d, cond: d.cond === c ? '' : c })))}</div></div>
          <div className="field"><label>{t('town')}</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{TOWNS.map((c) => chip(t(`towns.${c === 'El Nido' ? 'elnido' : 'portbarton'}`), d.town === c, () => setD({ ...d, town: d.town === c ? '' : c })))}</div></div>
          {subs.length > 0 && <div className="field"><label>{ts('subcategory')}</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{subs.map((s) => chip(tc(`${filters.cat}.${s}`), d.sub === s, () => setD({ ...d, sub: d.sub === s ? '' : s })))}</div></div>}
          <button className="btn" onClick={() => { setOpen(false); go(base({})); }}>{t('apply')}</button>
          <button className="btn ghost" type="button" onClick={() => { setOpen(false); go(parseSearch({ q, cat: filters.cat })); }}>{t('clear')}</button>
        </div>
      </Sheet>
    </>
  );
}
