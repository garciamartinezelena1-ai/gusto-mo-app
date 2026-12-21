'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { toCentavos } from '@/lib/money';
import { isNative, pickPhotos, takePhoto } from '@/lib/native';
import { Icon } from '@/components/Icon';
import { LocationPicker, placeText, type PickedPlace } from '@/components/LocationPicker';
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

export type EditInitial = {
  id: string; title: string; description: string; price: number; cat: string; sub: string; cond: (typeof CONDITIONS)[number] | '';
  place: PickedPlace; pickup: boolean; delivery: boolean; lot: boolean; photos: { path: string; position: number; url: string }[];
};

export function SellForm({ userId, initial }: { userId: string; initial?: EditInitial }) {
  const t = useTranslations('sell');
  const tc = useTranslations('categories');
  const ts = useTranslations('subcategories');
  const ts2 = useTranslations('safety');
  const f = useFormatter();
  const router = useRouter();
  const editing = !!initial;
  const [files, setFiles] = useState<File[]>([]);
  const [kept, setKept] = useState(initial?.photos ?? []);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [desc, setDesc] = useState(initial?.description ?? '');
  const [price, setPrice] = useState(initial ? String(initial.price) : '');
  const [cat, setCat] = useState(initial?.cat ?? '');
  const [sub, setSub] = useState(initial?.sub ?? '');
  const [cond, setCond] = useState<(typeof CONDITIONS)[number] | ''>(initial?.cond ?? '');
  const [place, setPlace] = useState<PickedPlace | null>(initial?.place ?? null);
  const [pickup, setPickup] = useState(initial?.pickup ?? true);
  const [delivery, setDelivery] = useState(initial?.delivery ?? false);
  const [lot, setLot] = useState(initial?.lot ?? false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const subs = cats.find((c) => c.id === cat)?.subs ?? [];
  const pesos = Number(price);
  const newId = useRef(crypto.randomUUID());
  const [attest, setAttest] = useState(Boolean(initial));
  const valid = title.trim().length >= 3 && pesos >= 0 && price !== '' && cat && sub && place?.town;

  const submit = async () => {
    if (files.length + kept.length === 0) return setErr(t('needPhoto'));
    if (!attest) return setErr(t('attestNeeded'));
    if (!valid || !place?.town) {
      const miss = [title.trim().length < 3 && t('itemTitle'), (price === '' || !(pesos >= 0)) && t('price'), !cat && t('category'), cat && !sub && t('subcategory'), !place?.town && t('place')].filter(Boolean);
      return setErr(miss.length ? t('missing', { list: miss.join(', ') }) : t('invalid'));
    }
    if (pesos > 10_000_000) return setErr(t('priceMax'));
    setBusy(true); setErr('');
    const supabase = createClient();
    const id = initial?.id ?? newId.current;
    let created = false;
    try {
      // encode every photo first: if that fails nothing has been written yet
      const blobs = await Promise.all(files.map((f) => reencode(f)));
      const { data: m } = await supabase.from('places').select('id').eq('level', 'municipality').eq('name', place.town).single();
      if (!m) throw new Error('place');
      let barangay_id: number | null = null;
      if (place.barangay) barangay_id = (await supabase.from('places').select('id').eq('level', 'barangay').eq('parent_id', m.id).eq('name', place.barangay).maybeSingle()).data?.id ?? null;

      const fields = {
        title: title.trim(), description: desc.trim() || null, price_centavos: toCentavos(pesos),
        category_id: cat, subcategory_id: sub, condition: cond || null, town_id: m.id, barangay_id,
        pickup_available: pickup, seller_delivery: delivery, is_lot: lot,
      };
      let { error } = initial
        ? await supabase.from('listings').update(fields).eq('id', id)
        : await supabase.from('listings').insert({ id, seller_id: userId, ...fields });
      // a retry after a partial failure re-sends the same id: update the row we already created
      if (error && !initial && error.code === '23505') ({ error } = await supabase.from('listings').update(fields).eq('id', id));
      if (!error && !initial) created = true;
      if (error) { setBusy(false); return setErr(error.message.includes('prohibited_item') ? t('prohibitedItem') : error.message.includes('listing_limit_reached') ? t('limit') : /price_centavos|out of range/.test(error.message) ? t('priceMax') : t('error')); }

      if (initial) {
        const gone = initial.photos.filter((p) => !kept.some((k) => k.path === p.path));
        if (gone.length) {
          await supabase.from('listing_photos').delete().eq('listing_id', id).in('path', gone.map((p) => p.path));
          await supabase.storage.from('listing-photos').remove(gone.map((p) => p.path));
        }
      }
      const start = kept.reduce((mx, p) => Math.max(mx, p.position + 1), 0);
      const stamp = Date.now();
      const rows = [];
      for (let i = 0; i < files.length; i++) {
        const path = `${userId}/${id}/${editing ? `${stamp}-` : ''}${i}.jpg`;
        const up = await supabase.storage.from('listing-photos').upload(path, blobs[i], { upsert: true, contentType: 'image/jpeg', cacheControl: '31536000' }); // unique file names: safe to cache for a year
        if (!up.error) rows.push({ listing_id: id, path, position: start + i });
      }
      const ins = rows.length ? await supabase.from('listing_photos').insert(rows) : null;
      if (rows.length < files.length || ins?.error) {
        fetch('/api/revalidate', { method: 'POST' }).catch(() => {});
        if (!editing) { setBusy(false); setErr(t('photoFail')); router.replace(`/listing/${id}/edit`); router.refresh(); return; }
        setBusy(false); return setErr(t('photoFail'));
      }
      fetch('/api/revalidate', { method: 'POST' }).catch(() => {}); // refresh the cached public feed
      router.replace(`/listing/${id}`); router.refresh();
    } catch {
      setBusy(false); setErr(t('error'));
      if (created) router.replace(`/listing/${id}/edit`); // the listing exists: finish it there instead of creating a duplicate
    }
  };

  // Live preview of the card as buyers will see it. Local object URLs only; revoked when the photo changes.
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const firstFile = files[0];
  const previewUrl = useMemo(() => (firstFile ? URL.createObjectURL(firstFile) : null), [firstFile]);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  const pPhoto = kept[0]?.url ?? previewUrl;
  const pCat = cats.find((c) => c.id === cat);
  const pPrice = Number(price);
  const pPlace = placeText(place);

  return (
    <div className="wrap">
    <div className="pdp">
    <div>
    <h1 style={{ fontSize: 34, marginBottom: 18 }}>{editing ? t('editTitle') : t('title')}</h1>
    <div className="box" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="field">
        <label>{t('photos')}</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {kept.map((p) => (
            <button key={p.path} type="button" className="icon-btn" data-testid="kept-photo" style={{ background: `var(--bg-bot) center/cover url(${p.url})`, border: '1px solid var(--line)', width: 64, height: 64 }}
              onClick={() => setKept(kept.filter((k) => k.path !== p.path))} aria-label={t('removePhoto')}><Icon name="x" /></button>
          ))}
          {files.map((f, i) => (
            <button key={`${f.name}-${f.size}-${i}`} type="button" className="icon-btn" data-testid="new-photo" style={{ background: `var(--bg-bot) center/cover url(${urls[i] ?? ''})`, border: '1px solid var(--line)', width: 64, height: 64, color: '#fff' }}
              onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`${t('removePhoto')} ${i + 1}`}><span style={{ background: 'rgba(0,0,0,.55)', borderRadius: 10, display: 'grid', placeItems: 'center', width: 22, height: 22 }}><Icon name="x" size={14} /></span></button>
          ))}
          {files.length + kept.length < 10 && (isNative() ? (
            <>
              <button type="button" className="chip" style={{ minHeight: 64 }} onClick={async () => { const f = await takePhoto(); if (f) setFiles((cur) => [...cur, f].slice(0, 10 - kept.length)); }}>
                <Icon name="cam" size={20} />{t('camera')}</button>
              <button type="button" className="chip" style={{ minHeight: 64 }} onClick={async () => { const fs = await pickPhotos(10 - files.length - kept.length); if (fs.length) setFiles((cur) => [...cur, ...fs].slice(0, 10 - kept.length)); }}>
                <Icon name="plus" size={20} />{t('gallery')}</button>
            </>
          ) : (
            <label className="chip" style={{ minHeight: 64, cursor: 'pointer' }}>
              <Icon name="cam" size={20} />{t('addPhotos')}
              <input type="file" accept="image/*" multiple style={{ display: 'none' }}
                onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 10 - kept.length))} />
            </label>
          ))}
        </div>
      </div>
      <div className="field"><label htmlFor="t">{t('itemTitle')}</label><input id="t" className="input" maxLength={100} value={title} placeholder={t('itemTitlePh')} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor="d">{t('description')}</label><textarea id="d" className="input" rows={4} maxLength={2000} value={desc} placeholder={t('descriptionPh')} onChange={(e) => setDesc(e.target.value)} /></div>
      <div className="field"><label htmlFor="p">{t('price')}</label><input id="p" className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} aria-describedby="pmax" /><span id="pmax" className="help">≤ ₱10,000,000</span></div>
      <div className="field"><label htmlFor="c">{t('category')}</label>
        <select id="c" className="input" value={cat} onChange={(e) => { setCat(e.target.value); setSub(''); }}>
          <option value="">{t('pick')}</option>{cats.map((c) => <option key={c.id} value={c.id}>{tc(c.id)}</option>)}</select></div>
      {cat && <div className="field"><label htmlFor="s">{t('subcategory')}</label>
        <select id="s" className="input" value={sub} onChange={(e) => setSub(e.target.value)}>
          <option value="">{t('pick')}</option>{subs.map((s) => <option key={s} value={s}>{ts(`${cat}.${s}`)}</option>)}</select></div>}
      <div className="field"><label>{t('condition')}</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {CONDITIONS.map((c) => <button key={c} type="button" className={`chip ${cond === c ? 'sel' : ''}`} aria-pressed={cond === c} onClick={() => setCond(c)}>{t(c)}</button>)}
          <button type="button" className={`chip ${cond === '' ? 'sel' : ''}`} aria-pressed={cond === ''} onClick={() => setCond('')}>{t('noCondition')}</button>
        </div></div>
      <div className="field"><label htmlFor="pl">{t('place')}</label>
        <button id="pl" type="button" className="input" style={{ textAlign: 'left', display: 'flex', gap: 8, alignItems: 'center' }} onClick={() => setOpen(true)}>
          <Icon name="pin" size={18} /><span style={{ flex: 1 }}>{place ? placeText(place) : t('pick')}</span></button></div>
      {([['pickup', pickup, setPickup], ['delivery', delivery, setDelivery], ['lot', lot, setLot]] as const).map(([k, v, set]) => (
        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{t(k)}</span>
          <button type="button" className={`toggle ${v ? 'on' : ''}`} role="switch" aria-checked={v} aria-label={t(k)} onClick={() => set(!v)}><i /></button></div>))}
      <p className="help" role="note">{ts2('prohibited')}</p>
      {err && <p className="error" role="alert">{err}</p>}
      {!initial && (
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, lineHeight: 1.45 }}>
          <input type="checkbox" data-testid="attest" checked={attest} onChange={(e) => { setAttest(e.target.checked); setErr(''); }} style={{ width: 20, height: 20, marginTop: 2, flex: '0 0 auto' }} />
          <span>{t('attest')} <Link href="/prohibited" target="_blank">{t('attestLink')}</Link></span>
        </label>
      )}
      <button className="btn" style={{ height: 54, fontSize: 16 }} disabled={busy} onClick={submit}>{busy ? (editing ? t('saving') : t('posting')) : (editing ? t('save') : t('post'))}</button>
      <LocationPicker open={open} onClose={() => setOpen(false)} onPick={setPlace} />
    </div>
    </div>
    <aside className="sell-preview" aria-label={t('previewTitle')} style={{ position: 'sticky', top: 140 }}>
      <p className="muted" style={{ fontWeight: 700 }}>{t('previewTitle')}</p>
      <div className="card" data-testid="sell-preview" style={{ maxWidth: 300 }}>
        <div className="art" style={{ height: 180, background: pPhoto ? `#DCE6E3 url(${pPhoto}) center/cover` : '#F2F1ED', display: 'grid', placeItems: 'center', color: '#0F1D1A' }}>
          {!pPhoto && <Icon name={(pCat?.icon ?? 'cam') as 'cam'} size={65} stroke={0.9} />}
        </div>
        <div className="info">
          <div className="pr">{pPrice > 0 ? f.number(pPrice, { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }) : '—'}</div>
          <div className="ti">{title || t('itemTitlePh')}</div>
          {pPlace && <div className="lo">{pPlace}</div>}
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>{t('previewNote')}</p>
    </aside>
    </div>
    </div>
  );
}
