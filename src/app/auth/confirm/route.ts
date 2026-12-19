import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';

// Email links (confirm sign-up, magic link, reset password) that work in ANY browser or app:
// they carry a token_hash instead of a PKCE code, so they do not need the cookie of the browser that requested them.
// Supabase email templates must link to: {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/sell
const TYPES: EmailOtpType[] = ['signup', 'magiclink', 'recovery', 'email_change', 'email', 'invite'];

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = safeNext(searchParams.get('next'));
  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}/setup?next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}/signin?error=1`);
}
