import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
export async function generateMetadata() { const t = await getTranslations('help'); return { title: t('title') }; }

export default async function HelpPage() {
  const t = await getTranslations('help');
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const items = t.raw('items') as { h: string; p: string }[];
  return (
    <PgPage title={t('title')}>
      <div className="page">
        <p className="help">{t('intro')}</p>
        {items.map((it, i) => (
          <details key={i} className="card-box" style={{ padding: '12px 14px', marginBottom: 8 }}>
            <summary style={{ fontWeight: 800, cursor: 'pointer' }}>{it.h}</summary>
            <p style={{ margin: '8px 0 0', lineHeight: 1.55 }}>{it.p}</p>
          </details>))}
        <p className="help">{email ? <>{t('contact', { email })}</> : t('noEmail')}</p>
      </div>
      
    </PgPage>
  );
}
