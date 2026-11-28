import { getTranslations } from 'next-intl/server';
import { TopBar } from '@/components/TopBar';

// PLACEHOLDER legal page. Real text must be written/reviewed by a lawyer (Philippine Data Privacy Act of 2012, RA 10173)
// before store submission. The banner below is intentionally visible until then.
export default async function Page() {
  const t = await getTranslations('legal');
  return (
    <div className="shell no-nav">
      <TopBar title={t('privacyTitle')} fallbackHref="/me" />
      <main className="page"><p className="error" role="note">{t('draftBanner')}</p></main>
    </div>
  );
}
