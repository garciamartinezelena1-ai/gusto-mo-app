import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { AppCard } from '../../AppCard';
import { Ico } from '../../_b/Ico';
import { createClient } from '@/lib/supabase/server';
import { photoUrl, type ListingCard } from '@/lib/listings';
import '../../_b/b.css';

export const dynamic = 'force-dynamic';

export default async function AppMySold() {
  const t = await getTranslations('appMe');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/sold');
  const { data, error } = await supabase.from('listings').select('id,title,price_centavos,status,category_id,created_at,town:places!listings_town_id_fkey(name),listing_photos(path,position)').eq('seller_id', user.id).eq('status', 'sold').order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error('sold');
  const items: ListingCard[] = (data ?? []).map((r) => {
    const ph = ((r.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position)[0];
    return { id: r.id, title: r.title, price_centavos: r.price_centavos, status: r.status, category_id: r.category_id, created_at: r.created_at, town: (r.town as unknown as { name: string } | null)?.name ?? null, photo: photoUrl(ph?.path ?? null) };
  });
  return (
    <div className="view scroll nonav"><TopBar title={t('mySold')} back="/app/me" />
      {items.length ? <div className="grid" style={{ paddingTop: 14 }}>{items.map((it) => <AppCard key={it.id} it={it} />)}</div>
        : <div className="empty"><Ico name="bag" size={44} stroke={1.5} /><p><b>{t('noSoldTitle')}</b></p><p className="muted" style={{ fontSize: 13 }}>{t('noSoldText')}</p><Link href="/app" className="btn gm-cta">{t('explore')}</Link></div>}
    </div>
  );
}
