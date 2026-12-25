import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import type { Message, Meetup, Offer } from '@/lib/chat';
import { AppChatRoom } from './AppChatRoom';

export const dynamic = 'force-dynamic';

export default async function AppChat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/app/signin?next=${encodeURIComponent(`/app/chat/${id}`)}`);

  // Row-level security guarantees only the two people in the chat can read any of this.
  const { data: conv } = await supabase.from('conversations').select('id,listing_id,buyer_id,seller_id').eq('id', id).maybeSingle();
  if (!conv) notFound();
  const otherId = user.id === conv.buyer_id ? conv.seller_id : conv.buyer_id;
  const [listingRes, otherRes, msgRes, offerRes, meetRes] = await Promise.all([
    supabase.from('listings').select('id,title,price_centavos,status,seller_id,sold_to,listing_photos(path,position)').eq('id', conv.listing_id).maybeSingle(),
    supabase.from('profiles').select('display_name,avatar_path,town_id').eq('id', otherId).maybeSingle(),
    supabase.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: false }).limit(300),
    supabase.from('offers').select('*').eq('conversation_id', id).order('created_at', { ascending: true }).limit(200),
    supabase.from('meetups').select('*').eq('conversation_id', id).order('created_at', { ascending: true }).limit(200),
  ]);
  const l = listingRes.data;
  if (!l) notFound();
  // Header details of the other person: real rating and place (both optional, best effort).
  const [revRes, placeRes] = await Promise.all([
    supabase.from('reviews').select('stars').eq('subject_user_id', otherId).limit(500),
    otherRes.data?.town_id ? supabase.from('places').select('name').eq('id', otherRes.data.town_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const stars = ((revRes.data ?? []) as { stars: number }[]).map((r) => r.stars);
  const otherRating = stars.length ? { avg: Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10, count: stars.length } : null;
  const otherPlace = (placeRes.data as { name?: string } | null)?.name ?? null;
  let reviewed = false;
  if (l.status === 'sold' && l.sold_to === user.id) {
    reviewed = Boolean((await supabase.from('reviews').select('id').eq('author_id', user.id).eq('listing_id', l.id).maybeSingle()).data);
  }
  const photos = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position);
  return (
    <AppChatRoom
      key={id}
      me={user.id} convId={id} role={user.id === conv.seller_id ? 'seller' : 'buyer'} otherId={otherId} otherName={otherRes.data?.display_name ?? ''} otherAvatar={otherRes.data?.avatar_path ?? null} otherRating={otherRating} otherPlace={otherPlace}
      listing={{ id: l.id, title: l.title, price_centavos: l.price_centavos, status: l.status, seller_id: l.seller_id, sold_to: l.sold_to, photo: photoUrl(photos[0]?.path ?? null) }}
      initial={{ messages: [...((msgRes.data ?? []) as Message[])].reverse(), offers: (offerRes.data ?? []) as Offer[], meetups: (meetRes.data ?? []) as Meetup[] }}
      reviewed={reviewed}
    />
  );
}
