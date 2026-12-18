import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '../Icon';

export async function CategoryGrid({ twoRows = false }: { twoRows?: boolean }) {
  const tc = await getTranslations('categories');
  return (
    <div className={`catgrid${twoRows ? ' two' : ''}`}>
      {cats.map((c) => (
        <Link key={c.id} href={`/search?cat=${c.id}`} className="catc" style={{ ['--tb' as string]: c.color, ['--tf' as string]: c.color2, textDecoration: 'none' }}>
          <span className="ci"><Icon name={c.icon as IconName} size={22} /></span>
          <span><b>{tc(c.id)}</b></span>
        </Link>
      ))}
    </div>
  );
}
