'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { parseIdentifier } from '@/lib/identifier';
import { OtpBoxes } from '@/components/OtpBoxes';
import { Icon } from '@/components/Icon';

/**
 * Sellers need a verified mobile number (enforced in the database too, see migration 0007).
 * Flow: updateUser({ phone }) makes Supabase text a 6-digit code; verifyOtp(type 'phone_change') confirms it.
 */
export function VerifyPhone() {
  const t = useTranslations('sell');
  const a = useTranslations('auth');
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [raw, setRaw] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [cool, setCool] = useState(0);
  const [reset, setReset] = useState(0);

  useEffect(() => { if (cool <= 0) return; const id = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(id); }, [cool]);

  const send = async (value: string) => {
    setBusy(true); setErr('');
    const { error } = await createClient().auth.updateUser({ phone: value });
    setBusy(false);
    if (error) return setErr(a('error'));
    setPhone(value); setStep('code'); setCool(45); setReset((n) => n + 1);
  };
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseIdentifier(raw);
    if (id.kind !== 'phone') return setErr(t('needPhone'));
    send(id.value);
  };
  const verify = async (code: string) => {
    setBusy(true); setErr('');
    const { error } = await createClient().auth.verifyOtp({ phone, token: code, type: 'phone_change' });
    setBusy(false);
    if (error) { setReset((n) => n + 1); return setErr(a('wrongCode')); }
    router.refresh();
  };

  return (
    <div className="page rise" style={{ gap: 18, display: "flex", flexDirection: "column" }}>
      <span style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--bg-bot)', color: 'var(--brand-deep)', display: 'grid', placeItems: 'center' }}><Icon name="shield" size={28} /></span>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>{t('verifyTitle')}</h1>
      <p className="help">{t('verifyText')}</p>
      {step === 'phone' ? (
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label htmlFor="ph">{t('phoneLabel')}</label>
            <input id="ph" className="input" inputMode="tel" autoComplete="tel" placeholder={t('phonePh')} value={raw} onChange={(e) => { setRaw(e.target.value); setErr(''); }} />
          </div>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn" disabled={busy || !raw.trim()}>{t('sendSms')}</button>
        </form>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p className="help">{a('codeSent', { to: phone })}</p>
          <OtpBoxes onComplete={verify} disabled={busy} resetKey={reset} label={a('codeTitle')} />
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn ghost" disabled={cool > 0 || busy} onClick={() => send(phone)}>{cool > 0 ? a('resendIn', { s: cool }) : a('resend')}</button>
          <button className="btn ghost" onClick={() => { setStep('phone'); setErr(''); }}>{a('change')}</button>
        </div>
      )}
    </div>
  );
}
