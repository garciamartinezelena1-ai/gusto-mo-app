import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';
import { isUuid, shopImageUrl } from '@/lib/shop';
import { FollowButton } from '@/app/shop/[id]/FollowButton';
import { TopBar } from '../../TopBar';
import { AppCard } from '../../AppCard';
import { AppNav } from '../../AppNav';

export const dynamic = 'force-dynamic';

export default async function AppShop({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: s } = await supabase.from('shops')
    .select('id,owner_id,name,description,location_text,opening_hours,contact,logo_path,cover_path,town:places!shops_town_id_fkey(name)').eq('id', id).maybeSingle();
  if (!s) notFound();
  const t = await getTranslations('shop');
  const ta = await getTranslations('app');
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: ls }, fol, { count }] = await Promise.all([
    supabase.from('listings').select('id,title,price_centavos,previous_price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position)')
      .eq('seller_id', s.owner_id).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(60),
    user ? supabase.from('shop_follows').select('shop_id').eq('shop_id', id).eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('shop_follows').select('user_id', { count: 'exact', head: true }).eq('shop_id', id),
  ]);
  const items: ListingCard[] = (ls ?? []).map((r) => {
    const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return { id: r.id, title: r.title, price_centavos: r.price_centavos, status: r.status, category_id: r.category_id, created_at: r.created_at,
      was: (r.previous_price_centavos as number | null) ?? null, town: (r.town as unknown as { name: string } | null)?.name ?? null, photo: photoUrl(ph?.path ?? null) };
  });
  const town = (s.town as unknown as { name: string } | null)?.name;
  const cover = shopImageUrl(s.cover_path); const logo = shopImageUrl(s.logo_path);
  const mine = user?.id === s.owner_id;
  return (
    <>
      <div className="view scroll">
        <TopBar title={s.name} />
        <div data-testid="shop-head" style={{ height: 130, background: cover ? `url(${cover}) center/cover` : 'linear-gradient(110deg,#00C2A8,#008F7A)' }} />
        <div style={{ padding: '0 16px' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', marginTop: -36 }}>
            <span className="av" style={{ width: 76, height: 76, fontSize: 30, border: '4px solid #fff', background: logo ? `url(${logo}) center/cover` : 'var(--p)' }}>{logo ? '' : s.name.slice(0, 1).toUpperCase()}</span>
            <div style={{ flex: 1, paddingBottom: 4 }}>{mine ? <Link href="/shop/edit" className="btn" style={{ height: 44 }}>{t('edit')}</Link> : <FollowButton shopId={id} userId={user?.id ?? null} following={Boolean(fol.data)} />}</div>
          </div>
          {s.description && <p style={{ margin: '12px 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{s.description}</p>}
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12, fontSize: 13 }} className="muted">
            <span><Icon name="pin" size={14} /> {[town, s.location_text].filter(Boolean).join(' · ')}</span>
            <span><Icon name="user" size={14} /> {t('followers', { n: count ?? 0 })}</span>
          </div>
          {(s.opening_hours || s.contact) && (
            <div className="box" style={{ marginTop: 12, fontSize: 14, display: 'grid', gap: 6 }}>
              {s.opening_hours && <span><Icon name="clock" size={16} /> {s.opening_hours}</span>}
              {s.contact && <span><Icon name="phone" size={16} /> {s.contact}</span>}
            </div>)}
        </div>
        <h3 className="sec disp">{t('listings', { n: items.length })}</h3>
        {items.length ? <div className="grid">{items.map((it) => <AppCard key={it.id} it={it} />)}</div> : <div className="empty">{t('noListings')}</div>}
        <p style={{ padding: '18px 16px' }}><Link href={`/app/u/${s.owner_id}`} style={{ fontWeight: 700, color: 'var(--b)' }}>{t('seller')}</Link></p>
      </div>
      <AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
