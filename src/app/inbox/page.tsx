import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { InboxList } from '@/components/InboxList';
import { PgShell } from '@/components/proto/PgShell';

export default async function Inbox({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const t = await getTranslations('chat');
  const f = (await searchParams).f;
  const filter = f === 'buy' || f === 'sell' ? f : undefined;
  const tabs: { k: string; href: string; on: boolean }[] = [{ k: 'tabAll', href: '/inbox', on: !filter }, { k: 'tabBuy', href: '/inbox?f=buy', on: filter === 'buy' }, { k: 'tabSell', href: '/inbox?f=sell', on: filter === 'sell' }];
  return (
    <PgShell>
      <div className="wrap" style={{ paddingTop: 28, paddingBottom: 40 }}>
        <h1 style={{ fontSize: 34, marginBottom: 18 }}>{t('inboxTitle')}</h1>
        <div className="tabs" role="tablist" style={{ width: '100%', maxWidth: 420, marginBottom: 16 }}>
          {tabs.map((x) => <Link key={x.k} role="tab" aria-selected={x.on} className={x.on ? 'on' : ''} href={x.href} >{t(x.k)}</Link>)}
        </div>
        <div className="inbox-main">
          <div className="inbox-list"><InboxList filter={filter} /></div>
          <aside className="inbox-hint" aria-hidden><p>{t('pickConversation')}</p></aside>
        </div>
      </div>
    </PgShell>
  );
}
