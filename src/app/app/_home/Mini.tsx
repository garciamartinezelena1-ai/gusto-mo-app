import Link from 'next/link';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { appPrice } from '../AppCard';

export type HomeItem = { id: string; title: string; price_centavos: number; was: number | null; category_id: string; place: string | null; photo: string | null; seller_id: string };

/** Small card for the horizontal rows of the home (148px wide, like the prototype). */
export function Mini({ it, badge }: { it: HomeItem; badge?: string }) {
  const c = cats.find((x) => x.id === it.category_id);
  return (
    <Link href={`/app/listing/${it.id}`} className="mini">
      <div className="art" style={{ height: 100, background: it.photo ? `#DCE6E3 url(${it.photo}) center/cover` : c ? `linear-gradient(140deg,${c.color},${c.color2})` : '#DCE6E3', color: '#fff', borderRadius: 0 }}>
        {!it.photo && c && <Icon name={c.icon as IconName} size={40} stroke={1.7} />}
        {badge && <span style={{ position: 'absolute', left: 8, bottom: 8, background: 'rgba(255,255,255,.94)', color: '#005C4F', fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 8, letterSpacing: '.04em' }}>{badge}</span>}
      </div>
      <div style={{ padding: '8px 10px' }}>
        <div className="disp">{appPrice(it.price_centavos)}{it.was && it.was > it.price_centavos ? <s className="muted" style={{ fontSize: 11, fontWeight: 500, marginLeft: 4 }}>{appPrice(it.was)}</s> : null}</div>
        <div style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</div>
        <div style={{ fontSize: 11 }} className="muted">{it.place}</div>
      </div>
    </Link>
  );
}
