import Link from 'next/link';
import { useTranslations } from 'next-intl';
import cats from '@/data/categories.json';
import { Icon, type IconName } from './Icon';

/** Desktop-only horizontal category bar under the header (hidden on phones, where the grid is used). */
export function CategoryStrip() {
  const t = useTranslations('categories');
  const th = useTranslations('home');
  return (
    <nav className="cat-strip" aria-label={th('allCats')} data-hscroll>
      {cats.map((c) => (
        <Link key={c.id} href={`/search?cat=${c.id}`}><Icon name={c.icon as IconName} size={16} stroke={1.8} />{t(c.id)}</Link>
      ))}
    </nav>
  );
}
