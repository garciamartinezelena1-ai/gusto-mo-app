'use client';
import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** A thin bar at the top that appears the moment a link or the search form is used, until the next page arrives.
 *  Pages are rendered on a server far from some phones, so without this a tap can look like "nothing happened". */
function Bar() {
  const path = usePathname();
  const qs = useSearchParams().toString();
  const [busy, setBusy] = useState(false);
  useEffect(() => { setBusy(false); }, [path, qs]);
  useEffect(() => {
    const start = () => { setBusy(true); };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented && !(e.target as HTMLElement)?.closest?.('a')) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const href = a.getAttribute('href') ?? '';
      if (!href.startsWith('/') || href.startsWith('//') || href === location.pathname + location.search) return;
      start();
    };
    const onSubmit = (e: SubmitEvent) => { if ((e.target as HTMLFormElement)?.method === 'get') start(); };
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    const safety = setInterval(() => setBusy(false), 15000);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('submit', onSubmit); clearInterval(safety); };
  }, []);
  return busy ? <div className="gm-bar" role="progressbar" aria-label="Loading" /> : null;
}

export function NavProgress() { return <Suspense fallback={null}><Bar /></Suspense>; }
