'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { SHOP_LIMITS, cleanShopText, validShopName } from '@/lib/shop';

type Shop = { id: string; name: string; description: string | null; location_text: string | null; opening_hours: string | null; contact: string | null };

export function EditShop({ shop }: { shop: Shop }) {
  const t = useTranslations('shop');
  const router = useRouter();
  const [v, setV] = useState({ name: shop.name, description: shop.description ?? '', location: shop.location_text ?? '', hours: shop.opening_hours ?? '', contact: shop.contact ?? '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const save = async () => {
    if (!validShopName(v.name)) return setErr(t('badName'));
    setBusy(true); setErr('');
    const { error } = await createClient().from('shops').update({
      name: v.name.trim(), description: cleanShopText(v.description, SHOP_LIMITS.description), location_text: cleanShopText(v.location, SHOP_LIMITS.location),
      opening_hours: cleanShopText(v.hours, SHOP_LIMITS.hours), contact: cleanShopText(v.contact, SHOP_LIMITS.contact) }).eq('id', shop.id);
    setBusy(false);
    if (error) return setErr(t('error'));
    router.replace(`/shop/${shop.id}`); router.refresh();
  };
  return (
    <main className="page rise">
      <div className="field"><label htmlFor="sn">{t('name')}</label><input id="sn" className="input" maxLength={SHOP_LIMITS.name} value={v.name} onChange={set('name')} /></div>
      <div className="field"><label htmlFor="sd">{t('description')}</label><textarea id="sd" className="input" rows={5} maxLength={SHOP_LIMITS.description} value={v.description} onChange={set('description')} /></div>
      <div className="field"><label htmlFor="sl">{t('area')}</label><input id="sl" className="input" maxLength={SHOP_LIMITS.location} value={v.location} placeholder={t('areaPh')} onChange={set('location')} /><p className="help">{t('areaHelp')}</p></div>
      <div className="field"><label htmlFor="sh">{t('hours')}</label><input id="sh" className="input" maxLength={SHOP_LIMITS.hours} value={v.hours} onChange={set('hours')} /></div>
      <div className="field"><label htmlFor="sc">{t('contact')}</label><input id="sc" className="input" maxLength={SHOP_LIMITS.contact} value={v.contact} onChange={set('contact')} /></div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn" disabled={busy} onClick={save}>{busy ? t('saving') : t('save')}</button>
    </main>
  );
}
