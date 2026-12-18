import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
import { createClient } from '@/lib/supabase/server';
import { PaymentsAdmin, type Method, type Pending } from './PaymentsAdmin';

export default async function AdminPayments() {
  const t = await getTranslations('pay');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin?next=/admin/payments');
  if ((await supabase.rpc('is_admin')).data !== true) notFound();
  const methods = ((await supabase.from('payment_methods').select('id,label,account_name,account_number,note,active').order('sort').order('created_at')).data as Method[] | null) ?? [];
  const pending = ((await supabase.rpc('admin_pending_payments')).data as Pending[] | null) ?? [];
  return (
    <PgPage title={t('aTitle')}>
      <div className="page"><PaymentsAdmin methods={methods} pending={pending} /></div>
    </PgPage>
  );
}
