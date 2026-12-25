'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

/** Tells the person when the phone has no connection, instead of screens that silently do nothing. */
export function OfflineBanner() {
  const t = useTranslations('appAudit');
  const [off, setOff] = useState(false);
  useEffect(() => {
    const sync = () => setOff(!navigator.onLine);
    sync();
    window.addEventListener('online', sync); window.addEventListener('offline', sync);
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync); };
  }, []);
  if (!off) return null;
  return <div role="status" className="offline-bar">{t('offline')}</div>;
}
