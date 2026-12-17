import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { SellForm } from './SellForm';
import { VerifyPhone } from './VerifyPhone';

export default async function Sell() {
  const t = await getTranslations('sell');
  let user = null;
  let onboarded = false;
  let phoneOk = false;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    phoneOk = Boolean(user?.phone_confirmed_at);
    if (user) onboarded = Boolean((await supabase.from('profiles').select('onboarded').eq('id', user.id).single()).data?.onboarded);
  }
  return (
    <div className="shell wide">
      <TopBar title={t('title')} />
      {!user ? (
        <main className="empty"><p>{t('signInNeeded')}</p><Link href="/signin" className="btn small" style={{ textDecoration: 'none' }}>{t('signInNeeded')}</Link></main>
      ) : !onboarded ? (
        <main className="empty"><p>{t('setupFirst')}</p><Link href="/setup" className="btn small" style={{ textDecoration: 'none' }}>{t('setupFirst')}</Link></main>
      ) : !phoneOk ? <VerifyPhone /> : <SellForm userId={user.id} />}
      <BottomNav />
    </div>
  );
}
