import Link from 'next/link';
import { useTranslations } from 'next-intl';
import cats from '@/data/categories.json';
import type { ListingCard } from '@/lib/listings';
import { Icon, type IconName } from '@/components/Icon';

export const appPrice = (n: number) => `₱${Math.round(n / 100).toLocaleString('en-US')}`;

/** Listing card of the app (photo or category colour, price, title, place). */
export function AppCard({ it, plan }: { it: ListingCard; plan?: 'plus' | 'business' | null }) {
  const ta = useTranslations('appSearch');
  const c = cats.find((x) => x.id === it.category_id);
  const off = it.status === 'sold' ? ta('sold') : it.status === 'reserved' ? ta('reserved') : null;
  return (
    <Link href={`/app/listing/${it.id}`} className="card">
      {off && <span className={`tag${it.status === 'sold' ? ' sold' : ''}`}>{off}</span>}
      {it.photo
        ? <div className="art" style={{ height: 140, background: `#DCE6E3 url(${it.photo}) center/cover` }} />
        : <div className="art" style={{ height: 140, background: c ? `linear-gradient(140deg,${c.color},${c.color2})` : '#DCE6E3', color: '#fff' }}>{c && <Icon name={c.icon as IconName} size={48} stroke={1.6} />}</div>}
      <div className="info">
        <div className="pr">{appPrice(it.price_centavos)}{it.was && it.was > it.price_centavos ? <s style={{ fontSize: 12, fontWeight: 500, marginLeft: 6, color: 'var(--m)' }}>{appPrice(it.was)}</s> : null}</div>
        <div className="ti">{it.title}</div>
        {plan && <div style={{ marginTop: 2 }}><span className={plan === 'business' ? 'bzb' : 'plb'}>{plan === 'business' ? 'BUSINESS' : '★ PLUS'}</span></div>}
        <div className="lo">{it.place ?? it.town}</div>
      </div>
    </Link>
  );
}
