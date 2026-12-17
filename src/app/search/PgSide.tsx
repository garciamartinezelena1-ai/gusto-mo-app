'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { CONDITIONS, TOWNS, SORTS, parseSearch, toSearchParams, type SearchFilters } from '@/lib/search';

/** Filter sidebar from the design. The URL is the single source of truth: every choice navigates. */
export function PgSide({ f }: { f: SearchFilters }) {
  const t = useTranslations('pgs');
  const tf = useTranslations('filters');
  const tc = useTranslations('categories');
  const tsub = useTranslations('subcategories');
  const ts = useTranslations('sell');
  const router = useRouter();
  const [min, setMin] = useState(f.minPesos?.toString() ?? '');
  const [show, setShow] = useState(false);
  const [max, setMax] = useState(f.maxPesos?.toString() ?? '');
  const go = (over: Partial<Record<string, string>>) => {
    const raw = { q: f.q, cat: f.cat, sub: f.sub, min: f.minPesos?.toString(), max: f.maxPesos?.toString(), cond: f.cond, town: f.town, sort: f.sort, ...over };
    const qs = toSearchParams(parseSearch(raw as Record<string, string>));
    router.push(qs ? `/search?${qs}` : '/search');
  };
  const opt = (on: boolean, label: React.ReactNode, fn: () => void, key?: string) => <button key={key} type="button" className={`opt ${on ? 'on' : ''}`} aria-pressed={on} onClick={fn}>{label}</button>;
  const subs = (cats.find((c) => c.id === f.cat)?.subs ?? []) as string[];
  return (
    <div className={`sidewrap ${show ? 'open' : ''}`}>
    <button type="button" className="btn ghost sm sidebtn" aria-expanded={show} onClick={() => setShow(!show)}>{tf('title')}</button>
    <aside className="side" aria-label={tf('title')}>
      <div><h4>{t('category')}</h4>
        {opt(!f.cat, t('allCats'), () => go({ cat: '', sub: '' }), 'all')}
        {cats.map((c) => (
          <div key={c.id}>
            {opt(f.cat === c.id && !f.sub, <><Icon name={c.icon as IconName} size={16} /> {tc(c.id)}</>, () => go({ cat: c.id, sub: '' }))}
            {f.cat === c.id && subs.map((s) => <div key={s} style={{ paddingLeft: 22 }}>{opt(f.sub === s, tsub(`${c.id}.${s}`), () => go({ sub: s }))}</div>)}
          </div>
        ))}
      </div>
      <div><h4>{tf('price')}</h4>
        <form onSubmit={(e) => { e.preventDefault(); go({ min, max }); }} style={{ display: 'flex', gap: 8 }}>
          <input aria-label={tf('min')} placeholder={tf('min')} inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ''))} onBlur={() => { if (min !== (f.minPesos?.toString() ?? '')) go({ min, max }); }} style={{ minHeight: 40 }} />
          <input aria-label={tf('max')} placeholder={tf('max')} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ''))} onBlur={() => { if (max !== (f.maxPesos?.toString() ?? '')) go({ min, max }); }} style={{ minHeight: 40 }} />
        </form>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {[500, 1000, 5000, 20000].map((v) => <button key={v} type="button" className={`chip ${f.maxPesos === v && f.minPesos === undefined ? 'sel' : ''}`} style={{ height: 30, fontSize: 12 }} onClick={() => { setMin(''); setMax(String(v)); go({ min: '', max: String(v) }); }}>≤ ₱{v.toLocaleString('en-US')}</button>)}
        </div>
      </div>
      <div><h4>{tf('condition')}</h4>
        {opt(!f.cond, t('allCats'), () => go({ cond: '' }), 'c-all')}
        {CONDITIONS.map((c) => opt(f.cond === c, ts(c), () => go({ cond: f.cond === c ? '' : c }), c))}
      </div>
      <div><h4>{t('town')}</h4>
        <select aria-label={t('town')} value={f.town ?? ''} onChange={(e) => go({ town: e.target.value })} style={{ minHeight: 40 }}>
          <option value="">{t('anywhere')}</option>
          {TOWNS.map((x) => <option key={x} value={x}>{tf(`towns.${x === 'El Nido' ? 'elnido' : 'portbarton'}`)}</option>)}
        </select>
      </div>
      <div><h4>{tf('sort')}</h4>
        {SORTS.map((s) => opt(f.sort === s, tf(`sorts.${s}`), () => go({ sort: s }), s))}
      </div>
      <button type="button" className="btn ghost sm" data-testid="clear-filters" onClick={() => { setMin(''); setMax(''); const qs = toSearchParams(parseSearch({ q: f.q, cat: f.cat })); router.push(qs ? `/search?${qs}` : '/search'); }}>{t('reset')}</button>
    </aside>
    </div>
  );
}
