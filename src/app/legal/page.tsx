import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
import { LEGAL_KINDS, LEGAL_PATH } from '@/components/LegalPage';

export async function generateMetadata() { const t = await getTranslations('legal'); return { title: t('hubTitle') }; }
export default async function Legal() {
  const t = await getTranslations('legal');
  return (
    <PgPage title={t('hubTitle')}>
      <div className="page">
        <p className="help">{t('hubIntro')}</p>
        {LEGAL_KINDS.map((k) => (
          <Link key={k} href={LEGAL_PATH[k]} className="list-row" data-testid={`legal-${k}`}><span style={{ flex: 1 }}>{t(`${k}Title`)}</span></Link>
        ))}
        <p className="help">{t('hubDisclaimer')}</p>
      </div>
    </PgPage>
  );
}
