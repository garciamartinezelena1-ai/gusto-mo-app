import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PgShell } from '@/components/proto/PgShell';
import { PgCard } from '@/components/proto/PgCards';
import { Icon } from '@/components/Icon';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';
import { isUuid, shopImageUrl } from '@/lib/shop';
import { FollowButton } from './FollowButton';

export default async function ShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: s } = await supabase.from('shops')
    .select('id,owner_id,name,description,location_text,opening_hours,contact,logo_path,cover_path,town:places!shops_town_id_fkey(name)').eq('id', id).maybeSingle();
  if (!s) notFound();
  const t = await getTranslations('shop');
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
    <PgShell>
      <div data-testid="shop-head" className="shop-head">
        <div style={{ height: 240, background: cover ? `url(${cover}) center/cover` : 'linear-gradient(110deg,#DDEBE7,#E4E0D7)' }} />
        <div className="wrap">
          <div style={{ display: 'flex', gap: 22, alignItems: 'flex-end', marginTop: -56, flexWrap: 'wrap' }}>
            <span className="av" style={{ width: 120, height: 120, fontSize: 48, border: '5px solid var(--bg)', background: logo ? `url(${logo}) center/cover` : 'var(--biz)' }}>{logo ? '' : s.name.slice(0, 1).toUpperCase()}</span>
            <div style={{ flex: 1, paddingBottom: 6 }}>
              <h1 style={{ fontSize: 34 }}>{s.name}</h1>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }}><span className="bzb"><Icon name="store" size={10} stroke={2.6} />BUSINESS</span></div>
            </div>
            {mine ? <Link href="/shop/edit" className="btn" style={{ textDecoration: 'none' }}>{t('edit')}</Link>
              : <FollowButton shopId={id} userId={user?.id ?? null} following={Boolean(fol.data)} />}
          </div>
          <div className="pdp" style={{ gridTemplateColumns: '2fr 1fr', marginTop: 22 }}>
            <div>
              {s.description && <p style={{ fontSize: 17, margin: 0, whiteSpace: 'pre-wrap' }}>{s.description}</p>}
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 12, fontSize: 14 }}>
                <span><Icon name="pin" size={16} /> {[town, s.location_text].filter(Boolean).join(' · ')}</span>
                <span><Icon name="box" size={16} /> {t('listings', { n: items.length })}</span>
                <span><Icon name="user" size={16} /> {t('followers', { n: count ?? 0 })}</span>
              </div>
            </div>
            {(s.opening_hours || s.contact) && (
              <div className="box" style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {s.opening_hours && <span><Icon name="clock" size={16} /> {s.opening_hours}</span>}
                {s.contact && <span><Icon name="phone" size={16} /> {s.contact}</span>}
              </div>)}
          </div>
          <div className="sec"><h2>{t('listings', { n: items.length })}</h2></div>
          {items.length ? <div className="grid">{await Promise.all(items.map((it, i) => <PgCard key={it.id} it={it} si={i} />))}</div> : <p className="muted">{t('noListings')}</p>}
          <p style={{ marginTop: 28 }}><Link href={`/u/${s.owner_id}`} style={{ fontWeight: 700, color: 'var(--b)', textDecoration: 'none' }}>{t('seller')}</Link></p>
        </div>
      </div>
    </PgShell>
  );
}
