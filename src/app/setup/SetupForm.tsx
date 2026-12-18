'use client';
import { safeNext } from '@/lib/safe-next';
import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { LocationPicker, type PickedPlace } from '@/components/LocationPicker';

export function SetupForm({ initialName, userId }: { initialName: string; userId: string }) {
  const t = useTranslations('setup');
  const tl = useTranslations('location');
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const placeLabel = place ? [place.barangay, place.town, place.freeText].filter(Boolean).join(', ') : '';
  const valid = name.trim().length >= 2 && !!place;

  const submit = async () => {
    if (name.trim().length < 2) return setErr(t('nameShort'));
    if (!place) return;
    setBusy(true); setErr('');
    try {
    const supabase = createClient();
    let avatar_path: string | undefined;
    if (photo) {
      // Re-encode through a canvas: strips EXIF/GPS metadata and caps the size before upload.
      const blob = await reencode(photo, 512);
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const up = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
      if (!up.error) avatar_path = path;
    }
    // Resolve place names to DB ids (public reference data, read-only for clients).
    let town_id: number | null = null, barangay_id: number | null = null;
    if (place.town) {
      const { data: m } = await supabase.from('places').select('id').eq('level', 'municipality').eq('name', place.town).maybeSingle();
      town_id = m?.id ?? null;
      if (place.barangay && town_id) {
        const { data: b } = await supabase.from('places').select('id').eq('level', 'barangay').eq('parent_id', town_id).eq('name', place.barangay).maybeSingle();
        barangay_id = b?.id ?? null;
      }
    }
    const { error } = await supabase.from('profiles').update({
      display_name: name.trim(), town_id, barangay_id, location_text: place.freeText, onboarded: true,
      ...(avatar_path ? { avatar_path } : {}),
    }).eq('id', userId);
    setBusy(false);
    if (error) return setErr(t('error'));
    const next = new URLSearchParams(location.search).get('next');
    router.replace(safeNext(next));
    router.refresh();
    } catch { setBusy(false); setErr(t('error')); }
  };

  return (
    <div className="box" style={{ maxWidth: 520, margin: '0 auto' }}>
      <h1 style={{ fontSize: 28, marginBottom: 16 }}>{t('title')}</h1>
      <div className="page rise" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <label style={{ width: 88, height: 88, borderRadius: 28, background: 'var(--bg-bot)', border: '1px dashed var(--brand-deep)', display: 'grid', placeItems: 'center', overflow: 'hidden', cursor: 'pointer', position: 'relative' }}>
            {preview ? <Image src={preview} alt="" fill unoptimized style={{ objectFit: 'cover' }} /> : <Icon name="cam" size={30} />}
            <input type="file" accept="image/*" className="sr-only" style={{ position: 'absolute', opacity: 0, inset: 0, cursor: 'pointer' }}
              aria-label={t('addPhoto')} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPhoto(f); setPreview(URL.createObjectURL(f)); } }} />
          </label>
          <span className="help">{t('photo')}</span>
        </div>
        <div className="field">
          <label htmlFor="name">{t('name')}</label>
          <input id="name" className="input" maxLength={50} autoComplete="name" placeholder={t('namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="loc">{t('location')}</label>
          <button id="loc" type="button" className="input" style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: 8 }} onClick={() => setOpen(true)}>
            <Icon name="pin" size={18} /><span style={{ flex: 1, color: placeLabel ? 'var(--ink)' : 'var(--muted)' }}>{placeLabel || tl('title')}</span><Icon name="chevron" size={18} />
          </button>
          <p className="help">{t('locationHint')}</p>
        </div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={!valid || busy} onClick={submit}>{t('finish')}</button>
      </div>
      <LocationPicker open={open} onClose={() => setOpen(false)} onPick={setPlace} />
    </div>
  );
}

async function reencode(file: File, max: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.85));
}
