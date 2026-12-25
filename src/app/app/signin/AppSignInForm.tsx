'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient, hasSupabase } from '@/lib/supabase/client';
import { parseIdentifier, type Identifier } from '@/lib/identifier';
import { OtpBoxes } from '@/components/OtpBoxes';
import { isNative } from '@/lib/native';

type Step = 'id' | 'code' | 'confirm' | 'reset';
type Mode = 'password' | 'link';

const LINK_FAILED = '\u0000link-failed';
export function AppSignInForm({ next = '/app', linkFailed = false }: { next?: string; linkFailed?: boolean }) {
  const t = useTranslations('auth');
  const c = useTranslations('common');
  const a = useTranslations('appSell');
  const au = useTranslations('appAudit');
  const router = useRouter();
  const [step, setStep] = useState<Step>('id');
  const [mode, setMode] = useState<Mode>('password');
  const [signup, setSignup] = useState(false);
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [raw, setRaw] = useState('');
  const [ident, setIdent] = useState<Identifier>({ kind: 'invalid' });
  const [reset, setReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(linkFailed ? LINK_FAILED : '');
  const shownErr = err === LINK_FAILED ? t('linkFailed') : err; // translated at render, so it follows a language switch
  const [cool, setCool] = useState(0);
  const [needConfirm, setNeedConfirm] = useState(false);
  const [info, setInfo] = useState('');

  useEffect(() => { if (cool <= 0) return; const id = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(id); }, [cool]);

  const send = async (id: Identifier) => {
    if (id.kind !== 'email') return setErr(t('needEmail'));
    if (!hasSupabase()) return setErr(t('notConfigured'));
    setBusy(true); setErr('');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({ email: id.value, options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (error) return setErr(/signups? not allowed|not found/i.test(error.message) ? t('noAccountFound') : /rate/i.test(error.message) ? t('rateLimit') : t('error'));
    setIdent(id); setStep('code'); setCool(45); setReset((n) => n + 1);
  };

  const emailOnly = (): string | null => { const id = parseIdentifier(raw); if (id.kind !== 'email') { setErr(t('needEmail')); return null; } return id.value; };

  const passwordLogin = async () => {
    const email = emailOnly(); if (!email) return;
    if (pw.length < 8) return setErr(t('pwShort'));
    if (!hasSupabase()) return setErr(t('notConfigured'));
    setBusy(true); setErr('');
    const { error } = await createClient().auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) { const nc = error.message.toLowerCase().includes('not confirmed'); setNeedConfirm(nc); return setErr(nc ? t('notConfirmed') : t('wrongLogin')); }
    router.replace(`/app/setup?next=${encodeURIComponent(next)}`); router.refresh();
  };

  const passwordSignUp = async () => {
    const email = emailOnly(); if (!email) return;
    if (pw.length < 8) return setErr(t('pwShort'));
    if (!hasSupabase()) return setErr(t('notConfigured'));
    setBusy(true); setErr('');
    const { data, error } = await createClient().auth.signUp({ email, password: pw, options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (error) return setErr(error.message.toLowerCase().includes('rate') ? t('rateLimit') : t('error'));
    if (data.session) { router.replace(`/app/setup?next=${encodeURIComponent(next)}`); router.refresh(); return; }
    // Supabase answers "ok" for an email that already has an account but sends nothing: tell the person to sign in.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) { setSignup(false); return setErr(t('alreadyExists')); }
    setCool(45);
    // Supabase hides whether the email already exists; with "confirm email" on, no session comes back yet.
    setIdent({ kind: 'email', value: email }); setStep('confirm');
  };

  const resendConfirm = async () => {
    const email = ident.kind === 'email' ? ident.value : emailOnly(); if (!email) return;
    setBusy(true); setErr(''); setInfo('');
    const { error } = await createClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    setBusy(false);
    if (error) return setErr(error.message.toLowerCase().includes('rate') ? t('rateLimit') : t('error'));
    setCool(45); setInfo(t('resent'));
  };

  const forgot = async () => {
    const email = emailOnly(); if (!email) return;
    if (!hasSupabase()) return setErr(t('notConfigured'));
    setBusy(true); setErr('');
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/app/me/password` });
    setBusy(false);
    if (error) return setErr(error.message.toLowerCase().includes('rate') ? t('rateLimit') : t('error'));
    setIdent({ kind: 'email', value: email }); setStep('reset');
  };

  const verify = async (code: string) => {
    if (ident.kind === 'invalid') return;
    setBusy(true); setErr('');
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp(
      ident.kind === 'email' ? { email: ident.value, token: code, type: 'email' } : { phone: ident.value, token: code, type: 'sms' });
    setBusy(false);
    if (error) { setReset((n) => n + 1); return setErr(t('wrongCode')); }
    router.replace(`/app/setup?next=${encodeURIComponent(next)}`);
    router.refresh();
  };

  const google = async () => {
    if (!hasSupabase()) return setErr(t('notConfigured'));
    const supabase = createClient();
    if (isNative()) {
      // Google blocks OAuth inside embedded WebViews: open the system browser and come back through the deep link.
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback?native=1`, skipBrowserRedirect: true } });
      if (error || !data.url) return setErr(t('error'));
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: data.url });
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    if (error) setErr(t('error'));
  };

  return (
    <div style={{ padding: '10px 24px 24px' }}><div>
      <div style={{ gap: 20, display: 'flex', flexDirection: 'column' }}>
        {step === 'id' ? (
          <form onSubmit={(e) => { e.preventDefault(); if (mode === 'link') send(parseIdentifier(raw)); else if (signup) passwordSignUp(); else passwordLogin(); }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h1 className="disp" style={{ fontSize: 27, margin: 0 }}>{signup ? t('createTitle') : a('signinTitle')}</h1>
            {!signup && <div className="tabs" role="tablist" aria-label={t('title')}>
              <button type="button" role="tab" aria-selected={mode === 'password'} className={mode === 'password' ? 'on' : ''} onClick={() => { setMode('password'); setErr(''); }}>{t('tabPassword')}</button>
              <button type="button" role="tab" aria-selected={mode === 'link'} className={mode === 'link' ? 'on' : ''} onClick={() => { setMode('link'); setErr(''); }}>{t('tabLink')}</button>
            </div>}
            <p className="muted">{signup ? t('signupText') : mode === 'password' ? t('subtitlePw') : t('subtitle')}</p>
            <div className="field">
              <label htmlFor="id">{mode === 'password' ? t('emailField') : t('field')}</label>
              <input id="id"  inputMode="email" type={mode === 'password' ? 'email' : 'text'} autoComplete="username" autoCapitalize="none" autoCorrect="off"
                placeholder={mode === 'password' ? 'email@example.com' : t('placeholder')} value={raw} onChange={(e) => { setRaw(e.target.value); setErr(''); }} />
            </div>
            {mode === 'password' && (
              <div className="field">
                <label htmlFor="pw">{t('password')}</label>
                <div style={{ position: 'relative' }}>
                  <input id="pw"  type={showPw ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} style={{ paddingRight: 84 }} />
                  <button type="button" className="ghost" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}
                    style={{ position: 'absolute', right: 6, top: 6, height: 36, padding: '0 12px', border: 0, borderRadius: 10, fontWeight: 700, fontSize: 13 }}>{showPw ? t('hide') : t('show')}</button>
                </div>
                {signup && <p className="muted" style={{ marginTop: 6 }}>{t('pwHint')}</p>}
              </div>)}
            {shownErr && <p className="error" role="alert">{shownErr}</p>}
            {needConfirm && !signup && <button type="button" className="btn ghost" disabled={busy || cool > 0} onClick={resendConfirm}>{cool > 0 ? t('resendIn', { s: cool }) : t('resendConfirm')}</button>}
            {info && <p className="muted" role="status">{info}</p>}
            {mode === 'password' ? (
              signup ? (
                <>
                  <button className="btn" disabled={busy || !raw.trim() || !pw}>{t('createAccount')}</button>
                  <p className="muted" style={{ textAlign: 'center' }}>{t('haveAccount')} <button type="button" className="linkbtn" onClick={() => { setSignup(false); setErr(''); }} style={{ background: 'none', border: 0, color: 'var(--b)', fontWeight: 700 }}>{t('title')}</button></p>
                </>
              ) : (
                <>
                  <button className="btn" disabled={busy || !raw.trim() || !pw}>{t('signIn')}</button>
                  <button type="button" className="linkbtn" disabled={busy} onClick={forgot} style={{ background: 'none', border: 0, color: 'var(--b)', fontWeight: 700, textAlign: 'center' }}>{t('forgot')}</button>
                  <p className="muted" style={{ textAlign: 'center' }}>{t('noAccount')} <button type="button" className="linkbtn" onClick={() => { setSignup(true); setErr(''); }} style={{ background: 'none', border: 0, color: 'var(--b)', fontWeight: 700 }}>{t('createAccount')}</button></p>
                </>
              )
            ) : (
              <>
                <button className="btn" disabled={busy || !raw.trim()}>{t('sendCode')}</button>
                <p className="muted" style={{ textAlign: 'center' }}>{t('noAccount')} <button type="button" className="linkbtn" onClick={() => { setMode('password'); setSignup(true); setErr(''); }} style={{ background: 'none', border: 0, color: 'var(--b)', fontWeight: 700 }}>{t('createAccount')}</button></p>
              </>
            )}
            {process.env.NEXT_PUBLIC_GOOGLE_LOGIN !== 'off' && (
              <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--m)', fontSize: 13 }}><span style={{ flex: 1, height: 1, background: 'var(--line)' }} />{c('or')}<span style={{ flex: 1, height: 1, background: 'var(--line)' }} /></div>
            <button type="button" className="btn ghost" onClick={google} style={{ color: 'var(--bb)' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.700 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.500-1 7.300-2.700l-3.500-2.700c-1 .7-2.200 1-3.800 1-2.900 0-5.400-2-6.300-4.600H2.100v2.800A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.700 14c-.2-.7-.4-1.300-.4-2s.1-1.400.4-2V7.200H2.100a11 11 0 0 0 0 9.600z"/><path fill="#EA4335" d="M12 5.400c1.600 0 3.100.6 4.200 1.700l3.100-3.100A11 11 0 0 0 2.100 7.200L5.700 10c.9-2.600 3.400-4.600 6.300-4.600z"/></svg>
              {t('google')}
            </button>
              </>
            )}
            <p className="muted" style={{ textAlign: 'center' }}>
              {t.rich('terms', { terms: (chunks) => <Link href="/terms">{chunks}</Link>, privacy: (chunks) => <Link href="/privacy">{chunks}</Link> })}
            </p>
            {process.env.NEXT_PUBLIC_SUPPORT_EMAIL && (
              <p className="muted" style={{ textAlign: 'center' }}>{t('troubleHelp')} <a href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL}`}>{process.env.NEXT_PUBLIC_SUPPORT_EMAIL}</a></p>
            )}
          </form>
        ) : step === 'confirm' || step === 'reset' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h1 className="disp" style={{ fontSize: 27, margin: 0 }}>{t('emailTitle')}</h1>
            <p className="muted" data-testid="email-link-note">{step === 'confirm' ? t('confirmText', { to: ident.kind === 'email' ? ident.value : '' }) : t('resetText', { to: ident.kind === 'email' ? ident.value : '' })}</p>
            {shownErr && <p className="error" role="alert">{shownErr}</p>}
            {info && <p className="muted" role="status">{info}</p>}
            {step === 'confirm' && <button className="btn" onClick={() => { setStep('id'); setSignup(false); setErr(''); setInfo(''); }}>{t('confirmedLogin')}</button>}
            {step === 'confirm' && <button className="btn ghost" disabled={cool > 0 || busy} onClick={resendConfirm}>{cool > 0 ? t('resendIn', { s: cool }) : t('resendConfirm')}</button>}
            <button className="btn ghost" onClick={() => { setStep('id'); setErr(''); setInfo(''); }}>{au('changeEmail')}</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h1 className="disp" style={{ fontSize: 27, margin: 0 }}>{ident.kind === 'email' ? t('emailTitle') : t('codeTitle')}</h1>
            {ident.kind === 'email'
              ? <p className="muted" data-testid="email-link-note">{t('emailText', { to: ident.value })}</p>
              : <>
                <p className="muted">{t('codeSent', { to: ident.kind === 'invalid' ? '' : ident.value })}</p>
                <OtpBoxes onComplete={verify} disabled={busy} resetKey={reset} label={t('codeTitle')} />
              </>}
            {shownErr && <p className="error" role="alert">{shownErr}</p>}
            <button className="btn ghost" disabled={cool > 0 || busy} onClick={() => send(ident)}>{cool > 0 ? t('resendIn', { s: cool }) : t('resend')}</button>
            <button className="btn ghost" onClick={() => { setStep('id'); setErr(''); }}>{au('changeEmail')}</button>
          </div>
        )}
      </div>
    </div>
  </div>
  );
}
