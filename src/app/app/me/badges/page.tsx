import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { TopBar } from '../../TopBar';
import { Ico, type IcoName } from '../../_b/Ico';
import { badgesOf, levelProgress } from '../../_b/badges';
import { LEVELS } from '@/lib/levels';
import { ratingSummary } from '@/lib/profile';
import { createClient } from '@/lib/supabase/server';
import '../../_b/b.css';

export const dynamic = 'force-dynamic';

const BADGE_ICON: Record<string, IcoName> = { ver: 'badge', first: 'check', active: 'list', top: 'star', ship: 'truck' };
const LEVEL_ICON: IcoName[] = ['sprout', 'check', 'list', 'bolt', 'star', 'badge', 'trophy'];

/** Levels (from sold items only) and achievements, all computed from the person's real data. */
export default async function AppBadges() {
  const t = await getTranslations('appMe');
  const l = await getTranslations('levels');
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/app/me');
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) redirect('/app/signin?next=/app/me/badges');
  const [pr, ls, rv] = await Promise.all([
    supabase.from('profiles').select('sold_count').eq('id', user.id).maybeSingle(),
    supabase.from('listings').select('id', { count: 'exact', head: true }).eq('seller_id', user.id).neq('status', 'removed'),
    supabase.from('reviews').select('stars').eq('subject_user_id', user.id).limit(500),
  ]);
  const sold = pr.data?.sold_count ?? 0;
  const rating = ratingSummary(((rv.data ?? []) as { stars: number }[]));
  const badges = badgesOf({ emailConfirmed: Boolean(user.email_confirmed_at), sold, listings: ls.count ?? 0, ratingCount: rating?.count ?? 0, ratingAvg: rating?.average ?? 0 });
  const n = badges.filter((b) => b.ok).length;
  const lp = levelProgress(sold);
  return (
    <div className="view scroll nonav"><TopBar title={t('badges')} back="/app/me" />
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="box">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{t('levelLine', { n: lp.level, name: l(lp.key).toUpperCase() })}</b><span className="muted">{t('sales', { n: sold })}</span></div>
          <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${lp.percent}%`, background: 'var(--b)' }} /></div>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>{lp.isMax ? t('topLevel') : t('untilNext', { n: lp.soldToNext, name: l(lp.nextKey as 'new') })}</p>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 11 }}>{t('levelRule')}</p>
        </div>
        <h3 className="disp" style={{ margin: '6px 2px 0', fontSize: 16 }}>{t('levels')}</h3>
        {LEVELS.map((lv, i) => {
          const ok = sold >= lv.min;
          return (
            <div key={lv.key} className="box" data-testid="level-row" style={{ display: 'flex', gap: 12, alignItems: 'center', opacity: ok ? 1 : 0.6 }}>
              <span style={{ width: 46, height: 46, borderRadius: 14, background: ok ? 'var(--l)' : '#EEF2F1', color: ok ? 'var(--b)' : '#6B7C78', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico name={LEVEL_ICON[i]} /></span>
              <span style={{ flex: 1 }}><b>{t('levelLine', { n: i + 1, name: l(lv.key) })}</b><br /><span className="muted" style={{ fontSize: 12 }}>{lv.min === 0 ? t('levelStart') : t('levelNeeds', { n: lv.min })}</span></span>
              {ok ? <span style={{ color: 'var(--b)' }}><Ico name="check" /></span> : <Ico name="lock" size={18} />}
            </div>
          );
        })}
        <div className="box">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{t('earned')}</b><span className="muted">{t('ofN', { n, total: badges.length })}</span></div>
          <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${(n / badges.length) * 100}%`, background: 'var(--b)' }} /></div>
        </div>
        {badges.map((b) => (
          <div key={b.id} className="box" data-testid="badge-row" style={{ display: 'flex', gap: 12, alignItems: 'center', opacity: b.ok ? 1 : 0.6 }}>
            <span style={{ width: 46, height: 46, borderRadius: 14, background: b.ok ? 'var(--l)' : '#EEF2F1', color: b.ok ? 'var(--b)' : '#6B7C78', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico name={BADGE_ICON[b.id]} /></span>
            <span style={{ flex: 1 }}><b>{t(`badge.${b.id}.n`)}</b><br /><span className="muted" style={{ fontSize: 12 }}>{t(`badge.${b.id}.d`)}</span></span>
            {b.soon ? <span className="soon">{t('soon')}</span> : b.ok ? <span style={{ color: 'var(--b)' }}><Ico name="check" /></span> : <Ico name="lock" size={18} />}
          </div>
        ))}
        <p className="muted" style={{ fontSize: 12 }}>{t('badgesNote')}</p>
      </div>
    </div>
  );
}
