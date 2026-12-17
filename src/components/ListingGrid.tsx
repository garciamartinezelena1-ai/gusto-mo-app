import Link from 'next/link';
import { useFormatter } from 'next-intl';
import type { ListingCard } from '@/lib/listings';
import cats from '@/data/categories.json';
import { Icon, type IconName } from './Icon';

export function ListingGrid({ items }: { items: ListingCard[] }) {
  const f = useFormatter();
  return (
    <div className="cat-grid">
      {items.map((it) => {
        const c = cats.find((x) => x.id === it.category_id);
        return (
          <Link key={it.id} href={`/listing/${it.id}`} className="card-box" style={{ padding: 0, overflow: 'hidden', textDecoration: 'none', color: 'inherit' }}>
            <div style={{ aspectRatio: '1 / 1', background: `linear-gradient(135deg, ${c?.color ?? '#00C2A8'}, ${c?.color2 ?? '#008F7A'})`, display: 'grid', placeItems: 'center', color: '#fff', overflow: 'hidden' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {it.photo ? <img src={it.photo} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name={(c?.icon ?? 'dots') as IconName} size={40} stroke={1.6} />}
            </div>
            <div style={{ padding: '10px 12px 12px' }}>
              <div className="brand-font" style={{ fontSize: 16, fontWeight: 700 }}>{f.number(it.price_centavos / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })}
                {it.was && it.was > it.price_centavos && <s className="help" style={{ fontSize: 12, fontWeight: 500, marginLeft: 6, fontFamily: 'var(--font-ui)' }}>{f.number(it.was / 100, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })}</s>}</div>
              <div style={{ fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</div>
              {it.town && <div className="help" style={{ fontSize: 12 }}>{it.town}</div>}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
