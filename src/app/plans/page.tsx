import { getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
import { createClient } from '@/lib/supabase/server';
import { Plans } from './Plans';
export async function generateMetadata() { const t = await getTranslations('plans'); return { title: t('title') }; }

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
    <PgShell>
      <div className="wrap" style={{ paddingTop: 36, paddingBottom: 40 }}>
        <h1 style={{ fontSize: 'clamp(32px,4vw,48px)', textAlign: 'center', marginBottom: 12 }}>{t('title')}</h1>
        <p className="muted" style={{ textAlign: 'center', marginTop: 0, marginBottom: 28 }}>{t('intro')}</p>
        {plans.length === 0 ? <p className="empty">{t('loadError')}</p> : <Plans plans={plans} current={current} signedIn={signedIn} />}
      </div>
    </PgShell>
  );
}
