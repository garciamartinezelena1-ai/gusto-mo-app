import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
import { createClient } from '@/lib/supabase/server';
import { SellForm } from './SellForm';
import { ConfirmEmail } from './ConfirmEmail';

export default async function Sell() {
  const t = await getTranslations('sell');
  let user = null;
  let onboarded = false;
  let emailOk = false;
  let email: string | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    emailOk = Boolean(user?.email_confirmed_at || user?.phone_confirmed_at);
    email = user?.email ?? null;
    if (user) onboarded = Boolean((await supabase.from('profiles').select('onboarded').eq('id', user.id).single()).data?.onboarded);
  }
  return (
    <PgShell>
      {!user ? (
        <div className="wrap empty"><h1 className="sr">{t('title')}</h1><p>{t('signInNeeded')}</p><Link href="/signin?next=/sell" className="btn" style={{ textDecoration: 'none' }}>{t('signInGo')}</Link></div>
      ) : !onboarded ? (
        <div className="wrap empty"><p>{t('setupFirst')}</p><Link href="/setup" className="btn" style={{ textDecoration: 'none' }}>{t('setupGo')}</Link></div>
      ) : !emailOk ? <div className="wrap" style={{ paddingTop: 28, maxWidth: 560 }}><ConfirmEmail email={email} /></div> : <SellForm userId={user.id} />}
    </PgShell>
  );
}
