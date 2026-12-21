import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { PgShell } from '@/components/proto/PgShell';
import { PgCard } from '@/components/proto/PgCards';
import { fetchListings } from '@/lib/listings';
import { activeFilterCount, hasAnyCriteria, parseSearch } from '@/lib/search';
import { PgSide } from './PgSide';
export async function generateMetadata() { const t = await getTranslations('pg'); return { title: t('search') }; }

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = parseSearch(await searchParams);
  const t = await getTranslations('pgs');
  const th = await getTranslations('home');
  const tc = await getTranslations('categories');
  const tsub = await getTranslations('subcategories');
  const extra = activeFilterCount(f);
  const searching = hasAnyCriteria(f);
  const raw = await searchParams;
  const pageSize = 40;
  const limit = Math.min(400, Math.max(pageSize, Math.floor(Number(Array.isArray(raw.n) ? raw.n[0] : raw.n)) || pageSize));
  const { items, error } = searching ? await fetchListings({ q: f.q, cat: f.cat, filters: extra ? f : undefined, limit }) : { items: [], error: false };
  return (
    <PgShell activeCat={f.cat}>
      <div className="wrap two">
        <PgSide f={f} />
        <section>
          <h1 className="sr">{f.cat ? tc(f.cat) : t('products')}</h1>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
            <div className="tabs"><button className="on" type="button">{t('products')} <span className="muted" style={{ color: 'inherit', opacity: 0.7 }} data-testid="result-count">{searching ? items.length : 0}{items.length >= limit ? '+' : ''}</span></button></div>
            {f.cat && <b style={{ fontSize: 22 }}>{tc(f.cat)}{f.sub ? ` · ${tsub(`${f.cat}.${f.sub}`)}` : ''}</b>}
            {extra > 0 && <b data-testid="filter-count" className="chip sel" style={{ height: 30, fontSize: 13 }}>· {extra}</b>}
          </div>
          {!searching ? (
            <>
              <p className="muted" style={{ marginTop: 0 }}>{t('pick')}</p>
              <div className="catpick" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 14 }}>
                {cats.map((c) => (
                  <Link key={c.id} href={`/search?cat=${c.id}`} className="catc" style={{ ['--tb' as string]: c.color, ['--tf' as string]: c.color2, minHeight: 150, textDecoration: 'none' }}>
                    <span className="ci"><Icon name={c.icon as IconName} size={22} /></span>
                    <span><b>{tc(c.id)}</b></span>
                  </Link>
                ))}
              </div>
            </>
          ) : error ? <div className="empty">{th('loadError')}</div>
            : items.length === 0 ? (
              <div className="empty" data-testid="no-results"><Icon name="search" size={44} stroke={1.5} /><p><b>{t('nothing')}</b><br />{extra ? th('noMatches') : t('tryAnother')}</p></div>
            ) : (
              <>
                <p className="muted" style={{ marginTop: 0 }}>{items.length}{items.length >= limit ? '+' : ''} {t('results')}{f.q ? ` · “${f.q}”` : ''}</p>
                <div className="grid">{await Promise.all(items.map((it, i) => <PgCard key={it.id} it={it} si={i} />))}</div>
                {items.length >= limit && limit < 400 && (
                  <p style={{ textAlign: 'center', marginTop: 22 }}>
                    <Link className="btn ghost" data-testid="more-results" href={`/search?${new URLSearchParams({ ...Object.fromEntries(Object.entries(raw).filter(([k, v]) => k !== 'n' && typeof v === 'string')) as Record<string, string>, n: String(limit + pageSize) }).toString()}`}>{t('more')}</Link>
                  </p>
                )}
              </>
            )}
        </section>
      </div>
    </PgShell>
  );
}
