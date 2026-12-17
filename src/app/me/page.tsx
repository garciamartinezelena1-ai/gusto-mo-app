import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { Icon } from '@/components/Icon';
import { LanguageRow } from '@/components/LanguageSheet';
import { IntroAgain, SignOut } from './Buttons';
import { DeleteAccount } from './DeleteAccount';
import { createClient } from '@/lib/supabase/server';
import { levelFor } from '@/lib/levels';
import { Avatar } from '@/components/Avatar';

export default async function Me() {
  const t = await getTranslations('me');
  const l = await getTranslations('levels');
  const ts = await getTranslations('safety');
  const tm = await getTranslations('mine');
  const tp = await getTranslations('profile');
  const tn = await getTranslations('notifs');
  const tpl = await getTranslations('plans');
  const th = await getTranslations('help');
  const tsh = await getTranslations('shop');
  let unreadN = 0;
  let profile: { display_name: string | null; sold_count: number; avatar_path: string | null } | null = null;
  let signedIn = false;
  let uid = '';
  let isAdmin = false;
  let shopId: string | null = null;
  let canOpenShop = false;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      signedIn = true; uid = user.id;
      unreadN = (await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)).count ?? 0;
      isAdmin = (await supabase.rpc('is_admin')).data === true;
      shopId = (await supabase.from('shops').select('id').eq('owner_id', user.id).maybeSingle()).data?.id ?? null;
      canOpenShop = !shopId && ((await supabase.rpc('my_entitlements')).data as { plan: string }[] | null)?.[0]?.plan === 'business';
      const { data } = await supabase.from('profiles').select('display_name, sold_count, avatar_path').eq('id', user.id).single();
      profile = data;
    }
  }
  const lv = levelFor(profile?.sold_count ?? 0);
  return (
    <div className="shell">
      <TopBar title={t('title')} />
      <main className="page">
        {signedIn ? (
          <section className="card-box" aria-label={t('level', { n: lv.level, name: l(lv.key) })}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar path={profile?.avatar_path} name={profile?.display_name} size={64} />
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>{profile?.display_name ?? t('unnamed')}</h2>
            </div>
            <p style={{ margin: '8px 0 0', fontWeight: 700, color: 'var(--action)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon name="star" size={18} />{t('level', { n: lv.level, name: l(lv.key) })} · {t('sold', { n: profile?.sold_count ?? 0 })}
            </p>
            <p className="help" style={{ marginTop: 4 }}>{lv.isMax ? t('maxLevel') : t('toNext', { n: lv.soldToNext })}</p>
          </section>
        ) : (
          <section className="card-box empty">
            <h2 style={{ color: 'var(--ink)', fontSize: 19 }}>{t('signedOutTitle')}</h2><p>{t('signedOutText')}</p>
            <Link href="/signin" className="btn small" style={{ textDecoration: 'none' }}>{t('signIn')}</Link>
          </section>
        )}
        <section aria-label={t('settings')}>
          {signedIn && <Link href="/me/listings" className="list-row"><Icon name="list" size={20} /><span style={{ flex: 1 }}>{tm('title')}</span></Link>}
          {signedIn && <Link href="/me/favorites" className="list-row"><Icon name="heart" size={20} /><span style={{ flex: 1 }}>{tp('favorites')}</span></Link>}
          {signedIn && <Link href="/notifications" className="list-row"><Icon name="bell2" size={20} /><span style={{ flex: 1 }}>{tn('title')}</span>{unreadN > 0 && <b data-testid="me-unread">{unreadN}</b>}</Link>}
          {signedIn && <Link href={`/u/${uid}`} className="list-row"><Icon name="user" size={20} /><span style={{ flex: 1 }}>{tp('viewPublic')}</span></Link>}
          {shopId && <Link href={`/shop/${shopId}`} className="list-row"><Icon name="gem" size={20} /><span style={{ flex: 1 }}>{tsh('mine')}</span></Link>}
          {canOpenShop && <Link href="/shop/new" className="list-row"><Icon name="gem" size={20} /><span style={{ flex: 1 }}>{tsh('create')}</span></Link>}
          <Link href="/plans" className="list-row"><Icon name="gem" size={20} /><span style={{ flex: 1 }}>{tpl('title')}</span></Link>
          <LanguageRow />
          <IntroAgain label={t('seeIntro')} />
          {signedIn && <Link href="/me/blocked" className="list-row"><Icon name="shield" size={20} /><span style={{ flex: 1 }}>{t('blockedUsers')}</span></Link>}
          {isAdmin && <Link href="/admin" className="list-row"><Icon name="flag" size={20} /><span style={{ flex: 1 }}>{ts('moderation')}</span></Link>}
          <Link href="/help" className="list-row"><Icon name="help" size={20} /><span style={{ flex: 1 }}>{th('title')}</span></Link>
          {process.env.NEXT_PUBLIC_SUPPORT_EMAIL && <a href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL}`} className="list-row"><Icon name="help" size={20} /><span style={{ flex: 1 }}>{ts('support')}</span></a>}
          <Link href="/privacy" className="list-row"><Icon name="shield" size={20} /><span style={{ flex: 1 }}>{t('privacy')}</span></Link>
          <Link href="/terms" className="list-row"><Icon name="list" size={20} /><span style={{ flex: 1 }}>{t('terms')}</span></Link>
          {signedIn && <SignOut label={t('signOut')} />}
          {signedIn && <DeleteAccount />}
        </section>
      </main>
      <BottomNav />
    </div>
  );
}
