'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon, type IconName } from './Icon';

const ITEMS: { href: string; key: 'home' | 'search' | 'sell' | 'chat' | 'me'; icon: IconName }[] = [
  { href: '/', key: 'home', icon: 'home' },
  { href: '/search', key: 'search', icon: 'search' },
  { href: '/sell', key: 'sell', icon: 'plus' },
  { href: '/inbox', key: 'chat', icon: 'chat' },
  { href: '/me', key: 'me', icon: 'user' },
];

export function BottomNav() {
  const t = useTranslations('nav');
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {ITEMS.map((i) => {
        const on = i.href === '/' ? path === '/' : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={i.key === 'sell' ? 'sell' : undefined} aria-current={on ? 'page' : undefined} aria-label={t(i.key)}>
            <Icon name={i.icon} size={i.key === 'sell' ? 28 : 22} stroke={i.key === 'sell' ? 2.6 : 2} />
            {i.key !== 'sell' && <span>{t(i.key)}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
