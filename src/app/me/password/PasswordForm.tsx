'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';

export function PasswordForm() {
  const t = useTranslations('auth');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setErr(t('pwShort'));
    if (pw !== pw2) return setErr(t('pwMismatch'));
    setBusy(true); setErr('');
    const { error } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(error.message.toLowerCase().includes('different') ? t('pwSame') : t('error'));
    setDone(true); setPw(''); setPw2('');
    setTimeout(() => window.location.assign('/me'), 1200); // password changed: take them to their profile
  };
  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="field"><label htmlFor="np">{t('newPassword')}</label><input id="np" className="input" type="password" autoComplete="new-password" minLength={8} value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); setDone(false); }} /></div>
      <div className="field"><label htmlFor="np2">{t('repeatPassword')}</label><input id="np2" className="input" type="password" autoComplete="new-password" minLength={8} value={pw2} onChange={(e) => { setPw2(e.target.value); setErr(''); setDone(false); }} /></div>
      {err && <p className="error" role="alert">{err}</p>}
      {done && <p role="status" style={{ color: 'var(--b)', fontWeight: 700 }}>{t('pwSaved')}</p>}
      <button className="btn" disabled={busy || !pw || !pw2}>{t('pwSave')}</button>
    </form>
  );
}
