import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { BottomNav } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { Icon } from '@/components/Icon';
import { ListingGrid } from '@/components/ListingGrid';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';
import { levelFor } from '@/lib/levels';
import { ratingSummary } from '@/lib/profile';
import { Avatar } from '@/components/Avatar';

export default async function PublicProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: p } = await supabase.from('profiles').select('id,display_name,about,sold_count,created_at,avatar_path').eq('id', id).maybeSingle();
  if (!p) notFound(); // also what a blocked person sees: the profile is hidden by the database
  const t = await getTranslations('profile');
  const lv = await getTranslations('levels');
  const f = await getFormatter();
  const me = (await supabase.auth.getUser()).data.user;
  const [{ data: ls }, { data: rv }] = await Promise.all([
    supabase.from('listings').select('id,title,price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position)')
      .eq('seller_id', id).in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(40),
    supabase.from('reviews').select('stars,body,created_at,author:profiles!reviews_author_id_fkey(display_name)').eq('subject_user_id', id).order('created_at', { ascending: false }).limit(30),
  ]);
  const items: ListingCard[] = (ls ?? []).map((r) => {
    const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return { id: r.id, title: r.title, price_centavos: r.price_centavos, status: r.status, category_id: r.category_id, created_at: r.created_at, town: (r.town as unknown as { name: string } | null)?.name ?? null, photo: photoUrl(ph?.path ?? null) };
  });
  const reviews = (rv ?? []).map((r) => ({ stars: r.stars as number, body: r.body as string | null, created_at: r.created_at as string, author: (r.author as unknown as { display_name: string | null } | null)?.display_name ?? null }));
  const rating = ratingSummary(reviews);
  const level = levelFor(p.sold_count);

  return (
    <div className="shell wide">
      <TopBar title={t('title')} />
      <main className="page">
        <section className="card-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Avatar path={p.avatar_path} name={p.display_name} size={72} />
            <h1 style={{ fontSize: 22, fontWeight: 800 }}>{p.display_name ?? t('unnamed')}</h1>
          </div>
          <p style={{ margin: '8px 0 0', fontWeight: 700, color: 'var(--action)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon name="star" size={18} />{lv(level.key)} · {t('sold', { n: p.sold_count })}</p>
          <p className="help" style={{ margin: '4px 0 0' }} data-testid="rating">
            {rating ? t('rating', { avg: rating.average, n: rating.count }) : t('noReviews')} · {t('since', { date: f.dateTime(new Date(p.created_at), { month: 'long', year: 'numeric' }) })}</p>
          {p.about && <p style={{ margin: '10px 0 0', whiteSpace: 'pre-wrap' }}>{p.about}</p>}
          {me?.id === id && <Link href="/me/edit" className="btn small" style={{ textDecoration: 'none', marginTop: 12, display: 'inline-block' }}>{t('edit')}</Link>}
        </section>
        <h2 style={{ fontSize: 17, fontWeight: 800 }}>{t('listings', { n: items.length })}</h2>
        {items.length ? <ListingGrid items={items} /> : <p className="help">{t('noListings')}</p>}
        <h2 style={{ fontSize: 17, fontWeight: 800 }}>{t('reviews')}</h2>
        {reviews.length === 0 ? <p className="help">{t('noReviews')}</p> : reviews.map((r, i) => (
          <article key={i} className="card-box" data-testid="review">
            <b>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</b> <span className="help">{r.author ?? t('unnamed')}</span>
            {r.body && <p style={{ margin: '6px 0 0' }}>{r.body}</p>}
          </article>))}
      </main>
      <BottomNav />
    </div>
  );
}
