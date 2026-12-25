'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Avatar } from '@/components/Avatar';
import { cleanAbout, validName } from '@/lib/profile';
import { reencode } from '@/lib/image';

export function AppEditProfile({ userId, name: n0, about: a0, avatarPath }: { userId: string; name: string; about: string; avatarPath: string | null }) {
  const t = useTranslations('profile');
  const tau = useTranslations('appAudit');
  const router = useRouter();
  const [name, setName] = useState(n0);
  const [about, setAbout] = useState(a0);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    if (!validName(name)) return setErr(t('badName'));
    setBusy(true); setErr('');
    try {
      const supabase = createClient();
      let avatar_path: string | undefined;
      if (photo) {
        const blob = await reencode(photo, 512);
        const path = `${userId}/avatar-${Date.now()}.jpg`;
        const up = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
        if (up.error) { setBusy(false); return setErr(t('photoErr')); }
        avatar_path = path;
      }
      const { error } = await supabase.from('profiles').update({ display_name: name.trim(), about: cleanAbout(about) || null, ...(avatar_path ? { avatar_path } : {}) }).eq('id', userId);
      setBusy(false);
      if (error) return setErr(error.message?.includes('prohibited_item') ? tau('prohibitedText') : t('error'));
      router.replace(`/app/u/${userId}`); router.refresh();
    } catch { setBusy(false); setErr(t('photoErr')); }
  };
  return (
    <div style={{ padding: 16, display: "grid", gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <label style={{ position: 'relative', cursor: 'pointer', display: 'block', width: 88, height: 88 }}>
          {preview
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt="" width={88} height={88} style={{ width: 88, height: 88, borderRadius: '50%', objectFit: 'cover' }} />
            : <Avatar path={avatarPath} name={name} size={88} />}
          <input type="file" accept="image/*" aria-label={t('changePhoto')} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPhoto(f); setPreview(URL.createObjectURL(f)); setErr(''); } }} />
        </label>
        <span style={{ color: 'var(--b)', fontWeight: 700 }}>{t('changePhoto')}</span>
      </div>
      <div className="field"><label htmlFor="n">{t('name')}</label><input id="n"  maxLength={50} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="field"><label htmlFor="a">{t('about')}</label><textarea id="a"  rows={4} maxLength={300} value={about} placeholder={t('aboutPh')} onChange={(e) => setAbout(e.target.value)} /></div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn" disabled={busy} onClick={save}>{busy ? t('saving') : t('save')}</button>
    </div>
  );
}
