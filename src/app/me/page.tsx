import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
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
  const th = await getTranslations('help');
  const tsh = await getTranslations('shop');
  const ta = await getTranslations('auth')
  const tpay = await getTranslations('pay');
  const tlegal = await getTranslations('legal');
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
  const nav = (href: string, icon: 'list', label: string, extra?: React.ReactNode) => <Link key={href} href={href} className="dlink"><Icon name={icon} size={20} /><span style={{ flex: 1 }}>{label}</span>{extra}</Link>;
  return (
    <PgShell>
      <div className="wrap dash">
        <nav className="dnav" aria-label={t('settings')}>
          {signedIn && nav('/me/listings', 'list', tm('title'))}
          {signedIn && nav('/me/favorites', 'heart' as 'list', tp('favorites'))}
          {signedIn && nav('/notifications', 'bell2' as 'list', tn('title'), unreadN > 0 ? <b data-testid="me-unread">{unreadN}</b> : null)}
          {signedIn && nav(`/u/${uid}`, 'user' as 'list', tp('viewPublic'))}
          {shopId && nav(`/shop/${shopId}`, 'store' as 'list', tsh('mine'))}
          {canOpenShop && nav('/shop/new', 'store' as 'list', tsh('create'))}
          {nav('/plans', 'chart' as 'list', t('plansShort'))}
          {signedIn && nav('/me/password', 'shield' as 'list', ta('setPassword'))}
          {signedIn && nav('/me/blocked', 'shield' as 'list', t('blockedUsers'))}
          {isAdmin && nav('/admin/payments', 'chart' as 'list', tpay('aTitle'))}
          {isAdmin && nav('/admin', 'flag' as 'list', ts('moderation'))}
        </nav>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h1 style={{ fontSize: 34 }}>{t('title')}</h1>
          {signedIn ? (
            <div className="box" aria-label={t('level', { n: lv.level, name: l(lv.key) })}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <Avatar path={profile?.avatar_path} name={profile?.display_name} size={72} />
                <div style={{ flex: 1 }}>
                  <h2 className="disp" style={{ fontSize: 24 }}>{profile?.display_name ?? t('unnamed')}</h2>
                  <p style={{ margin: '6px 0 0', fontWeight: 700, color: 'var(--b)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Icon name="star" size={18} />{t('level', { n: lv.level, name: l(lv.key) })} · {t('sold', { n: profile?.sold_count ?? 0 })}
                  </p>
                  <p className="help" style={{ marginTop: 4 }}>{lv.isMax ? t('maxLevel') : t('toNext', { n: lv.soldToNext })}</p>
                </div>
                <Link href="/me/edit" className="btn ghost" style={{ textDecoration: 'none' }}>{tp('edit')}</Link>
              </div>
            </div>
          ) : (
            <div className="box empty">
              <h2 style={{ fontSize: 19 }}>{t('signedOutTitle')}</h2><p>{t('signedOutText')}</p>
              <Link href="/signin" className="btn" style={{ textDecoration: 'none' }}>{t('signIn')}</Link>
            </div>
          )}
          <div className="box" aria-label={t('settings')}>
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
        </section>
      </div>
    </PgShell>
  );
}
