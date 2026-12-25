import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { levelProgress, badgesOf } from '../_b/badges';
import { photoUrl, type ListingCard } from '@/lib/listings';
import { ratingSummary } from '@/lib/profile';
import { LangPill } from '../_home/Pieces';
import { AppNav } from '../AppNav';
import { Ico } from '../_b/Ico';
import { IntroAgain, LogoutButton, MeTabs, Row, VacationRow } from '../_b/MeBits';
import '../_b/b.css';

import { PageTitle } from '../_a/PageTitle';
export const dynamic = 'force-dynamic';

export default async function AppMe() {
  const t = await getTranslations('me');
  const l = await getTranslations('levels');
  const tb = await getTranslations('appMe');
  const tp = await getTranslations('profile');
  const tsh = await getTranslations('shop');
  const ta = await getTranslations('app');
  let signedIn = false; let uid = ''; let shopId: string | null = null; let canOpenShop = false; let chatUnread = 0;
  let favs = 0; let follows = 0; let place: string | null = null; let vacation: string | null = null; let emailOk = false;
  let reviewStars: number[] = []; let mine: (ListingCard & { raw: string })[] = [];
  let profile: { display_name: string | null; sold_count: number; avatar_path: string | null; town_id?: number | null; barangay_id?: number | null; location_text?: string | null; vacation_until?: string | null } | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      signedIn = true; uid = user.id; emailOk = Boolean(user.email_confirmed_at);
      const [sh, ent, pr, inbox, fav, fol, rev, ls] = await Promise.all([
        supabase.from('shops').select('id').eq('owner_id', user.id).maybeSingle(),
        supabase.rpc('my_entitlements'),
        supabase.from('profiles').select('display_name, sold_count, avatar_path, town_id, barangay_id, location_text, vacation_until').eq('id', user.id).single(),
        supabase.rpc('my_inbox'),
        supabase.from('favorites').select('listing_id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('shop_follows').select('shop_id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('reviews').select('stars').eq('subject_user_id', user.id).limit(500),
        supabase.from('listings').select('id,title,price_centavos,previous_price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position)').eq('seller_id', user.id).neq('status', 'removed').order('created_at', { ascending: false }).limit(200),
      ]);
      shopId = sh.data?.id ?? null;
      canOpenShop = !shopId && (ent.data as { plan: string }[] | null)?.[0]?.plan === 'business';
      profile = pr.data; vacation = pr.data?.vacation_until ?? null;
      chatUnread = ((inbox.data as { unread: number }[] | null) ?? []).reduce((a, r) => a + (r.unread ?? 0), 0);
      favs = fav.count ?? 0; follows = fol.count ?? 0;
      reviewStars = ((rev.data ?? []) as { stars: number }[]).map((r) => r.stars);
      mine = (ls.data ?? []).map((r) => {
        const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
        const was = r.previous_price_centavos && r.previous_price_centavos > r.price_centavos ? r.previous_price_centavos : null;
        return { id: r.id, title: r.title, price_centavos: r.price_centavos, status: r.status, category_id: r.category_id, created_at: r.created_at, was, town: (r.town as unknown as { name: string } | null)?.name ?? null, photo: photoUrl(ph?.path ?? null), raw: r.status };
      });
      const pid = [pr.data?.barangay_id, pr.data?.town_id].filter((x): x is number => typeof x === 'number');
      if (pr.data?.location_text) place = pr.data.location_text;
      else if (pid.length) { const pl = await supabase.from('places').select('id,name').in('id', pid); const rows = (pl.data ?? []) as { id: number; name: string }[]; place = rows.find((p) => p.id === pid[0])?.name ?? null; }
    }
  }
  const sold = profile?.sold_count ?? 0;
  const lp = levelProgress(sold);
  const rating = ratingSummary(reviewStars.map((stars) => ({ stars })));
  const active = mine.filter((x) => x.status === 'available' || x.status === 'reserved');
  const soldList = mine.filter((x) => x.status === 'sold');
  const badges = badgesOf({ emailConfirmed: emailOk, sold, listings: mine.length, ratingCount: rating?.count ?? 0, ratingAvg: rating?.average ?? 0 });
  const got = badges.filter((b) => b.ok).length;
  const name = profile?.display_name ?? t('unnamed');
  return (
    <>
      <div className="view scroll"><PageTitle title={t('title')} />
        {signedIn ? (
          <>
            <div className="gm-hero" style={{ background: 'linear-gradient(170deg,#00C2A8,#00957F)', padding: '62px 20px 60px', color: '#fff', display: 'flex', alignItems: 'center', gap: 14, position: 'relative' }}>
              <Link href="/app" className="meback" aria-label={ta('back')}><Ico name="back" /></Link>
              <span className="av gm-ring" style={{ background: '#fff', color: 'var(--b)', width: 68, height: 68, fontSize: 28, overflow: 'hidden' }}>
                {profile?.avatar_path
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${profile.avatar_path}`} alt="" width={68} height={68} style={{ width: 68, height: 68, objectFit: 'cover' }} />
                  : (name.trim()[0] ?? '?').toUpperCase()}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b className="disp" style={{ fontSize: 22 }}>{name}</b><br />
                <span style={{ fontSize: 13, color: '#E6FBF7' }} data-testid="me-rating">
                  {rating ? tb('ratingLine', { avg: rating.average, n: rating.count }) : tp('noReviews')}{place ? <> · <Ico name="pin" size={14} style={{ verticalAlign: -2 }} /> {place}</> : null}
                </span>
              </span>
              <LangPill />
              <Link href="/app/me/settings" className="ib" style={{ color: '#fff' }} aria-label={t('settings')}><Ico name="grid" /></Link>
            </div>
            <div style={{ margin: '-40px 16px 0', background: '#fff', borderRadius: 20, display: 'flex', boxShadow: '0 8px 24px rgba(31,45,42,.08)', position: 'relative', zIndex: 2 }}>
              <Link href="/app/me/listings" className="stat"><b>{active.length}</b><span>{tb('statActive')}</span></Link>
              <Link href="/app/me/sold" className="stat" style={{ borderLeft: '1px solid var(--line)' }}><b>{sold}</b><span>{tb('statSold')}</span></Link>
              <Link href="/app/me/favorites" className="stat" style={{ borderLeft: '1px solid var(--line)' }}><b>{favs}</b><span>{tb('statFavs')}</span></Link>
              <Link href="/app/me/following" className="stat" style={{ borderLeft: '1px solid var(--line)' }}><b>{follows}</b><span>{tb('statFollowing')}</span></Link>
            </div>
            {(shopId || canOpenShop) && (
              <Link href={shopId ? `/app/shop/${shopId}` : '/app/shop/new'} style={{ margin: '14px 16px 0', borderRadius: 18, padding: 16, background: 'linear-gradient(120deg,#2F4DB8,#1F2D2A)', color: '#fff', display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left' }}>
                <span style={{ width: 46, height: 46, borderRadius: 14, background: 'rgba(255,255,255,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Ico name="store" size={24} /></span>
                <span style={{ flex: 1 }}><b style={{ fontSize: 15 }}>{shopId ? tsh('mine') : tb('bizTitle')}</b><br /><span style={{ fontSize: 12, color: '#D6DEFF' }}>{shopId ? tb('bizManage') : tb('bizCreate')}</span></span>
                <Ico name="chev" size={18} />
              </Link>
            )}
            <div style={{ padding: '12px 16px 0' }}><Link href={`/app/u/${uid}`} className="btn ghost" style={{ height: 46 }}><Ico name="eye" size={20} />{tb('viewProfile')}</Link></div>
            <div style={{ padding: '12px 16px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Link href="/app/me/badges" style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#fff', border: '1px solid var(--line)', borderRadius: 16, padding: '10px 12px' }}>
                <span style={{ width: 40, height: 40, borderRadius: 12, background: '#F3F8F6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: '#3E9B5B' }}><Ico name={lp.level >= 5 ? 'trophy' : lp.level >= 2 ? 'check' : 'sprout'} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 13 }}><b>{tb('levelLine', { n: lp.level, name: l(lp.key).toUpperCase() })}</b><span className="muted">{tb('sales', { n: sold })}</span></span>
                  <span style={{ display: 'block', height: 6, borderRadius: 3, background: '#E3ECE9', margin: '6px 0 4px', overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', width: `${lp.percent}%`, background: 'var(--p)' }} /></span>
                  <span className="muted" style={{ fontSize: 11 }}>{lp.isMax ? t('maxLevel') : tb('untilNext', { n: lp.soldToNext, name: l(lp.nextKey as 'new') })}</span>
                </span>
                <Ico name="chev" size={16} />
              </Link>
              <Link href="/app/me/badges" className="box" style={{ color: 'var(--t)', display: 'block' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Ico name="badge" /><b style={{ flex: 1 }}>{tb('badges')}</b><span className="muted">{tb('ofN', { n: got, total: badges.length })}</span></div>
                <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${(got / badges.length) * 100}%`, background: 'var(--b)' }} /></div>
              </Link>
            </div>
            <div style={{ marginTop: 14, background: '#fff' }}>
              <Row href="/app/me/listings" icon="list" label={tb('myListings')} value={mine.length ? String(mine.length) : ''} />
              <Row href="/app/me/favorites" icon="heart" label={tp('favorites')} value={String(favs)} />
              <Row href="/app/me/following" icon="store" label={tb('following')} value={String(follows)} />
              <Row href="/app/me/reviews" icon="star" label={tb('myReviews')} value={rating ? `★ ${rating.average} (${rating.count})` : ''} />
              <VacationRow until={vacation} />
              <Row href="/app/notifications" icon="bell" label={ta('notifications')} />
              <Row href="/app/inbox" icon="chat" label={ta('navChat')} value={chatUnread > 0 ? <b data-testid="me-chat-unread">{chatUnread}</b> : ''} />
              <Row href="/app/me/help" icon="help" label={tb('helpCenter')} />
              <Row href="/app/me/settings" icon="grid" label={tb('settings')} />
            </div>
            <MeTabs active={active} sold={soldList} />
            <div style={{ padding: '8px 16px 0' }}><IntroAgain /></div>
            <div style={{ padding: '8px 16px 24px' }}><LogoutButton /></div>
          </>
        ) : (
          <>
            <header className="top"><h2 className="disp">{t('title')}</h2></header>
            <div className="empty"><Ico name="user" size={44} stroke={1.5} /><p><b>{t('signedOutTitle')}</b></p><p className="muted" style={{ fontSize: 13 }}>{t('signedOutText')}</p><Link href="/app/signin?next=/app/me" className="btn gm-cta" style={{ marginTop: 12 }}>{t('signIn')}</Link></div>
            <div style={{ marginTop: 8, background: '#fff' }}><Row href="/app/me/help" icon="help" label={tb('helpCenter')} /><Row href="/app/me/settings" icon="grid" label={tb('settings')} /></div>
          </>
        )}
      </div>
      <AppNav unread={chatUnread} labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
