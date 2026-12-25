'use client';
import { safeNext } from '@/lib/safe-next';
import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { setLocale } from '@/app/actions';
import '../sell/sell.css';
import { createClient } from '@/lib/supabase/client';
import { Icon } from '@/components/Icon';
import { reencode } from '@/lib/image';
import { LocationPicker, placeText, type PickedPlace } from '@/components/LocationPicker';

import { PageTitle } from '../_a/PageTitle';
export function AppSetupForm({ initialName, userId }: { initialName: string; userId: string }) {
  const t = useTranslations('setup');
  const a = useTranslations('appSell');
  const tau = useTranslations('appAudit');
  const tl2 = useTranslations('languages');
  const locale = useLocale();
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const placeLabel = placeText(place);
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
      if (up.error) { setBusy(false); return setErr(t('photoErr')); }
      avatar_path = path;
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
    if (error) return setErr(error.message?.includes('prohibited_item') ? tau('prohibitedText') : t('error'));
    const next = new URLSearchParams(location.search).get('next');
    router.replace(safeNext(next));
    router.refresh();
    } catch { setBusy(false); setErr(t('error')); }
  };

  return (
    <>
      <PageTitle title={a('profileTitle')} />
      <header className="top"><h2 className="disp">{a('profileTitle')}</h2></header>
      <div style={{ padding: '20px 24px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <label style={{ alignSelf: 'center', width: 110, height: 110, borderRadius: '50%', border: '2px dashed var(--p)', background: '#EFFBF8', color: 'var(--b)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontWeight: 700, fontSize: 12, overflow: 'hidden', cursor: 'pointer', position: 'relative' }}>
          {preview ? <Image src={preview} alt="" fill unoptimized style={{ objectFit: 'cover' }} /> : <><Icon name="cam" size={28} />{a('addPhoto')}</>}
          <input type="file" accept="image/*" style={{ position: 'absolute', opacity: 0, inset: 0, cursor: 'pointer', minHeight: 0 }}
            aria-label={t('addPhoto')} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPhoto(f); setPreview(URL.createObjectURL(f)); } }} />
        </label>
        <div className="field">
          <label htmlFor="name">{a('name')}</label>
          <input id="name" maxLength={50} autoComplete="name" placeholder={t('namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="loc">{a('place')}</label>
          <button id="loc" type="button" className="sell-sel" onClick={() => setOpen(true)}>
            <Icon name="pin" size={18} /><span style={{ flex: 1, color: placeLabel ? 'var(--t)' : 'var(--m)' }}>{placeLabel || a('placePh')}</span><Icon name="down" size={18} />
          </button>
          <p className="muted" style={{ fontSize: 12, margin: 0 }}>{t('locationHint')}</p>
        </div>
        <div className="field"><label>{a('appLang')}</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(['tl', 'en', 'es'] as const).map((l) => (
              <button key={l} type="button" className={`chip ${locale === l ? 'sel' : ''}`} aria-pressed={locale === l}
                onClick={async () => { await setLocale(l); router.refresh(); }}>{tl2(l)}</button>))}
          </div></div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" disabled={!valid || busy} onClick={submit}>{a('done')}</button>
      </div>
      <LocationPicker open={open} onClose={() => setOpen(false)} onPick={setPlace} />
    </>
  );
}
