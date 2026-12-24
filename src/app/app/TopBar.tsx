'use client';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icon';

/** Header of inner screens: back button and title (same as the prototype). */
export function TopBar({ title, back = '/app', children }: { title?: string; back?: string; children?: React.ReactNode }) {
  const router = useRouter();
  return (
    <header className="top">
      <button type="button" className="ib" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push(back))}><Icon name="back" size={22} /></button>
      <h2 className="disp">{title}</h2>
      {children}
    </header>
  );
}
