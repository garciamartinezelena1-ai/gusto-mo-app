'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';

export function PostedActions({ id, title }: { id: string; title: string }) {
  const t = useTranslations('appSell');
  const [msg, setMsg] = useState('');
  const share = async () => {
    const url = `${location.origin}/listing/${id}`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url); setMsg(t('copied'));
    } catch { /* cancelled */ }
  };
  return (
    <>
      <Link href={`/app/listing/${id}`} className="btn" style={{ textDecoration: 'none', color: '#fff' }}>{t('postedView')}</Link>
      <button type="button" className="btn ghost" onClick={share}><Icon name="share" size={20} />{t('share')}</button>
      {msg && <p role="status" className="muted" style={{ margin: 0 }}>{msg}</p>}
      <Link href="/app" style={{ color: 'var(--b)', fontWeight: 700, minHeight: 44, display: 'flex', alignItems: 'center', textDecoration: 'none' }}>{t('backHome')}</Link>
    </>
  );
}
