'use client';
import { useEffect } from 'react';

/** Sets document.title for the screen ("Title · Gusto Mo"), also after client-side navigations. */
export function PageTitle({ title }: { title?: string | null }) {
  useEffect(() => {
    if (!title) return;
    const full = `${title} · Gusto Mo`;
    document.title = full;
    // Next applies the layout title right after a client navigation: set ours again once it has.
    const id = window.setTimeout(() => { if (document.title !== full) document.title = full; }, 60);
    return () => window.clearTimeout(id);
  }, [title]);
  return null;
}
