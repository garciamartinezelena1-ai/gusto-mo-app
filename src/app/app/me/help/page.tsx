import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { HelpCenter } from './HelpCenter';
import '../../_b/b.css';

export default async function AppHelp() {
  const t = await getTranslations('help');
  const items = t.raw('items') as { h: string; p: string }[];
  return <div className="view scroll nonav"><TopBar title={t('title')} back="/app/me" /><HelpCenter items={items} email={process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? null} /></div>;
}
