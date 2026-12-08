'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { cleanAbout, validName } from '@/lib/profile';

export function EditProfile({ userId, name: n0, about: a0 }: { userId: string; name: string; about: string }) {
  const t = useTranslations('profile');
  const router = useRouter();
  const [name, setName] = useState(n0);
  const [about, setAbout] = useState(a0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    if (!validName(name)) return setErr(t('badName'));
    setBusy(true); setErr('');
    const { error } = await createClient().from('profiles').update({ display_name: name.trim(), about: cleanAbout(about) || null }).eq('id', userId);
    setBusy(false);
    if (error) return setErr(t('error'));
    router.replace(`/u/${userId}`); router.refresh();
  };
  return (
    <main className="page rise">
      <div className="field"><label htmlFor="n">{t('name')}</label><input id="n" className="input" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="field"><label htmlFor="a">{t('about')}</label><textarea id="a" className="input" rows={4} maxLength={300} value={about} placeholder={t('aboutPh')} onChange={(e) => setAbout(e.target.value)} /></div>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn" disabled={busy} onClick={save}>{busy ? t('saving') : t('save')}</button>
    </main>
  );
}
