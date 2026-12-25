import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import cats from '@/data/categories.json';
import { Icon, type IconName } from '@/components/Icon';
import { createClient } from '@/lib/supabase/server';
import { isUuid, shopImageUrl } from '@/lib/shop';
import { levelFor } from '@/lib/levels';
import { AppNav } from '../../AppNav';
import { CardGrid } from '../../_a/ACard';
import { FollowBtn } from '../../_a/Follow';
import { CARD_SELECT, boostedSet, favsOf, plansOf, toCard, type Db } from '../../_a/data';
import { LEVEL_ICON, VerifiedMark, XIcon } from '../../_a/icons';
import { tint } from '../../_a/util';
import { CoverButtons, MessageBtn } from './ShopBits';
import '../../_a/a.css';

import { PageTitle } from '../../_a/PageTitle';
export const dynamic = 'force-dynamic';

export default async function AppShop({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = (await createClient()) as Db;
  const { data: s } = await supabase.from('shops')
    .select('id,owner_id,name,description,location_text,opening_hours,contact,logo_path,cover_path,town:places!shops_town_id_fkey(name)').eq('id', id).maybeSingle();
  if (!s) notFound();
  const t = await getTranslations('shop');
  const ta = await getTranslations('app');
  const tx = await getTranslations('appSearch');
  const tc = await getTranslations('categories');
  const tp = await getTranslations('profile');
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: ls }, fol, { count }, { data: rv }, { data: owner }, plans, boosted] = await Promise.all([
    supabase.from('listings').select(CARD_SELECT).eq('seller_id', s.owner_id).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(60),
    user ? supabase.from('shop_follows').select('shop_id').eq('shop_id', id).eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('shop_follows').select('user_id', { count: 'exact', head: true }).eq('shop_id', id),
    supabase.from('reviews').select('stars,body,created_at,author:profiles!reviews_author_id_fkey(display_name)').eq('subject_user_id', s.owner_id).order('created_at', { ascending: false }).limit(20),
    supabase.from('profiles').select('sold_count').eq('id', s.owner_id).maybeSingle(),
    plansOf(supabase, [s.owner_id]),
    boostedSet(supabase),
  ]);
  const items = ((ls ?? []) as unknown as Record<string, unknown>[]).map(toCard);
  const favs = await favsOf(supabase, user?.id ?? null, items.map((i) => i.id));
  const reviews = ((rv ?? []) as unknown as { stars: number; body: string | null; author: { display_name: string | null } | null }[]);
  const avg = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.stars, 0) / reviews.length) * 10) / 10 : null;
  const town = (s.town as unknown as { name: string } | null)?.name;
  const cover = shopImageUrl(s.cover_path); const logo = shopImageUrl(s.logo_path);
  const mine = user?.id === s.owner_id;
  const level = levelFor((owner as { sold_count: number } | null)?.sold_count ?? 0);
  const shopCats = [...new Set(items.map((i) => i.category_id))].map((c) => cats.find((x) => x.id === c)).filter(Boolean) as typeof cats;
  const contact = (s.contact as string | null)?.trim() || null;
  const tel = contact && /^[+\d][\d\s().-]{6,}$/.test(contact) ? contact.replace(/[^\d+]/g, '') : null;
  const c0 = tint(s.name);
  const lines = [s.location_text, town].filter(Boolean).join(', ');

  return (
    <>
      <div className="view" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}><PageTitle title={s.name} />
        <div className="scroll">
          <div data-testid="shop-head" style={{ height: 170, position: 'relative', background: cover ? `url(${cover}) center/cover` : `linear-gradient(120deg,${c0},#1F2D2A)` }}>
            <CoverButtons title={s.name} />
            {!cover && <span style={{ position: 'absolute', right: 20, bottom: 18, color: 'rgba(255,255,255,.35)' }}><Icon name="store" size={64} stroke={1.4} /></span>}
          </div>
          <div style={{ padding: '0 18px 16px', marginTop: -38, position: 'relative', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="av" style={{ width: 80, height: 80, fontSize: 32, border: '4px solid var(--bg)', background: logo ? `url(${logo}) center/cover` : c0 }}>{logo ? '' : s.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <h1 className="disp" style={{ margin: 0, fontSize: 24 }}>{s.name}</h1>
              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="a-lvl"><XIcon name={LEVEL_ICON[level.key]} size={10} stroke={2.2} />{tx(`lvl_${level.key}`)}</span>
                <span className="bzb"><Icon name="store" size={10} stroke={2.5} />BUSINESS</span>
                {plans.get(s.owner_id) === 'plus' && <span className="plb">★ PLUS</span>}
                <VerifiedMark label={tx('verifiedEmail')} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 14, fontSize: 13, flexWrap: 'wrap' }}>
              {town && <span><Icon name="pin" size={14} /> {town}</span>}
              {avg && <span>★ {avg} ({reviews.length})</span>}
              <span><Icon name="box" size={14} /> {tx('nProducts', { n: items.length })}</span>
              <span><Icon name="user" size={14} /> {t('followers', { n: count ?? 0 })}</span>
            </div>
            {shopCats.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{shopCats.map((c) => <Link key={c.id} className="chip" style={{ height: 30, fontSize: 12 }} href={`/app/search?cat=${c.id}`}><Icon name={c.icon as IconName} size={16} />{tc(c.id)}</Link>)}</div>}
            {s.description && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#3E504C', whiteSpace: 'pre-wrap' }}>{s.description}</p>}
            {(lines || s.opening_hours || contact) && (
              <div className="box a-info">
                {lines && <span><Icon name="pin" size={20} />{lines}</span>}
                {s.opening_hours && <span><Icon name="clock" size={20} />{s.opening_hours}</span>}
                {contact && <span><Icon name="phone" size={20} />{contact}</span>}
              </div>)}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {mine
                ? <Link href="/app/shop/edit" className="btn">{t('edit')}</Link>
                : (<>
                  <FollowBtn shopId={id} following={Boolean(fol.data)} signedIn={!!user} variant="big" />
                  {items[0] && <MessageBtn listingId={items[0].id} signedIn={!!user} />}
                  {tel && <a className="btn ghost" style={{ width: 'auto', padding: '0 16px' }} href={`tel:${tel}`} aria-label={tx('call')}><Icon name="phone" size={20} /></a>}
                </>)}
            </div>
          </div>
          <h3 className="sec disp">{tx('catalog')} <span className="muted" style={{ fontSize: 13, fontWeight: 500 }}>{tx('nProducts', { n: items.length })}</span></h3>
          {items.length ? <CardGrid items={items} plans={Object.fromEntries(plans)} boosted={[...boosted]} favs={[...favs]} signedIn={!!user} /> : <div className="empty">{t('noListings')}</div>}
          <h3 className="sec disp">{tx('reviews')}</h3>
          {reviews.length === 0 ? <div className="empty" style={{ padding: '24px 30px' }}>{tp('noReviews')}</div> : reviews.map((r, i) => (
            <article key={i} className="box" style={{ margin: '0 16px 10px', padding: '10px 14px' }}>
              <span className="a-star">{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</span> <span className="muted" style={{ fontSize: 12 }}>· {r.author?.display_name ?? tp('unnamed')}</span>
              {r.body && <p style={{ margin: '2px 0 0', fontSize: 14 }}>{r.body}</p>}
            </article>))}
          <p style={{ padding: '18px 16px' }}><Link href={`/app/u/${s.owner_id}`} style={{ fontWeight: 700, color: 'var(--b)' }}>{t('seller')}</Link></p>
        </div>
      </div>
      <AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
