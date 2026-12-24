import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon } from '@/components/Icon';
import { fetchListings } from '@/lib/listings';
import { createClient } from '@/lib/supabase/server';
import { activeFilterCount, hasAnyCriteria, parseSearch, toSearchParams, TOWNS, CONDITIONS, SORTS } from '@/lib/search';
import { AppCard } from '../AppCard';
import { AppNav } from '../AppNav';

export const dynamic = 'force-dynamic';

export default async function AppSearch({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const f = parseSearch(raw);
  const t = await getTranslations('app');
  const tp = await getTranslations('pgs');
  const tf = await getTranslations('filters');
  const tc = await getTranslations('categories');
  const ts = await getTranslations('sell');
  const extra = activeFilterCount(f);
  const searching = hasAnyCriteria(f);
  const pageSize = 30;
  const limit = Math.min(300, Math.max(pageSize, Math.floor(Number(Array.isArray(raw.n) ? raw.n[0] : raw.n)) || pageSize));
  const { items, error } = searching ? await fetchListings({ q: f.q, cat: f.cat, filters: extra ? f : undefined, limit }) : await fetchListings({ limit }).then((r) => ({ ...r, error: false }));
  let unread = 0;
  const supabase = await createClient().catch(() => null);
  if (supabase && (await supabase.auth.getUser()).data.user) {
    const inbox = await supabase.rpc('my_inbox');
    unread = ((inbox.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
  }
  const catHref = (id?: string) => `/app/search?${toSearchParams({ ...f, cat: id, sub: undefined })}`;
  const moreHref = `/app/search?${new URLSearchParams({ ...(Object.fromEntries(new URLSearchParams(toSearchParams(f)))), n: String(limit + pageSize) }).toString()}`;
  return (
    <>
      <div className="view scroll">
        <header className="top" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
          <form className="search" action="/app/search" method="get" role="search">
            <label htmlFor="q" className="sr">{t('search')}</label>
            <Icon name="search" size={20} />
            <input id="q" name="q" type="search" maxLength={60} defaultValue={f.q ?? ''} placeholder={t('searchPh')} autoComplete="off" />
            {f.cat && <input type="hidden" name="cat" value={f.cat} />}
          </form>
        </header>
        <div className="row" style={{ marginTop: 12 }}>
          <Link className={`chip${!f.cat ? ' on' : ''}`} href={catHref()}>{tp('allCats')}</Link>
          {cats.map((c) => <Link key={c.id} className={`chip${f.cat === c.id ? ' on' : ''}`} href={catHref(c.id)}>{tc(c.id)}</Link>)}
        </div>

        <details className="box" style={{ margin: '12px 16px 0' }} open={extra > 0}>
          <summary style={{ fontWeight: 700, cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }}>{t('filters')}{extra > 0 && <span className="chip sel" style={{ height: 26 }}>{extra}</span>}</summary>
          <form action="/app/search" method="get" style={{ display: 'grid', gap: 12, marginTop: 12 }}>
            {f.q && <input type="hidden" name="q" value={f.q} />}
            {f.cat && <input type="hidden" name="cat" value={f.cat} />}
            <div className="field"><label htmlFor="sort">{tf('sort')}</label>
              <select id="sort" name="sort" defaultValue={f.sort}>{SORTS.map((s) => <option key={s} value={s}>{tf(`sorts.${s}`)}</option>)}</select></div>
            <div className="field"><label htmlFor="town">{tp('town')}</label>
              <select id="town" name="town" defaultValue={f.town ?? ''}><option value="">{tp('anywhere')}</option>{TOWNS.map((x) => <option key={x} value={x}>{tf(`towns.${x === 'El Nido' ? 'elnido' : 'portbarton'}`)}</option>)}</select></div>
            <div className="field"><label htmlFor="cond">{tf('condition')}</label>
              <select id="cond" name="cond" defaultValue={f.cond ?? ''}><option value="">—</option>{CONDITIONS.map((c) => <option key={c} value={c}>{ts(c)}</option>)}</select></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="field"><label htmlFor="min">{tf('min')} (₱)</label><input id="min" name="min" inputMode="decimal" defaultValue={f.minPesos ?? ''} /></div>
              <div className="field"><label htmlFor="max">{tf('max')} (₱)</label><input id="max" name="max" inputMode="decimal" defaultValue={f.maxPesos ?? ''} /></div>
            </div>
            <button className="btn" type="submit">{t('apply')}</button>
            {extra > 0 && <Link className="btn ghost" href={`/app/search?${toSearchParams({ q: f.q, cat: f.cat, sort: 'new' })}`}>{t('clear')}</Link>}
          </form>
        </details>

        {error ? <div className="empty">{tp('tryAnother')}</div>
          : items.length === 0 ? <div className="empty" data-testid="no-results"><b>{tp('nothing')}</b><br />{tp('tryAnother')}</div>
          : (<>
            <p className="muted" style={{ margin: '14px 16px 10px', fontSize: 13 }}>{items.length}{items.length >= limit ? '+' : ''} {tp('results')}{f.q ? ` · “${f.q}”` : ''}</p>
            <div className="grid">{items.map((it) => <AppCard key={it.id} it={it} />)}</div>
            {items.length >= limit && limit < 300 && <div style={{ padding: 16 }}><Link className="btn ghost" href={moreHref}>{tp('more')}</Link></div>}
          </>)}
      </div>
      <AppNav unread={unread} labels={{ home: t('navHome'), search: t('navSearch'), sell: t('navSell'), chat: t('navChat'), me: t('navMe') }} />
    </>
  );
}
