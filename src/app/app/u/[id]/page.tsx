import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { SafetyMenu } from '@/components/SafetyMenu';
import { createClient } from '@/lib/supabase/server';
import { levelFor } from '@/lib/levels';
import { AppNav } from '../../AppNav';
import { Av } from '../../_a/Av';
import { CardGrid } from '../../_a/ACard';
import { Tabs } from '../../_a/Tabs';
import { CARD_SELECT, boostedSet, favsOf, plansOf, toCard, type Db } from '../../_a/data';
import { LEVEL_ICON, VerifiedMark, XIcon } from '../../_a/icons';
import '../../_a/a.css';

import { PageTitle } from '../../_a/PageTitle';
export const dynamic = 'force-dynamic';

export default async function AppProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = (await createClient()) as Db;
  const { data: p } = await supabase.from('profiles').select('id,display_name,about,sold_count,created_at,avatar_path').eq('id', id).maybeSingle();
  if (!p) notFound(); // also what a blocked person sees: the profile is hidden by the database
  const t = await getTranslations('profile');
  const ta = await getTranslations('app');
  const tx = await getTranslations('appSearch');
  const tsh = await getTranslations('shop');
  const f = await getFormatter();
  const me = (await supabase.auth.getUser()).data.user;
  const mine = me?.id === id;
  const [{ data: ls }, { data: rv }, area, shopRes, plans, boosted] = await Promise.all([
    supabase.from('listings').select(CARD_SELECT).eq('seller_id', id).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(40),
    supabase.from('reviews').select('stars,body,created_at,author:profiles!reviews_author_id_fkey(display_name)').eq('subject_user_id', id).order('created_at', { ascending: false }).limit(50),
    supabase.from('profiles').select('town:places!profiles_town_id_fkey(name),barangay:places!profiles_barangay_id_fkey(name)').eq('id', id).maybeSingle(),
    supabase.from('shops').select('id,name').eq('owner_id', id).maybeSingle(),
    plansOf(supabase, [id]),
    boostedSet(supabase),
  ]);
  const items = ((ls ?? []) as unknown as Record<string, unknown>[]).map(toCard);
  const favs = await favsOf(supabase, me?.id ?? null, items.map((i) => i.id));
  const reviews = ((rv ?? []) as unknown as { stars: number; body: string | null; created_at: string; author: { display_name: string | null } | null }[]);
  const avg = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.stars, 0) / reviews.length) * 10) / 10 : null;
  const level = levelFor(p.sold_count);
  const where = [((area.data as unknown as { barangay: { name: string } | null } | null)?.barangay?.name), ((area.data as unknown as { town: { name: string } | null } | null)?.town?.name)].filter(Boolean)[0] as string | undefined;
  const since = f.dateTime(new Date(p.created_at), { year: 'numeric' });
  const plan = plans.get(id);
  const shop = shopRes.data as { id: string; name: string } | null;
  const nav = <AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />;

  const grid = items.length
    ? <CardGrid items={items} plans={Object.fromEntries(plans)} boosted={[...boosted]} favs={[...favs]} signedIn={!!me} />
    : <div className="empty"><XIcon name="box" size={44} stroke={1.5} /><p>{t('noListings')}</p></div>;
  const revList = reviews.length === 0
    ? <div className="empty"><XIcon name="star" size={44} stroke={1.5} /><p>{t('noReviews')}</p></div>
    : <div>{reviews.map((r, i) => (
      <article key={i} className="box" data-testid="review" style={{ margin: '0 16px 10px' }}>
        <span className="a-star" aria-label={`${r.stars}/5`}>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</span> <span className="muted" style={{ fontSize: 13 }}>· {r.author?.display_name ?? t('unnamed')}</span>
        {r.body && <p style={{ margin: '6px 0 0' }}>{r.body}</p>}
      </article>))}</div>;
  const lvl = (
    <div className="a-lvlpill"><XIcon name={LEVEL_ICON[level.key]} size={16} stroke={1.8} />{tx('levelLine', { lv: level.level - 1, name: tx(`lvl_${level.key}`), n: p.sold_count })}</div>
  );

  if (mine) {
    // "My public profile" (prototype `myPublic`): how buyers see me.
    return (
      <>
        <div className="view" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}><PageTitle title={p.display_name ?? t('unnamed')} />
          <header className="top">
            <Link href="/app/me" className="ib" aria-label={tx('back')}><Icon name="back" size={22} /></Link>
            <h2 className="disp">{tx('myProfile')}</h2>
            <span className="spn" style={{ marginRight: 6 }}>{tx('preview')}</span>
          </header>
          <div className="scroll">
            <div style={{ background: 'linear-gradient(170deg,#00C2A8,#00957F)', height: 90 }} />
            <div style={{ padding: '0 18px 14px', marginTop: -44, textAlign: 'center', background: '#fff' }}>
              <div style={{ border: '4px solid #fff', borderRadius: '50%', width: 96, margin: '0 auto', background: '#fff' }}><Av path={p.avatar_path} name={p.display_name} size={88} seed={id} /></div>
              <h1 className="disp" style={{ margin: '8px 0 2px', fontSize: 24 }}>{p.display_name ?? t('unnamed')}</h1>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>{where && <><Icon name="pin" size={13} /> {where} · </>}{tx('memberSince', { y: since })} · <XIcon name="check" size={13} /> {tx('verifiedEmail')}</p>
              <div style={{ marginTop: 10 }}>{lvl}</div>
              <div className="a-stats">
                <div className="stat"><b>{items.length}</b><span>{tx('listings')}</span></div>
                <div className="stat"><b>{p.sold_count}</b><span>{tx('soldLabel')}</span></div>
                <div className="stat"><b>{avg ? `${avg}★` : '—'}</b><span>{avg ? tx('nReviews', { n: reviews.length }) : tx('noRatingYet')}</span></div>
              </div>
            </div>
            <Tabs initial={tab === 'reviews' ? 1 : 0} tabs={[tx('listings'), tx('reviews'), tx('aboutMe')]} panels={[grid, revList,
              <div key="about" className="box" style={{ margin: '0 16px' }}>{p.about ? <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{p.about}</p> : <p className="muted" style={{ margin: 0 }}>{tx('noAbout')}</p>}</div>]} />
            <div style={{ padding: '14px 16px' }}><Link href="/app/me/edit" className="btn">{t('edit')}</Link></div>
          </div>
        </div>
        {nav}
      </>
    );
  }

  return (
    <>
      <div className="view" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}><PageTitle title={p.display_name ?? t('unnamed')} />
        <header className="top">
          <Link href="/app/search" className="ib" aria-label={tx('back')} id="seller-back"><Icon name="back" size={22} /></Link>
          <h2 className="disp" />
          <span className="a-report" style={{ position: 'relative', width: 44, height: 44, display: 'flex' }}>
            <span className="ib" aria-hidden><Icon name="dots" size={22} /></span>
            <span className="a-overlay-btn" style={{ position: 'absolute', inset: 0, opacity: 0, display: 'flex' }}><SafetyMenu userId={id} userName={p.display_name ?? ''} /></span>
          </span>
        </header>
        <div className="scroll">
          <div style={{ padding: '10px 20px 20px', textAlign: 'center', background: '#fff' }}>
            <div style={{ width: 88, margin: '0 auto' }}><Av path={p.avatar_path} name={p.display_name} size={88} seed={id} /></div>
            <h1 className="disp" style={{ margin: '12px 0 4px', fontSize: 24 }}>{p.display_name ?? t('unnamed')} {plan && <span className={plan === 'business' ? 'bzb' : 'plb'}>{plan === 'business' ? 'BUSINESS' : '★ PLUS'}</span>} <VerifiedMark label={tx('verifiedEmail')} /></h1>
            <p className="muted" style={{ margin: 0, fontSize: 14 }} data-testid="since">{where && <><Icon name="pin" size={14} /> {where} · </>}{tx('memberSince', { y: since })}</p>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 10, flexWrap: 'wrap' }}>
              <span className="chip sel" style={{ height: 32, fontSize: 12 }}><XIcon name="verified" size={16} />{tx('verifiedEmail')}</span>
            </div>
            <div style={{ marginTop: 10 }}>{lvl}</div>
            {p.about && <p style={{ margin: '12px 0 0', whiteSpace: 'pre-wrap', fontSize: 14 }}>{p.about}</p>}
            <div className="a-stats">
              <div className="stat"><b>{items.length}</b><span>{tx('listings')}</span></div>
              <div className="stat"><b data-testid="rating">{avg ? `${avg}★` : '—'}</b><span>{avg ? tx('nReviews', { n: reviews.length }) : tx('noRatingYet')}</span></div>
            </div>
            {shop && <Link href={`/app/shop/${shop.id}`} className="btn ghost" style={{ marginTop: 12 }}><Icon name="store" size={18} />{tsh('visit', { name: shop.name })}</Link>}
          </div>
          <Tabs initial={tab === 'reviews' ? 1 : 0} tabs={[tx('tabListings'), `${tx('reviews')} (${reviews.length})`]} panels={[grid, revList]} />
        </div>
      </div>
      {nav}
    </>
  );
}
