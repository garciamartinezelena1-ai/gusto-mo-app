'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';

/** Sellers need a confirmed email (enforced in the database too, see migration 0016). */
export function ConfirmEmail({ email }: { email: string | null }) {
  const t = useTranslations('sell');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const resend = async () => {
    if (!email) return;
    setBusy(true); setMsg(null);
    const { error } = await createClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${location.origin}/auth/callback?next=/sell` } });
    setBusy(false);
    setMsg(error ? { ok: false, text: t('mailErr') } : { ok: true, text: t('mailSent') });
  };
  return (
    <div className="page rise" style={{ gap: 18, display: 'flex', flexDirection: 'column' }}>
      <span style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--bg-bot)', color: 'var(--brand-deep)', display: 'grid', placeItems: 'center' }}><Icon name="shield" size={28} /></span>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>{t('confirmTitle')}</h1>
      <p className="help">{t('confirmText')}</p>
      {email && <button className="btn" disabled={busy} onClick={resend}>{t('resendMail')}</button>}
      {msg && <p className={msg.ok ? 'help' : 'error'} role="status">{msg.text}</p>}
    </div>
  );
}
