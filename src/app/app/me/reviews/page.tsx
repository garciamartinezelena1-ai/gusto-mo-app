import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { createClient } from '@/lib/supabase/server';
import { ratingSummary } from '@/lib/profile';
import { Ico } from '../../_b/Ico';
import { initial, tint } from '../../_b/tint';
import '../../_b/b.css';

export const dynamic = 'force-dynamic';

const Stars = ({ n, size = 14 }: { n: number; size?: number }) => <span style={{ color: '#F2B01E', letterSpacing: 1, fontSize: size }}>{'★'.repeat(n)}<span style={{ color: '#D5E0DD' }}>{'★'.repeat(5 - n)}</span></span>;

/** Reviews other people wrote about me (real rows only). */
export default async function AppMyReviews() {
  const t = await getTranslations('appMe');
  const f = await getFormatter();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/reviews');
  const { data } = await supabase.from('reviews').select('stars,body,created_at,author:profiles!reviews_author_id_fkey(display_name)').eq('subject_user_id', user.id).order('created_at', { ascending: false }).limit(100);
  const rows = ((data ?? []) as unknown as { stars: number; body: string | null; created_at: string; author: { display_name: string | null } | null }[]);
  const sum = ratingSummary(rows);
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: rows.filter((r) => r.stars === s).length }));
  return (
    <div className="view scroll nonav"><TopBar title={t('myReviews')} back="/app/me" />
      {!sum ? (
        <div className="empty"><Ico name="star" size={44} stroke={1.5} /><p><b>{t('noReviewsTitle')}</b></p><p className="muted" style={{ fontSize: 13 }}>{t('noReviewsText')}</p></div>
      ) : (
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="box" style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
            <div style={{ textAlign: 'center' }}><b className="disp" style={{ fontSize: 36 }}>{sum.average}</b><br /><Stars n={Math.round(sum.average)} size={16} /><br /><span className="muted" style={{ fontSize: 12 }}>{t('reviewsN', { n: sum.count })}</span></div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5 }}>
              {dist.map((d) => (
                <div key={d.s} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}><span style={{ width: 10 }}>{d.s}</span><div className="bar" style={{ flex: 1, height: 6 }}><i style={{ width: `${(d.n / sum.count) * 100}%`, background: '#F2B01E' }} /></div><span className="muted" style={{ width: 16, textAlign: 'right' }}>{d.n}</span></div>
              ))}
            </div>
          </div>
          {rows.map((r, i) => (
            <div key={i} className="box" data-testid="my-review" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="av" style={{ width: 34, height: 34, fontSize: 14, background: tint(r.author?.display_name) }}>{initial(r.author?.display_name)}</span>
                <b style={{ flex: 1 }}>{r.author?.display_name ?? t('someone')}</b><Stars n={r.stars} />
              </div>
              {r.body && <span style={{ fontSize: 14 }}>{r.body}</span>}
              <span className="muted" style={{ fontSize: 12 }}>{f.dateTime(new Date(r.created_at), { dateStyle: 'medium' })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
