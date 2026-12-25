import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { isUuid } from '@/lib/shop';
import { AppCard } from '../../AppCard';
import { PostedActions } from './PostedActions';
import '../sell.css';

import { PageTitle } from '../../_a/PageTitle';
export const dynamic = 'force-dynamic';

const COLORS = ['#00C2A8', '#E89A1C', '#1F8FB8', '#C25586', '#7C5CD6', '#D2603A'];

/** "Naka-post na!": celebration after publishing, with the real listing card. */
export default async function AppPosted({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (!id || !isUuid(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect(`/app/signin?next=/app/sell`);
  const { data: l } = await supabase.from('listings')
    .select('id,title,price_centavos,status,category_id,created_at,seller_id,town:places!listings_town_id_fkey(name),barangay:places!listings_barangay_id_fkey(name),listing_photos(path,position)')
    .eq('id', id).maybeSingle();
  const t = await getTranslations('appSell');
  if (!l || l.seller_id !== user.id) return (<div className="view scroll"><div className="empty"><p>{t('postedMissing')}</p></div></div>);
  const town = (l.town as unknown as { name: string } | null)?.name ?? null;
  const place = (l.barangay as unknown as { name: string } | null)?.name ?? town;
  const ph = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
  return (
    <div className="view scroll" style={{ paddingBottom: 0 }}><PageTitle title={t('postedTitle')} />
      <div className="posted">
        {COLORS.flatMap((c, i) => [0, 1].map((j) => (
          <span key={`${i}-${j}`} className="confetti" aria-hidden style={{ left: `${(i * 2 + j) * 8 + 4}%`, background: c, animationDelay: `${(i * 2 + j) * 0.12}s` }} />)))}
        <div className="posted-ok"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></div>
        <h1 className="disp" style={{ margin: '10px 0 0', fontSize: 30 }}>{t('postedTitle')}</h1>
        <p className="muted" style={{ margin: 0 }}>{t('postedSub', { place: place ?? 'Palawan' })}</p>
        <div style={{ width: 200, pointerEvents: 'none' }} aria-hidden>
          <AppCard it={{ id: l.id, title: l.title, price_centavos: l.price_centavos, status: l.status, category_id: l.category_id, created_at: l.created_at, town, place, photo: photoUrl(ph?.path ?? null) }} />
        </div>
        <PostedActions id={l.id} title={l.title} />
      </div>
    </div>
  );
}
