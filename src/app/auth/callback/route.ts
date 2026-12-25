import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { GET as nativeReturn } from '../native/route';

// OAuth (Google) and email-link return point. Only same-site relative paths are allowed in `next` (no open redirect).
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  // Google sign-in started inside the installed app: hand the code to the app (same path as the website, so it needs no extra allowed address).
  if (searchParams.get('native') === '1') return nativeReturn(request);
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next'));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/setup?next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}/signin?error=1`);
}
