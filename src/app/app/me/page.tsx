import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Icon, type IconName } from '@/components/Icon';
import { LanguageRow } from '@/components/LanguageSheet';
import { Avatar } from '@/components/Avatar';
import { IntroAgain, SignOut } from '@/app/me/Buttons';
import { DeleteAccount } from '@/app/me/DeleteAccount';
import { createClient } from '@/lib/supabase/server';
import { levelFor } from '@/lib/levels';
import { AppNav } from '../AppNav';

export const dynamic = 'force-dynamic';

export default async function AppMe() {
  const t = await getTranslations('me');
  const l = await getTranslations('levels');
  const ts = await getTranslations('safety');
  const tm = await getTranslations('mine');
  const tp = await getTranslations('profile');
  const tn = await getTranslations('notifs');
  const th = await getTranslations('help');
  const tsh = await getTranslations('shop');
  const ta = await getTranslations('app');
  const tpay = await getTranslations('pay');
  const tlegal = await getTranslations('legal');
  let unread = 0; let signedIn = false; let uid = ''; let isAdmin = false; let shopId: string | null = null; let canOpenShop = false; let chatUnread = 0;
  let profile: { display_name: string | null; sold_count: number; avatar_path: string | null } | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      signedIn = true; uid = user.id;
      unread = (await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)).count ?? 0;
      isAdmin = (await supabase.rpc('is_admin')).data === true;
      shopId = (await supabase.from('shops').select('id').eq('owner_id', user.id).maybeSingle()).data?.id ?? null;
      canOpenShop = !shopId && ((await supabase.rpc('my_entitlements')).data as { plan: string }[] | null)?.[0]?.plan === 'business';
      profile = (await supabase.from('profiles').select('display_name, sold_count, avatar_path').eq('id', user.id).single()).data;
      chatUnread = (((await supabase.rpc('my_inbox')).data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
    }
  }
  const lv = levelFor(profile?.sold_count ?? 0);
  const row = (href: string, icon: IconName, label: string, extra?: React.ReactNode) => <Link key={href} href={href} className="list-row"><Icon name={icon} size={20} /><span style={{ flex: 1 }}>{label}</span>{extra}<Icon name="next" size={16} /></Link>;
  return (
    <>
      <div className="view scroll">
        <header className="top"><h2 className="disp">{t('title')}</h2></header>
        {signedIn ? (
          <div className="box" style={{ margin: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
            <Avatar path={profile?.avatar_path} name={profile?.display_name} size={64} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 className="disp" style={{ fontSize: 19, margin: 0 }}>{profile?.display_name ?? t('unnamed')}</h2>
              <span style={{ fontWeight: 700, color: 'var(--b)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="star" size={14} />{t('level', { n: lv.level, name: l(lv.key) })} · {t('sold', { n: profile?.sold_count ?? 0 })}</span>
              <p className="muted" style={{ margin: '2px 0 0', fontSize: 12 }}>{lv.isMax ? t('maxLevel') : t('toNext', { n: lv.soldToNext })}</p>
            </div>
            <Link href="/app/me/edit" className="btn ghost sm">{tp('edit')}</Link>
          </div>
        ) : (
          <div className="empty"><b style={{ color: 'var(--t)', fontSize: 18 }}>{t('signedOutTitle')}</b><p>{t('signedOutText')}</p><Link href="/app/signin?next=/app/me" className="btn" style={{ marginTop: 12 }}>{t('signIn')}</Link></div>
        )}
        {signedIn && (
          <div className="menu">
            {row('/app/me/listings', 'list', tm('title'))}
            {row('/app/me/favorites', 'heart', tp('favorites'))}
            {row('/app/inbox', 'chat', ta('navChat'), chatUnread > 0 ? <b data-testid="me-chat-unread">{chatUnread}</b> : null)}
            {row('/app/notifications', 'bell', tn('title'), unread > 0 ? <b data-testid="me-unread">{unread}</b> : null)}
            {row(`/app/u/${uid}`, 'user', tp('viewPublic'))}
            {shopId && row(`/app/shop/${shopId}`, 'store', tsh('mine'))}
            {canOpenShop && row('/shop/new', 'store', tsh('create'))}
            {row('/app/me/blocked', 'shield', t('blockedUsers'))}
            {isAdmin && row('/admin/payments', 'chart', tpay('aTitle'))}
            {isAdmin && row('/admin', 'flag', ts('moderation'))}
          </div>
        )}
        <div className="menu" aria-label={t('settings')}>
          <LanguageRow />
          <IntroAgain label={t('seeIntro')} />
          <Link href="/help" className="list-row"><Icon name="help" size={20} /><span style={{ flex: 1 }}>{th('title')}</span></Link>
          {process.env.NEXT_PUBLIC_SUPPORT_EMAIL && <a href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL}`} className="list-row"><Icon name="help" size={20} /><span style={{ flex: 1 }}>{ts('support')}</span></a>}
          <Link href="/privacy" className="list-row"><Icon name="shield" size={20} /><span style={{ flex: 1 }}>{t('privacy')}</span></Link>
          <Link href="/terms" className="list-row"><Icon name="list" size={20} /><span style={{ flex: 1 }}>{t('terms')}</span></Link>
          <Link href="/legal" className="list-row"><Icon name="shield" size={20} /><span style={{ flex: 1 }}>{tlegal('hubTitle')}</span></Link>
          {signedIn && <SignOut label={t('signOut')} />}
          {signedIn && <DeleteAccount />}
        </div>
      </div>
      <AppNav unread={chatUnread} labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
