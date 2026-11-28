import Link from 'next/link';
import { useTranslations } from 'next-intl';
import cats from '@/data/categories.json';
import { Icon, type IconName } from './Icon';

export function CategoryGrid() {
  const t = useTranslations('categories');
  return (
    <div className="cat-grid">
      {cats.map((c) => (
        <Link key={c.id} href={`/search?cat=${c.id}`} className="cat-card" style={{ background: `linear-gradient(140deg, ${c.color}, ${c.color2})` }}>
          <Icon name={c.icon as IconName} size={30} stroke={1.8} />
          <span style={{ fontSize: 15 }}>{t(c.id)}</span>
        </Link>
      ))}
    </div>
  );
}
