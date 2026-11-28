'use client';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { setLocale } from '@/app/actions';
import { Flag } from './Flag';
import { Sheet } from './Sheet';

const LANGS = ['tl', 'en', 'es'] as const;

export function LanguageRow() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const choose = (l: string) => start(async () => { await setLocale(l); setOpen(false); router.refresh(); });
  return (
    <>
      <button type="button" className="list-row" onClick={() => setOpen(true)}>
        <Flag code={locale as 'tl' | 'en' | 'es'} />
        <span style={{ flex: 1 }}>{t('me.language')}</span>
        <span style={{ color: 'var(--muted)', fontWeight: 500 }}>{t(`languages.${locale}`)}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('me.language')}>
        {LANGS.map((l) => (
          <button key={l} type="button" className="list-row" onClick={() => choose(l)} aria-pressed={l === locale}>
            <Flag code={l} /><span style={{ flex: 1 }}>{t(`languages.${l}`)}</span>
          </button>
        ))}
      </Sheet>
    </>
  );
}
