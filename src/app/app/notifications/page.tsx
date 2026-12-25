import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../TopBar';
import { AppNav } from '../AppNav';
import { createClient } from '@/lib/supabase/server';
import { photoUrl } from '@/lib/listings';
import { avatarUrl } from '@/lib/profile';
import type { Notif } from '@/lib/notifications';
import { AppNotificationList } from './AppNotificationList';
import '../_b/b.css';

export const dynamic = 'force-dynamic';

export default async function AppNotifications() {
  const t = await getTranslations('notifs');
  const ta = await getTranslations('app');
  let user = null; let rows: Notif[] = [];
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
    if (user) {
      const res = await supabase.from('notifications').select('id,type,body,link,read_at,created_at,priority').order('created_at', { ascending: false }).limit(60);
      if (res.error) throw new Error('notifications'); // the app error screen (retry), not "nothing yet"
      rows = (res.data as Notif[] | null) ?? [];
    }
    // Picture for each notification (same as the website): the item's photo for chat / listing links, the person's avatar for profile links.
    const ids = (re: RegExp) => [...new Set(rows.map((n) => n.link?.match(re)?.[1]).filter((x): x is string => !!x))];
    const chatIds = ids(/^\/chat\/([0-9a-f-]{36})$/i); const profIds = ids(/^\/u\/([0-9a-f-]{36})$/i);
    const [chats, profs] = await Promise.all([
      chatIds.length ? supabase.from('conversations').select('id,listing_id').in('id', chatIds) : { data: [] },
      profIds.length ? supabase.from('profiles').select('id,avatar_path').in('id', profIds) : { data: [] },
    ]);
    const chatListing = new Map((chats.data ?? []).map((c: { id: string; listing_id: string }) => [c.id, c.listing_id]));
    const listingIds = [...new Set([...ids(/^\/listing\/([0-9a-f-]{36})$/i), ...chatListing.values()])];
    const photos = listingIds.length ? (await supabase.from('listing_photos').select('listing_id,path,position').in('listing_id', listingIds).order('position')).data ?? [] : [];
    const firstPhoto = new Map<string, string>();
    for (const p of photos as { listing_id: string; path: string }[]) if (!firstPhoto.has(p.listing_id)) firstPhoto.set(p.listing_id, p.path);
    const avatars = new Map((profs.data ?? []).map((p: { id: string; avatar_path: string | null }) => [p.id, p.avatar_path]));
    rows = rows.map((n) => {
      const m = n.link?.match(/^\/(chat|listing|u)\/([0-9a-f-]{36})$/i);
      if (!m) return n;
      const img = m[1] === 'u' ? avatarUrl(avatars.get(m[2]) ?? null) : photoUrl(firstPhoto.get(m[1] === 'chat' ? chatListing.get(m[2]) ?? '' : m[2]) ?? null);
      return { ...n, img: img ?? null };
    });
  }
  return (
    <><div className="view scroll"><TopBar title={t('title')} back="/app" />
      {!user ? <div className="empty"><p>{t('signIn')}</p><Link href="/app/signin?next=/app/notifications" className="btn" style={{ textDecoration: 'none' }}>{t('signInCta')}</Link></div> : <AppNotificationList initial={rows} />}
    </div><AppNav labels={{ home: ta('navHome'), search: ta('navSearch'), sell: ta('navSell'), chat: ta('navChat'), me: ta('navMe') }} /></>
  );
}
