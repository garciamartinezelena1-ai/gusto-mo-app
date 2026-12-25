'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AppSheet } from './AppSheet';
import { Ico } from './_b/Ico';

const MODES = ['light', 'dark', 'auto'] as const;
type Mode = (typeof MODES)[number];

/** Appearance setting: light, dark or follow the phone. Stored in a cookie so the server renders the right theme with no flash. */
export function ThemeRow({ initial }: { initial: Mode }) {
  const t = useTranslations('appAudit');
  const [mode, setMode] = useState<Mode>(initial);
  const [open, setOpen] = useState(false);
  const choose = (m: Mode) => {
    document.cookie = `gm_theme=${m}; path=/; max-age=31536000; samesite=lax`;
    document.querySelector('.ga')?.setAttribute('data-theme', m);
    setMode(m); setOpen(false);
  };
  return (
    <>
      <button type="button" className="list-item" onClick={() => setOpen(true)}>
        <Ico name="sun" /><span style={{ flex: 1, fontSize: 15 }}>{t('appearance')}</span>
        <span className="muted" style={{ fontSize: 14 }}>{t(`theme_${mode}`)}</span><Ico name="chev" size={16} />
      </button>
      <AppSheet open={open} onClose={() => setOpen(false)} title={t('appearance')}>
        {MODES.map((m) => (
          <button key={m} type="button" className="list-item" style={{ borderRadius: 12 }} aria-pressed={m === mode} onClick={() => choose(m)}>
            <span style={{ flex: 1, fontWeight: m === mode ? 700 : 500 }}>{t(`theme_${m}`)}</span>{m === mode && <Ico name="check" />}
          </button>
        ))}
      </AppSheet>
    </>
  );
}
