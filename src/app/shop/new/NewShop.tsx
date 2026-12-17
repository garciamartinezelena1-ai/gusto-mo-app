'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { validShopName, SHOP_LIMITS } from '@/lib/shop';

export function NewShop() {
  const t = useTranslations('shop');
  const router = useRouter();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    if (!validShopName(name)) return setErr(t('badName'));
    setBusy(true); setErr('');
    const { data, error } = await createClient().rpc('create_shop', { p_name: name.trim() });
    setBusy(false);
    if (error || !data) return setErr(error?.message?.includes('plan_required') ? t('planNeeded') : t('error'));
    router.replace('/shop/edit'); router.refresh();
  };
  return (
    <main className="page rise">
      <div className="field"><label htmlFor="nn">{t('name')}</label><input id="nn" className="input" maxLength={SHOP_LIMITS.name} value={name} onChange={(e) => setName(e.target.value)} /></div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn" disabled={busy} onClick={go}>{busy ? t('saving') : t('create')}</button>
    </main>
  );
}
