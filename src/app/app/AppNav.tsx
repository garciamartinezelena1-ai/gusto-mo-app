'use client';
import { usePathname, useRouter } from 'next/navigation';
import { Icon } from '@/components/Icon';

type Tab = { href: string; label: string; icon: 'home' | 'search' | 'chat' | 'user'; badge?: number };

/** Bottom bar of the app: four tabs and the round Sell button in the middle (same layout as the prototype). */
export function AppNav({ labels, unread = 0 }: { labels: { home: string; search: string; sell: string; chat: string; me: string }; unread?: number }) {
  const path = usePathname() ?? '/app';
  const router = useRouter();
  const on = (h: string) => (h === '/app' ? path === '/app' : path === h || path.startsWith(h + '/'));
  const b = (t: Tab) => (
    <button key={t.href} type="button" className={on(t.href) ? 'on' : ''} onClick={() => router.push(t.href)} aria-current={on(t.href) ? 'page' : undefined}>
      <Icon name={t.icon} size={22} />
      <span>{t.label}</span>
      {t.badge ? <span className="badge">{t.badge > 9 ? '9+' : t.badge}</span> : null}
    </button>
  );
  return (
    <nav className="nav" aria-label="Gusto Mo">
      {b({ href: '/app', label: labels.home, icon: 'home' })}
      {b({ href: '/app/search', label: labels.search, icon: 'search' })}
      <button type="button" onClick={() => router.push('/app/sell')} aria-label={labels.sell}>
        <span className="sellb"><Icon name="plus" size={26} stroke={2.4} /></span>
        <span>{labels.sell}</span>
      </button>
      {b({ href: '/app/inbox', label: labels.chat, icon: 'chat', badge: unread })}
      {b({ href: '/app/me', label: labels.me, icon: 'user' })}
    </nav>
  );
}
