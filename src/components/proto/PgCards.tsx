import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import type { ListingCard } from '@/lib/listings';
import { Icon, type IconName } from '../Icon';

/** One listing card, same markup and classes as the design. Real photo when there is one, category icon otherwise. */
export async function PgCard({ it, si = 0 }: { it: ListingCard; si?: number }) {
  const f = await getFormatter();
  const tc = await getTranslations('categories');
  const tl = await getTranslations('listing.status');
  const c = cats.find((x) => x.id === it.category_id);
  const price = (n: number) => f.number(n / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
  return (
    <div className="card rv in" style={{ ['--si' as string]: si }}>
      {(it.status === 'reserved' || it.status === 'sold') && <span className={`tag ${it.status === 'sold' ? 'sold' : 'res'}`}>{tl(it.status).toUpperCase()}</span>}
      <Link className="open" href={`/listing/${it.id}`} aria-label={it.title}>
        {it.photo
          ? <div className="art" style={{ height: 180, background: `#DCE6E3 url(${it.photo}) center/cover` }} />
          : <div className="art still" style={{ height: 180, background: '#F2F1ED', ['--tf' as string]: '#0F1D1A' }}>{c && <Icon name={c.icon as IconName} size={65} stroke={0.9} />}</div>}
        <div className="info">
          <div className="pr">{price(it.price_centavos)}{it.was && it.was > it.price_centavos ? <s style={{ fontSize: 13, fontWeight: 500, marginLeft: 6, color: 'var(--m)' }}>{price(it.was)}</s> : null}</div>
          <div className="ti">{it.title}</div>
          <div className="lo">{[it.place ?? it.town, c ? tc(c.id) : null].filter(Boolean).join(' · ')}</div>
        </div>
      </Link>
    </div>
  );
}
