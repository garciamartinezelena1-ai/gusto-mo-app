import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { createClient } from '@/lib/supabase/server';
import { DeleteAccount } from '@/app/me/DeleteAccount';
import { Ico } from "../../_b/Ico";
import { LangRow, LogoutButton, Row, VacationRow } from '../../_b/MeBits';
import '../../_b/b.css';
import { cookies } from 'next/headers';
import { ThemeRow } from '../../ThemeRow';

export const dynamic = 'force-dynamic';

/** Settings with real destinations only: profile, password, Island Break, blocked users, language, help, legal, admin (web). */
export default async function AppSettings() {
  const themeCookie = (await cookies()).get('gm_theme')?.value;
  const t = await getTranslations('appMe');
  const tm = await getTranslations('me');
  const ts = await getTranslations('safety');
  const tl = await getTranslations('legal');
  let signedIn = false; let isAdmin = false; let blocked = 0; let vacation: string | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const user = (await supabase.auth.getUser()).data.user;
    if (user) {
      signedIn = true;
      const [adm, bl, pr] = await Promise.all([
        supabase.rpc('is_admin'),
        supabase.rpc('my_blocked_users'),
        supabase.from('profiles').select('vacation_until').eq('id', user.id).maybeSingle(),
      ]);
      isAdmin = adm.data === true; blocked = ((bl.data as unknown[] | null) ?? []).length; vacation = pr.data?.vacation_until ?? null;
    }
  }
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const hd = (txt: string) => <p className="hd5">{txt}</p>;
  return (
    <div className="view scroll nonav"><TopBar title={t('settings')} back="/app/me" />
      {signedIn && <>
        {hd(t('hdAccount'))}
        <Row href="/app/me/edit" icon="user" label={t('editProfile')} />
        <Row href="/app/me/password" icon="lock" label={t('password')} />
        <VacationRow until={vacation} />
        <Row href="/app/me/blocked" icon="ban" label={tm('blockedUsers')} value={String(blocked)} />
      </>}
      {hd(t('hdPrefs'))}
      <LangRow />
      <ThemeRow initial={(() => { const v = themeCookie; return v === 'dark' || v === 'auto' ? v : 'light'; })()} />
      {hd(t('hdHelp'))}
      <Row href="/app/me/help" icon="help" label={t('helpCenter')} />
      <Row href="/community" icon="shield" label={t('safetyTips')} />
      <Row href="/terms" icon="list" label={tm('terms')} />
      <Row href="/privacy" icon="shield" label={tm('privacy')} />
      <Row href="/legal" icon="list" label={tl('hubTitle')} />
      {email && <a href={`mailto:${email}`} className="list-item"><Ico name="mail" /><span style={{ flex: 1, fontSize: 15 }}>{ts('support')}</span></a>}
      {isAdmin && <>{hd(t('hdAdmin'))}<Row href="/admin" icon="flag" label={ts('moderation')} /><Row href="/admin/payments" icon="grid" label={t('adminPayments')} /></>}
      {signedIn && (
        <div style={{ padding: '22px 16px 0', display: 'grid', gap: 10 }}>
          <LogoutButton />
          <div className="menu" style={{ margin: 0 }}><DeleteAccount /></div>
        </div>
      )}
      <p className="muted" style={{ textAlign: 'center', fontSize: 12, marginTop: 14 }}>Gusto Mo</p>
    </div>
  );
}
