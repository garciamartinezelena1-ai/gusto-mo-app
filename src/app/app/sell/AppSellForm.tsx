'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { toCentavos } from '@/lib/money';
import { isNative, pickPhotos, takePhoto } from '@/lib/native';
import { Icon, type IconName } from '@/components/Icon';
import { AppCard } from '../AppCard';
import './sell.css';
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

export function AppSellForm({ userId, initial }: { userId: string; initial?: EditInitial }) {
  const t = useTranslations('sell');
  const a = useTranslations('appSell');
  const tc = useTranslations('categories');
  const ts = useTranslations('subcategories');
  const ts2 = useTranslations('safety');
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

  const sending = useRef(false); // a fast double tap must not publish (or upload the photos) twice
  const submit = async () => {
    if (sending.current) return;
    sending.current = true;
    try { await submitInner(); } finally { sending.current = false; }
  };
  const submitInner = async () => {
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
        if (!editing) { setBusy(false); setErr(t('photoFail')); router.replace(`/app/listing/${id}/edit`); router.refresh(); return; }
        setBusy(false); return setErr(t('photoFail'));
      }
      fetch('/api/revalidate', { method: 'POST' }).catch(() => {}); // refresh the cached public feed
      if (initial) router.replace(`/app/listing/${id}`); else router.replace(`/app/sell/posted?id=${id}`);
      router.refresh();
    } catch {
      setBusy(false); setErr(t('error'));
      if (created) router.replace(`/app/listing/${id}/edit`); // the listing exists: finish it there instead of creating a duplicate
    }
  };

  // Live preview of the card as buyers will see it. Local object URLs only; revoked when the photo changes.
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const cover = kept[0]?.url ?? urls[0] ?? null;
  const total = files.length + kept.length;
  const addFiles = (fs: File[]) => setFiles((cur) => [...cur, ...fs].slice(0, 10 - kept.length));
  const Toggle = ({ k, v, set, tt, ss }: { k: string; v: boolean; set: (b: boolean) => void; tt: string; ss: string }) => (
    <button type="button" data-testid={`tg-${k}`} className="box sell-tg" role="switch" aria-checked={v} onClick={() => set(!v)}>
      <span style={{ flex: 1, fontSize: 14 }}><b>{tt}</b><br /><span className="muted" style={{ fontSize: 12 }}>{ss}</span></span>
      <span className={`toggle ${v ? 'on' : ''}`}><i /></span>
    </button>);

  return (
    <>
    <div className="sell-body">
      <div>
        <div className="sell-head"><b>{a('photos')}</b><span className="muted">{a('photoCount', { n: total, max: 10 })}</span></div>
        <div className="sell-photos">
          {total < 10 && (isNative() ? (
            <>
              <button type="button" className="sell-add" onClick={async () => { const f = await takePhoto(); if (f) addFiles([f]); }}><Icon name="cam" size={24} />{t('camera')}</button>
              <button type="button" className="sell-add" onClick={async () => { const fs = await pickPhotos(10 - total); if (fs.length) addFiles(fs); }}><Icon name="plus" size={24} />{t('gallery')}</button>
            </>
          ) : (
            <label className="sell-add"><Icon name="cam" size={24} />{a('add')}
              <input type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} /></label>
          ))}
          {kept.map((p, i) => (
            <div key={p.path} className="sell-ph" data-testid="kept-photo" style={{ background: `var(--bg) center/cover url(${p.url})` }}>
              {i === 0 && <span className="tag" style={{ left: 4, top: 'auto', bottom: 4, fontSize: 9 }}>{a('cover')}</span>}
              <button type="button" className="sell-x" onClick={() => setKept(kept.filter((k) => k.path !== p.path))} aria-label={t('removePhoto')}><Icon name="x" size={14} stroke={2.5} /></button>
            </div>))}
          {files.map((f, i) => (
            <div key={`${f.name}-${f.size}-${i}`} className="sell-ph" data-testid="new-photo" style={{ background: `var(--bg) center/cover url(${urls[i] ?? ''})` }}>
              {kept.length === 0 && i === 0 && <span className="tag" style={{ left: 4, top: 'auto', bottom: 4, fontSize: 9 }}>{a('cover')}</span>}
              <button type="button" className="sell-x" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`${t('removePhoto')} ${i + 1}`}><Icon name="x" size={14} stroke={2.5} /></button>
            </div>))}
        </div>
        <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>{a('tip')}</p>
      </div>
      <div className="field"><label htmlFor="t">{a('whatSell')}</label><input id="t" maxLength={100} value={title} placeholder={a('whatSellPh')} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="field"><label>{a('category')}</label>
        <div className="sell-chips">{cats.map((c) => (
          <button key={c.id} type="button" className={`chip ${cat === c.id ? 'sel' : ''}`} aria-pressed={cat === c.id} onClick={() => { setCat(c.id); setSub(''); }}><Icon name={c.icon as IconName} size={16} />{tc(c.id)}</button>))}</div></div>
      {cat && <div className="field"><label>{a('subcategory')}</label>
        <div className="sell-chips">{subs.map((x) => (
          <button key={x} type="button" className={`chip ${sub === x ? 'sel' : ''}`} aria-pressed={sub === x} onClick={() => setSub(x)}>{ts(`${cat}.${x}`)}</button>))}</div></div>}
      <div className="field"><label htmlFor="p">{a('price')}</label>
        <div style={{ position: 'relative' }}><span style={{ position: 'absolute', left: 14, top: 13, fontWeight: 700, fontSize: 17 }}>₱</span>
          <input id="p" inputMode="decimal" placeholder="0" style={{ paddingLeft: 32 }} value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} aria-describedby="pmax" /></div>
        <span id="pmax" className="muted" style={{ fontSize: 12 }}>{a('priceMax')}</span></div>
      <div className="field"><label>{a('condition')}</label>
        <div className="sell-chips">{CONDITIONS.map((c) => <button key={c} type="button" className={`chip ${cond === c ? 'sel' : ''}`} aria-pressed={cond === c} onClick={() => setCond(cond === c ? '' : c)}>{t(c)}</button>)}</div></div>
      <div className="field"><label htmlFor="d">{a('description')}</label><textarea id="d" rows={4} maxLength={2000} value={desc} placeholder={a('descPh')} onChange={(e) => setDesc(e.target.value)} /></div>
      <div className="field"><label htmlFor="pl">{a('meetup')}</label>
        <button id="pl" type="button" className="sell-sel" onClick={() => setOpen(true)}>
          <Icon name="pin" size={18} /><span style={{ flex: 1, color: place ? 'var(--t)' : 'var(--m)' }}>{place ? placeText(place) : a('meetupPh')}</span><Icon name="down" size={18} /></button></div>
      <Toggle k="pickup" v={pickup} set={setPickup} tt={a('pickupT')} ss={a('pickupS')} />
      <Toggle k="delivery" v={delivery} set={setDelivery} tt={a('delivT')} ss={a('delivS')} />
      <Toggle k="lot" v={lot} set={setLot} tt={a('lotT')} ss={a('lotS')} />
      <div className="box" style={{ display: 'flex', alignItems: 'center', gap: 12, borderStyle: 'dashed', opacity: 0.8 }}>
        <Icon name="truck" size={24} /><span style={{ flex: 1, fontSize: 14 }}><b>{a('gmDelT')}</b><br /><span className="muted" style={{ fontSize: 12 }}>{a('gmDelS')}</span></span><span className="soon">{a('soon')}</span></div>
      {(title.trim() || cover) && (
        <div className="field" data-testid="sell-preview"><label>{a('preview')}</label>
          <div style={{ width: 200, pointerEvents: 'none' }} aria-hidden>
            <AppCard it={{ id: 'preview', title: title.trim() || '…', price_centavos: toCentavos(Number.isFinite(pesos) ? pesos : 0), status: 'available', category_id: cat, created_at: '', town: place?.town ?? null, place: place ? placeText(place) : null, photo: cover }} />
          </div>
          <span className="muted" style={{ fontSize: 12 }}>{a('previewNote')}</span></div>)}
      <p className="muted" role="note" style={{ fontSize: 12, margin: 0 }}>{ts2('prohibited')}</p>
      {!initial && (
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.45 }}>
          <input type="checkbox" data-testid="attest" checked={attest} onChange={(e) => { setAttest(e.target.checked); setErr(''); }} style={{ width: 20, height: 20, minHeight: 0, marginTop: 2, flex: '0 0 auto', padding: 0 }} />
          <span>{t('attest')} <Link href="/prohibited" target="_blank">{t('attestLink')}</Link></span>
        </label>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
    <div className="sell-bar"><button className="btn" disabled={busy} onClick={submit}>{busy ? (editing ? a('saving') : a('posting')) : (editing ? a('save') : a('post'))}</button></div>
    <LocationPicker open={open} onClose={() => setOpen(false)} onPick={setPlace} />
    </>
  );
}
