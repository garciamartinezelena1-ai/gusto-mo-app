'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { toCentavos } from '@/lib/money';
import { isNative, pickPhotos, takePhoto } from '@/lib/native';
import { Icon } from '@/components/Icon';
import { LocationPicker, type PickedPlace } from '@/components/LocationPicker';
import cats from '@/data/categories.json';

const CONDITIONS = ['brand_new', 'like_new', 'used'] as const;

/** Re-encode through a canvas: strips EXIF/GPS metadata and caps the size before upload. */
async function reencode(file: File, max = 1280): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.82));
}

export function SellForm({ userId }: { userId: string }) {
  const t = useTranslations('sell');
  const tc = useTranslations('categories');
  const ts = useTranslations('subcategories');
  const ts2 = useTranslations('safety');
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [cat, setCat] = useState('');
  const [sub, setSub] = useState('');
  const [cond, setCond] = useState<(typeof CONDITIONS)[number] | ''>('');
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [pickup, setPickup] = useState(true);
  const [delivery, setDelivery] = useState(false);
  const [lot, setLot] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const subs = cats.find((c) => c.id === cat)?.subs ?? [];
  const pesos = Number(price);
  const valid = title.trim().length >= 3 && pesos >= 0 && price !== '' && cat && sub && place?.town;

  const submit = async () => {
    if (files.length === 0) return setErr(t('needPhoto'));
    if (!valid || !place?.town) return setErr(t('invalid'));
    setBusy(true); setErr('');
    const supabase = createClient();
    const id = crypto.randomUUID();
    try {
      const { data: m } = await supabase.from('places').select('id').eq('level', 'municipality').eq('name', place.town).single();
      if (!m) throw new Error('place');
      let barangay_id: number | null = null;
      if (place.barangay) barangay_id = (await supabase.from('places').select('id').eq('level', 'barangay').eq('parent_id', m.id).eq('name', place.barangay).maybeSingle()).data?.id ?? null;

      const { error } = await supabase.from('listings').insert({
        id, seller_id: userId, title: title.trim(), description: desc.trim() || null, price_centavos: toCentavos(pesos),
        category_id: cat, subcategory_id: sub, condition: cond || null, town_id: m.id, barangay_id,
        pickup_available: pickup, seller_delivery: delivery, is_lot: lot,
      });
      if (error) { setBusy(false); return setErr(error.message.includes('listing_limit_reached') ? t('limit') : t('error')); }

      const rows = [];
      for (let i = 0; i < files.length; i++) {
        const path = `${userId}/${id}/${i}.jpg`;
        const up = await supabase.storage.from('listing-photos').upload(path, await reencode(files[i]), { contentType: 'image/jpeg', cacheControl: '31536000' }); // unique file names: safe to cache for a year
        if (!up.error) rows.push({ listing_id: id, path, position: i });
      }
      if (rows.length) await supabase.from('listing_photos').insert(rows);
      fetch('/api/revalidate', { method: 'POST' }).catch(() => {}); // refresh the cached public feed
      router.replace(`/listing/${id}`);
    } catch { setBusy(false); setErr(t('error')); }
  };

  return (
    <main className="page rise">
      <div className="field">
        <label>{t('photos')}</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {files.map((f, i) => (
            <button key={i} type="button" className="icon-btn" style={{ background: 'var(--bg-bot)', border: '1px solid var(--line)', width: 64, height: 64 }}
              onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`${f.name} ×`}><Icon name="x" /></button>
          ))}
          {files.length < 10 && (isNative() ? (
            <>
              <button type="button" className="chip" style={{ minHeight: 64 }} onClick={async () => { const f = await takePhoto(); if (f) setFiles((cur) => [...cur, f].slice(0, 10)); }}>
                <Icon name="cam" size={20} />{t('camera')}</button>
              <button type="button" className="chip" style={{ minHeight: 64 }} onClick={async () => { const fs = await pickPhotos(10 - files.length); if (fs.length) setFiles((cur) => [...cur, ...fs].slice(0, 10)); }}>
                <Icon name="plus" size={20} />{t('gallery')}</button>
            </>
          ) : (
            <label className="chip" style={{ minHeight: 64, cursor: 'pointer' }}>
              <Icon name="cam" size={20} />{t('addPhotos')}
              <input type="file" accept="image/*" multiple style={{ display: 'none' }}
                onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 10))} />
            </label>
          ))}
        </div>
      </div>
      <div className="field"><label htmlFor="t">{t('itemTitle')}</label><input id="t" className="input" maxLength={100} value={title} placeholder={t('itemTitlePh')} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor="d">{t('description')}</label><textarea id="d" className="input" rows={4} maxLength={2000} value={desc} placeholder={t('descriptionPh')} onChange={(e) => setDesc(e.target.value)} /></div>
      <div className="field"><label htmlFor="p">{t('price')}</label><input id="p" className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} /></div>
      <div className="field"><label htmlFor="c">{t('category')}</label>
        <select id="c" className="input" value={cat} onChange={(e) => { setCat(e.target.value); setSub(''); }}>
          <option value="">{t('pick')}</option>{cats.map((c) => <option key={c.id} value={c.id}>{tc(c.id)}</option>)}</select></div>
      {cat && <div className="field"><label htmlFor="s">{t('subcategory')}</label>
        <select id="s" className="input" value={sub} onChange={(e) => setSub(e.target.value)}>
          <option value="">{t('pick')}</option>{subs.map((s) => <option key={s} value={s}>{ts(`${cat}.${s}`)}</option>)}</select></div>}
      <div className="field"><label>{t('condition')}</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {CONDITIONS.map((c) => <button key={c} type="button" className="chip" aria-pressed={cond === c} onClick={() => setCond(c)}>{t(c)}</button>)}
          <button type="button" className="chip" aria-pressed={cond === ''} onClick={() => setCond('')}>{t('noCondition')}</button>
        </div></div>
      <div className="field"><label htmlFor="pl">{t('place')}</label>
        <button id="pl" type="button" className="input" style={{ textAlign: 'left', display: 'flex', gap: 8, alignItems: 'center' }} onClick={() => setOpen(true)}>
          <Icon name="pin" size={18} /><span style={{ flex: 1 }}>{place ? [place.barangay, place.town].filter(Boolean).join(', ') : t('pick')}</span></button></div>
      {([['pickup', pickup, setPickup], ['delivery', delivery, setDelivery], ['lot', lot, setLot]] as const).map(([k, v, set]) => (
        <button key={k} type="button" className="list-row" role="switch" aria-checked={v} onClick={() => set(!v)}>
          <span style={{ flex: 1 }}>{t(k)}</span>{v && <Icon name="check" />}</button>))}
      <p className="help" role="note">{ts2('prohibited')}</p>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn" disabled={busy} onClick={submit}>{busy ? t('posting') : t('post')}</button>
      <LocationPicker open={open} onClose={() => setOpen(false)} onPick={setPlace} />
    </main>
  );
}
