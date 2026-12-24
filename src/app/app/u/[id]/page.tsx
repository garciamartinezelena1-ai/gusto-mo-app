import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';
import { levelFor } from '@/lib/levels';
import { ratingSummary } from '@/lib/profile';
import { TopBar } from '../../TopBar';
import { AppCard } from '../../AppCard';
import { AppNav } from '../../AppNav';

export const dynamic = 'force-dynamic';

export default async function AppProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: p } = await supabase.from('profiles').select('id,display_name,about,sold_count,created_at,avatar_path').eq('id', id).maybeSingle();
  if (!p) notFound(); // also what a blocked person sees: the profile is hidden by the database
  const t = await getTranslations('profile');
  const lv = await getTranslations('levels');
  const ta = await getTranslations('app');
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
  const reviews = (rv ?? []).map((r) => ({ stars: r.stars as number, body: r.body as string | null, author: (r.author as unknown as { display_name: string | null } | null)?.display_name ?? null }));
  const rating = ratingSummary(reviews);
  const level = levelFor(p.sold_count);
  return (
    <>
      <div className="view scroll">
        <TopBar title={t('title')} />
        <div className="box" style={{ margin: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Avatar path={p.avatar_path} name={p.display_name} size={64} />
            <div><h2 className="disp" style={{ fontSize: 20, margin: 0 }}>{p.display_name ?? t('unnamed')}</h2>
              <span style={{ fontWeight: 700, color: 'var(--b)', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="star" size={14} />{lv(level.key)} · {t('sold', { n: p.sold_count })}</span></div>
          </div>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }} data-testid="rating">
            {rating ? t('rating', { avg: rating.average, n: rating.count }) : t('noReviews')} · {t('since', { date: f.dateTime(new Date(p.created_at), { month: 'long', year: 'numeric' }) })}</p>
          {p.about && <p style={{ margin: '10px 0 0', whiteSpace: 'pre-wrap' }}>{p.about}</p>}
          {me?.id === id && <Link href="/me/edit" className="btn" style={{ marginTop: 12 }}>{t('edit')}</Link>}
        </div>
        <h3 className="sec disp">{t('listings', { n: items.length })}</h3>
        {items.length ? <div className="grid">{items.map((it) => <AppCard key={it.id} it={it} />)}</div> : <div className="empty">{t('noListings')}</div>}
        <h3 className="sec disp">{t('reviews')}</h3>
        {reviews.length === 0 ? <div className="empty">{t('noReviews')}</div> : reviews.map((r, i) => (
          <article key={i} className="box" data-testid="review" style={{ margin: '0 16px 10px' }}>
            <b>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</b> <span className="muted" style={{ fontSize: 13 }}>{r.author ?? t('unnamed')}</span>
            {r.body && <p style={{ margin: '6px 0 0' }}>{r.body}</p>}
          </article>))}
      </div>
      <AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} />
    </>
  );
}
