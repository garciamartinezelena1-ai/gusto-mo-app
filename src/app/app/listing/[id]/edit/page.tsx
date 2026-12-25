import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../../TopBar';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { fromCentavos } from '@/lib/money';
import { AppSellForm as SellForm, type EditInitial } from '../../../sell/AppSellForm';

export const dynamic = 'force-dynamic';

export default async function AppEditListing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect(`/app/signin?next=/app/listing/${id}/edit`);
  const { data: l } = await supabase.from('listings')
    .select('*, town:places!listings_town_id_fkey(name), barangay:places!listings_barangay_id_fkey(name), listing_photos(path,position)')
    .eq('id', id).maybeSingle();
  // Only the owner edits, and only listings that are still open (sold/removed are closed in the database too).
  if (!l || l.seller_id !== user.id || !['available', 'reserved', 'paused'].includes(l.status)) notFound();
  const initial: EditInitial = {
    id, title: l.title, description: l.description ?? '', price: fromCentavos(l.price_centavos), cat: l.category_id, sub: l.subcategory_id ?? '',
    cond: (l.condition ?? '') as EditInitial['cond'],
    place: { town: (l.town as { name: string }).name, barangay: (l.barangay as { name: string } | null)?.name ?? null, freeText: null },
    pickup: l.pickup_available, delivery: l.seller_delivery, lot: l.is_lot,
    photos: ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position).map((p) => ({ ...p, url: photoUrl(p.path)! })),
  };
  const ta = await getTranslations('appSell');
  return (<div className="view scroll sell-view"><TopBar title={ta('editTitle')} back={`/app/listing/${id}`} /><SellForm userId={user.id} initial={initial} /></div>);
}
