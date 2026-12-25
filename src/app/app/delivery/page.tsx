import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { DeliverySoon } from './DeliverySoon';
import './delivery.css';
import '../sell/sell.css';

export const dynamic = 'force-dynamic';

/** "Delivery, paparating na!": coming soon + waitlist (table delivery_waitlist, one row per person). */
export default async function AppDelivery() {
  const t = await getTranslations('appSell');
  let userId: string | null = null; let joined = false;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    userId = (await supabase.auth.getUser()).data.user?.id ?? null;
    if (userId) joined = Boolean((await supabase.from('delivery_waitlist').select('user_id').eq('user_id', userId).maybeSingle()).data);
  }
  return <DeliverySoon userId={userId} joined={joined} title={t('delTitle')} />;
}
