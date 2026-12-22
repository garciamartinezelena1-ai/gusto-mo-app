import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import type { Message, Meetup, Offer } from '@/lib/chat';
import { PgShell } from '@/components/proto/PgShell';
import { InboxList } from '@/components/InboxList';
import { ChatRoom } from './ChatRoom';

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin');

  // Row-level security guarantees only the two people in the chat can read any of this.
  const { data: conv } = await supabase.from('conversations').select('id,listing_id,buyer_id,seller_id').eq('id', id).maybeSingle();
  if (!conv) notFound();
  const otherId = user.id === conv.buyer_id ? conv.seller_id : conv.buyer_id;
  const [listingRes, otherRes, msgRes, offerRes, meetRes] = await Promise.all([
    supabase.from('listings').select('id,title,price_centavos,status,seller_id,sold_to,listing_photos(path,position)').eq('id', conv.listing_id).maybeSingle(),
    supabase.from('profiles').select('display_name,avatar_path').eq('id', otherId).maybeSingle(),
    supabase.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: false }).limit(300),
    supabase.from('offers').select('*').eq('conversation_id', id).order('created_at', { ascending: true }),
    supabase.from('meetups').select('*').eq('conversation_id', id).order('created_at', { ascending: true }),
  ]);
  const l = listingRes.data;
  if (!l) notFound();
  let reviewed = false;
  if (l.status === 'sold' && l.sold_to === user.id) {
    reviewed = Boolean((await supabase.from('reviews').select('id').eq('author_id', user.id).eq('listing_id', l.id).maybeSingle()).data);
  }
  const photos = ((l.listing_photos as { path: string; position: number }[]) ?? []).sort((a, b) => a.position - b.position);

  return (
    <PgShell bare>
    <div className="chat-split">
      <aside className="chat-split-list" aria-label="Conversations"><InboxList active={id} /></aside>
    <ChatRoom
      key={id}
      me={user.id} convId={id} role={user.id === conv.seller_id ? 'seller' : 'buyer'} otherId={otherId} otherName={otherRes.data?.display_name ?? ''} otherAvatar={otherRes.data?.avatar_path ?? null}
      listing={{ id: l.id, title: l.title, price_centavos: l.price_centavos, status: l.status, seller_id: l.seller_id, sold_to: l.sold_to, photo: photoUrl(photos[0]?.path ?? null) }}
      initial={{ messages: [...((msgRes.data ?? []) as Message[])].reverse(), offers: (offerRes.data ?? []) as Offer[], meetups: (meetRes.data ?? []) as Meetup[] }}
      reviewed={reviewed}
    />
    </div>
    </PgShell>
  );
}
