import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { FEED_CACHE_TAG } from '@/lib/cache-policy';

// Called by the app right after a listing is published so it shows up in the cached public feed immediately.
// Only signed-in users can trigger it, and it only refreshes public data; it never returns or accepts any content.
export async function POST() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return NextResponse.json({ ok: false }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  revalidateTag(FEED_CACHE_TAG);
  return NextResponse.json({ ok: true });
}
