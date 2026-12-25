'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { SHOP_LIMITS, cleanShopText, validShopName } from '@/lib/shop';
import '../sell/sell.css';

export type ShopInit = { id: string; name: string; description: string | null; location_text: string | null; opening_hours: string | null; contact: string | null };

/** Business profile: opens a shop (create_shop) or edits the one you own. Same rules as the website's /shop/new and /shop/edit. */
export function ShopForm({ shop }: { shop?: ShopInit }) {
  const t = useTranslations('shop');
  const a = useTranslations('appSell');
  const tau = useTranslations('appAudit');
  const router = useRouter();
  const [v, setV] = useState({ name: shop?.name ?? '', description: shop?.description ?? '', location: shop?.location_text ?? '', hours: shop?.opening_hours ?? '', contact: shop?.contact ?? '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const submit = async () => {
    if (!validShopName(v.name)) return setErr(t('badName'));
    setBusy(true); setErr('');
    const supabase = createClient();
    let id = shop?.id;
    if (!id) {
      const { data, error } = await supabase.rpc('create_shop', { p_name: v.name.trim() });
      if (error || !data) { setBusy(false); return setErr(error?.message?.includes('plan_required') ? a('shopPlanNeeded') : error?.message?.includes('prohibited_item') ? tau('prohibitedText') : t('error')); }
      id = data as string;
    }
    const { error } = await supabase.from('shops').update({
      name: v.name.trim(), description: cleanShopText(v.description, SHOP_LIMITS.description), location_text: cleanShopText(v.location, SHOP_LIMITS.location),
      opening_hours: cleanShopText(v.hours, SHOP_LIMITS.hours), contact: cleanShopText(v.contact, SHOP_LIMITS.contact) }).eq('id', id);
    setBusy(false);
    if (error) return setErr(error.message?.includes('prohibited_item') ? tau('prohibitedText') : t('error'));
    router.replace(`/app/shop/${id}`); router.refresh();
  };
  return (
    <>
      <div className="sell-body">
        <div className="field"><label htmlFor="sn">{a('shopName')}</label><input id="sn" maxLength={SHOP_LIMITS.name} placeholder={a('shopNamePh')} value={v.name} onChange={set('name')} /></div>
        <div className="field"><label htmlFor="sd">{a('shopDesc')}</label><textarea id="sd" rows={4} maxLength={SHOP_LIMITS.description} placeholder={a('shopDescPh')} value={v.description} onChange={set('description')} /></div>
        <div className="field"><label htmlFor="sl">{a('shopArea')}</label><input id="sl" maxLength={SHOP_LIMITS.location} placeholder={a('shopAreaPh')} value={v.location} onChange={set('location')} /><span className="muted" style={{ fontSize: 12 }}>{t('areaHelp')}</span></div>
        <div className="field"><label htmlFor="sh">{a('shopHours')}</label><input id="sh" maxLength={SHOP_LIMITS.hours} placeholder={a('shopHoursPh')} value={v.hours} onChange={set('hours')} /></div>
        <div className="field"><label htmlFor="sc">{a('shopContact')}</label><input id="sc" maxLength={SHOP_LIMITS.contact} placeholder={a('shopContactPh')} value={v.contact} onChange={set('contact')} /></div>
        {err && <p className="error" role="alert">{err}</p>}
      </div>
      <div className="sell-bar"><button className="btn" disabled={busy} onClick={submit}>{busy ? t('saving') : shop ? a('shopSave') : a('shopCreate')}</button></div>
    </>
  );
}
