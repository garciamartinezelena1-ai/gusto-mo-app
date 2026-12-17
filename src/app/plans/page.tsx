import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { createClient } from '@/lib/supabase/server';
import { Plans } from './Plans';

export type PlanRow = { code: 'free' | 'plus' | 'business'; price_centavos: number; monthly_credits: number; listing_limit: number; has_storefront: boolean };

export default async function PlansPage() {
  const t = await getTranslations('plans');
  let plans: PlanRow[] = []; let current: string | null = null; let signedIn = false;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    signedIn = !!(await supabase.auth.getUser()).data.user;
    plans = ((await supabase.from('plans').select('code,price_centavos,monthly_credits,listing_limit,has_storefront').eq('active', true).order('price_centavos')).data as PlanRow[] | null) ?? [];
    if (signedIn) current = ((await supabase.rpc('my_entitlements')).data as { plan: string }[] | null)?.[0]?.plan ?? null;
  }
  return (
    <div className="shell wide">
      <TopBar title={t('title')} />
      <main className="page">
        <p className="help">{t('intro')}</p>
        {plans.length === 0 ? <p className="empty">{t('loadError')}</p> : <Plans plans={plans} current={current} signedIn={signedIn} />}
        {!signedIn && <Link href="/signin" className="btn small" style={{ textDecoration: 'none' }}>{t('signIn')}</Link>}
      </main>
      <BottomNav />
    </div>
  );
}
