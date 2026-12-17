import { getTranslations } from 'next-intl/server';
import { InboxList } from '@/components/InboxList';
import { PgShell } from '@/components/proto/PgShell';

export default async function Inbox() {
  const t = await getTranslations('chat');
  return (
    <PgShell>
      <div className="wrap" style={{ paddingTop: 28, paddingBottom: 40 }}>
        <h1 style={{ fontSize: 34, marginBottom: 18 }}>{t('inboxTitle')}</h1>
        <div className="inbox-main">
          <div className="inbox-list"><InboxList /></div>
          <aside className="inbox-hint" aria-hidden><p>{t('pickConversation')}</p></aside>
        </div>
      </div>
    </PgShell>
  );
}
