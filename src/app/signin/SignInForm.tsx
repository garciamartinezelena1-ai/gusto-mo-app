'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient, hasSupabase } from '@/lib/supabase/client';
import { parseIdentifier, type Identifier } from '@/lib/identifier';
import { TopBar } from '@/components/TopBar';
import { Wordmark } from '@/components/Logo';

type Step = 'id' | 'code';

export function SignInForm() {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const router = useRouter();
  const [step, setStep] = useState<Step>('id');
  const [raw, setRaw] = useState('');
  const [ident, setIdent] = useState<Identifier>({ kind: 'invalid' });
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [cool, setCool] = useState(0);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => { if (cool <= 0) return; const id = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(id); }, [cool]);

  const send = async (id: Identifier) => {
    if (id.kind === 'invalid') return setErr(t('invalid'));
    if (!hasSupabase()) return setErr(t('notConfigured'));
    setBusy(true); setErr('');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp(
      id.kind === 'email' ? { email: id.value, options: { shouldCreateUser: true } } : { phone: id.value, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setErr(t('error'));
    setIdent(id); setStep('code'); setCool(45); setDigits(Array(6).fill(''));
    setTimeout(() => refs.current[0]?.focus(), 50);
  };

  const verify = async (code: string) => {
    if (ident.kind === 'invalid') return;
    setBusy(true); setErr('');
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp(
      ident.kind === 'email' ? { email: ident.value, token: code, type: 'email' } : { phone: ident.value, token: code, type: 'sms' });
    setBusy(false);
    if (error) { setDigits(Array(6).fill('')); refs.current[0]?.focus(); return setErr(t('wrongCode')); }
    router.replace('/setup');
    router.refresh();
  };

  const onDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, '');
    if (clean.length > 1) { // paste of the whole code
      const next = clean.slice(0, 6).split('').concat(Array(6).fill('')).slice(0, 6);
      setDigits(next);
      if (clean.length >= 6) verify(clean.slice(0, 6));
      return;
    }
    const next = [...digits]; next[i] = clean; setDigits(next);
    if (clean && i < 5) refs.current[i + 1]?.focus();
    if (next.every(Boolean)) verify(next.join(''));
  };

  const google = async () => {
    if (!hasSupabase()) return setErr(t('notConfigured'));
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback` } });
    if (error) setErr(t('error'));
  };

  return (
    <div className="shell no-nav">
      <TopBar fallbackHref="/welcome" />
      <main className="page rise" style={{ gap: 20 }}>
        <Wordmark size={26} />
        {step === 'id' ? (
          <form onSubmit={(e) => { e.preventDefault(); send(parseIdentifier(raw)); }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>{t('title')}</h1>
            <p className="help">{t('subtitle')}</p>
            <div className="field">
              <label htmlFor="id">{t('field')}</label>
              <input id="id" className="input" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off"
                placeholder={t('placeholder')} value={raw} onChange={(e) => { setRaw(e.target.value); setErr(''); }} />
            </div>
            {err && <p className="error" role="alert">{err}</p>}
            <button className="btn" disabled={busy || !raw.trim()}>{t('sendCode')}</button>
            <p className="help" style={{ textAlign: "center" }}>{c("or")}</p>
            <button type="button" className="btn ghost" onClick={google}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.700 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.500-1 7.300-2.700l-3.500-2.700c-1 .7-2.200 1-3.800 1-2.900 0-5.400-2-6.300-4.600H2.100v2.800A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.700 14c-.2-.7-.4-1.300-.4-2s.1-1.400.4-2V7.200H2.100a11 11 0 0 0 0 9.600z"/><path fill="#EA4335" d="M12 5.400c1.600 0 3.100.6 4.200 1.700l3.100-3.100A11 11 0 0 0 2.100 7.200L5.700 10c.9-2.600 3.400-4.600 6.300-4.600z"/></svg>
              {t('google')}
            </button>
            <p className="help" style={{ textAlign: 'center' }}>
              {t.rich('terms', { terms: () => <Link href="/terms">{t('termsLink')}</Link>, privacy: () => <Link href="/privacy">{t('privacyLink')}</Link> })}
            </p>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>{t('codeTitle')}</h1>
            <p className="help">{t('codeSent', { to: ident.kind === 'invalid' ? '' : ident.value })}</p>
            <div className="otp" role="group" aria-label={t('codeTitle')}>
              {digits.map((d, i) => (
                <input key={i} ref={(el) => { refs.current[i] = el; }} className="input" inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  maxLength={i === 0 ? 6 : 1} value={d} aria-label={t('digit', { n: i + 1 })} disabled={busy}
                  onChange={(e) => onDigit(i, e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus(); }} />
              ))}
            </div>
            {err && <p className="error" role="alert">{err}</p>}
            <button className="btn" disabled={busy || digits.some((x) => !x)} onClick={() => verify(digits.join(''))}>{t('verify')}</button>
            <button className="btn ghost" disabled={cool > 0 || busy} onClick={() => send(ident)}>{cool > 0 ? t('resendIn', { s: cool }) : t('resend')}</button>
            <button className="btn ghost" onClick={() => { setStep('id'); setErr(''); }}>{t('change')}</button>
          </div>
        )}
      </main>
    </div>
  );
}
