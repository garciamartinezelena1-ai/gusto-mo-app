'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';

/** In-app account deletion (required by Google Play and the App Store). Calls the delete-account Edge Function. */
export function DeleteAccount() {
  const t = useTranslations('me');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const confirm = async () => {
    setBusy(true); setErr('');
    const supabase = createClient();
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) { setBusy(false); return setErr(t('deleteError')); }
    await supabase.auth.signOut();
    router.replace(window.location.pathname.startsWith('/app') ? '/app' : '/');
    router.refresh();
  };

  return (
    <>
      <button type="button" className="list-row" style={{ color: 'var(--danger)' }} onClick={() => setOpen(true)}>
        <Icon name="x" size={20} /><span style={{ flex: 1 }}>{t('deleteAccount')}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('deleteAccount')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p>{t('deleteText')}</p>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn" style={{ background: 'var(--danger)' }} disabled={busy} onClick={confirm}>{t('deleteConfirm')}</button>
          <button className="btn ghost" onClick={() => setOpen(false)}>{t('deleteCancel')}</button>
        </div>
      </Sheet>
    </>
  );
}
