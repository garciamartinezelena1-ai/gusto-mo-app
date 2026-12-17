import Link from 'next/link';
import { useTranslations } from 'next-intl';
import cats from '@/data/categories.json';
import { Icon, type IconName } from './Icon';

export function CategoryGrid({ counts, town }: { counts?: Record<string, number>; town?: string }) {
  const t = useTranslations('categories');
  const tl = useTranslations('home');
  return (
    <div className="cat-grid">
      {cats.map((c) => (
        <Link key={c.id} href={`/search?cat=${c.id}${town ? `&town=${encodeURIComponent(town)}` : ''}`} className="cat-card" style={{ background: `linear-gradient(140deg, ${c.color}, ${c.color2})` }}>
          <Icon name={c.icon as IconName} size={30} stroke={1.8} />
          <span style={{ fontSize: 15 }}>{t(c.id)}</span>
          {counts?.[c.id] ? <small style={{ fontSize: 12, opacity: 0.9, fontWeight: 600 }}>{tl('count', { n: counts[c.id] })}</small> : null}
        </Link>
      ))}
    </div>
  );
}
