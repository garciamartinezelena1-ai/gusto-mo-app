import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';

/** Shared layout for every legal text. The text lives in messages/ui/*.json (legal.<kind>). */
export const LEGAL_UPDATED = '2026-12-21';
export const LEGAL_KINDS = ['terms', 'privacy', 'prohibited', 'community', 'reports', 'disclaimer', 'cookies'] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];
export const LEGAL_PATH: Record<LegalKind, string> = { terms: '/terms', privacy: '/privacy', prohibited: '/prohibited', community: '/community', reports: '/moderation', disclaimer: '/disclaimer', cookies: '/cookies' };

type Section = { h: string; p: string; l?: string[] };

export async function LegalPage({ kind }: { kind: LegalKind }) {
  const t = await getTranslations('legal');
  const f = await getFormatter();
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || t('noEmail');
  const name = process.env.NEXT_PUBLIC_LEGAL_NAME;
  const address = process.env.NEXT_PUBLIC_LEGAL_ADDRESS;
  const sections = t.raw(kind) as Section[];
  const fill = (s: string) => s.replaceAll('{email}', email);
  return (
    <PgPage title={t(`${kind}Title`)}>
      <div className="page">
        <p className="help">{t('updated', { date: f.dateTime(new Date(LEGAL_UPDATED), { dateStyle: 'long' }) })}</p>
        {name && <p className="help" data-testid="legal-operator">{t('operator', { name, address: address ?? '' })}</p>}
        {sections.map((s, i) => (
          <section key={i}>
            <h2 style={{ fontSize: 17, fontWeight: 800, margin: '8px 0 4px' }}>{i + 1}. {s.h}</h2>
            {s.p && <p style={{ margin: 0, lineHeight: 1.55 }}>{fill(s.p)}</p>}
            {s.l && <ul style={{ margin: '6px 0 0', paddingLeft: 20, lineHeight: 1.55 }}>{s.l.map((x, j) => <li key={j}>{fill(x)}</li>)}</ul>}
          </section>))}
        <p><Link href="/legal">{t('hubTitle')}</Link></p>
      </div>
    </PgPage>
  );
}
