import { getTranslations } from 'next-intl/server';
import { PgPage } from '@/components/proto/PgPage';
import { CategoryGrid } from '@/components/proto/CategoryGrid';

export async function generateMetadata() { const t = await getTranslations('pg'); return { title: t('categories') }; }
export default async function Categories() {
  const t = await getTranslations('pg');
  return <PgPage title={t('categories')} wide><p className="muted" style={{ marginTop: 0 }}>{t('catPick')}</p><CategoryGrid /></PgPage>;
}
