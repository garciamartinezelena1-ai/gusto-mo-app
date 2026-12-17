import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';

// Public URL for the "Delete account" field in the Google Play Data safety form. Works without signing in.
export default async function AccountDeletion() {
  const t = await getTranslations('deletion');
  return (
    <PgPage title={t('title')}>
      <div className="page">
        <p>{t('intro')}</p>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
          <li>{t('s1')}</li><li>{t('s2')}</li><li>{t('s3')}</li>
        </ol>
        <p className="help">{t('what')}</p>
        <p className="help">{t('contact')}</p>
      </div>
    </PgPage>
  );
}
