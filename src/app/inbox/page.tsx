import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { InboxList } from '@/components/InboxList';
import { TopBar } from '@/components/TopBar';

export default async function Inbox() {
  const t = await getTranslations('chat');
  return (
    <div className="shell wide">
      <TopBar title={t('inboxTitle')} />
      <main className="inbox-main">
        <div className="inbox-list"><InboxList /></div>
        <aside className="inbox-hint" aria-hidden><p>{t('pickConversation')}</p></aside>
      </main>
      <BottomNav />
    </div>
  );
}
