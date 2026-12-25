import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { AppSellForm } from './AppSellForm';
import { AppConfirmEmail } from './AppConfirmEmail';
import { TopBar } from '../TopBar';
import { AppNav } from '../AppNav';
import './sell.css';

export const dynamic = 'force-dynamic';

export default async function AppSell() {
  const t = await getTranslations('sell');
  const ta = await getTranslations('app');
  let user = null; let onboarded = false; let emailOk = false; let email: string | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    emailOk = Boolean(user?.email_confirmed_at || user?.phone_confirmed_at);
    email = user?.email ?? null;
    if (user) onboarded = Boolean((await supabase.from('profiles').select('onboarded').eq('id', user.id).single()).data?.onboarded);
  }
  const nav = <AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />;
  if (!user) return (<><div className="view scroll"><TopBar title={t('title')} /><div className="empty"><p>{t('signInNeeded')}</p><Link href="/app/signin?next=/app/sell" className="btn" style={{ marginTop: 12 }}>{t('signInGo')}</Link></div></div>{nav}</>);
  if (!onboarded) return (<><div className="view scroll"><TopBar title={t('title')} /><div className="empty"><p>{t('setupFirst')}</p><Link href="/app/setup?next=/app/sell" className="btn" style={{ marginTop: 12 }}>{t('setupGo')}</Link></div></div>{nav}</>);
  if (!emailOk) return (<><div className="view scroll"><TopBar title={t('title')} /><AppConfirmEmail email={email} /></div>{nav}</>);
  const ta2 = await getTranslations('appSell');
  return (<div className="view scroll sell-view"><TopBar title={ta2('sellTitle')} back="/app" /><AppSellForm userId={user.id} /></div>);
}
