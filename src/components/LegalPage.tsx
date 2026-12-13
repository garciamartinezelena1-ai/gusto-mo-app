import { getFormatter, getTranslations } from 'next-intl/server';
import { TopBar } from '@/components/TopBar';

/** Shared layout for the privacy policy and the terms. The text lives in messages/ui/*.json (legal.privacy / legal.terms). */
export const LEGAL_UPDATED = '2026-12-13';

export async function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const t = await getTranslations('legal');
  const f = await getFormatter();
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || t('noEmail');
  const sections = t.raw(kind) as { h: string; p: string }[];
  return (
    <div className="shell no-nav">
      <TopBar title={t(kind === 'privacy' ? 'privacyTitle' : 'termsTitle')} fallbackHref="/me" />
      <main className="page">
        <p className="help">{t('updated', { date: f.dateTime(new Date(LEGAL_UPDATED), { dateStyle: 'long' }) })}</p>
        {sections.map((s, i) => (
          <section key={i}>
            <h2 style={{ fontSize: 17, fontWeight: 800, margin: '8px 0 4px' }}>{i + 1}. {s.h}</h2>
            <p style={{ margin: 0, lineHeight: 1.55 }}>{s.p.replace('{email}', email)}</p>
          </section>))}
      </main>
    </div>
  );
}
