'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';

export function RemoveListing({ listingId }: { listingId: string }) {
  const t = useTranslations('mine');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const remove = async () => {
    setBusy(true); setErr('');
    const { error } = await createClient().rpc('remove_my_listing', { p_listing: listingId });
    if (error) { setBusy(false); setErr(t('errAction')); return; }
    router.push('/me/listings');
    router.refresh();
  };
  return (
    <div style={{ marginTop: 12 }}>
      {!open ? (
        <button type="button" className="btn ghost" style={{ color: 'var(--danger, #c0392b)' }} onClick={() => setOpen(true)}>{t('actions.remove')}</button>
      ) : (
        <div role="alertdialog" aria-label={t('removeTitle')}>
          <b>{t('removeTitle')}</b>
          <p className="help" style={{ margin: '6px 0 10px' }}>{t('removeText')}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" disabled={busy} onClick={remove} style={{ background: 'var(--danger, #c0392b)' }}>{t('removeConfirm')}</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => setOpen(false)}>✕</button>
          </div>
          {err && <p className="error" role="alert">{err}</p>}
        </div>
      )}
    </div>
  );
}
