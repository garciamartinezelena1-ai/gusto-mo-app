import { NextResponse } from 'next/server';

// Health check for uptime monitors (UptimeRobot, Better Stack...). Does ONE cheap real query through the same public
// door the app uses, with a 3 s timeout. Returns only ok/not ok: no versions, hostnames or error details.
export const dynamic = 'force-dynamic';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const headers = { 'cache-control': 'no-store' };
  if (!url || !key) return NextResponse.json({ ok: false }, { status: 503, headers });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 3000);
  try {
    const r = await fetch(`${url}/rest/v1/categories?select=id&limit=1`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: ctl.signal, cache: 'no-store' });
    return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 503, headers });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers });
  } finally {
    clearTimeout(timer);
  }
}
