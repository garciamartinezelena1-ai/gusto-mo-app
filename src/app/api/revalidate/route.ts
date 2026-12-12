import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { FEED_CACHE_TAG } from '@/lib/cache-policy';
import { allow } from '@/lib/throttle';

// Called by the app right after a listing is published so it shows up in the cached public feed immediately.
// Only signed-in users can trigger it, and it only refreshes public data; it never returns or accepts any content.
export async function POST() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return NextResponse.json({ ok: false }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  // Purging the shared cache makes the next visitors hit the database: one purge per person per 10 s, and one per 2 s overall.
  if (!allow(`purge:${user.id}`, 10_000) || !allow('purge:all', 2_000)) return NextResponse.json({ ok: true, throttled: true }, { status: 429 });
  revalidateTag(FEED_CACHE_TAG);
  return NextResponse.json({ ok: true });
}
