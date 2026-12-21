import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Icon } from '../Icon';
import { PgLogo } from './PgLogo';

export async function PgFooter({ chatUnread = 0 }: { chatUnread?: number }) {
  const t = await getTranslations('pg');
  const tl = await getTranslations('legal');
  const a = { display: 'block', color: 'var(--m)', textDecoration: 'none', marginTop: 8, fontSize: 14 } as const;
  return (
    <>
      <footer>
        <div className="wrap fg">
          <div><PgLogo size={34} /><p className="muted" style={{ maxWidth: 300, fontSize: 14 }}>{t('fTag')}</p></div>
          <div><b>{t('fCompany')}</b><Link href="/help" style={a}>{t('fAbout')}</Link></div>
          <div><b>{t('fHelp')}</b><Link href="/help" style={a}>{t('fHelpCentre')}</Link><Link href="/help" style={a}>{t('fSafety')}</Link><Link href="/terms" style={a}>{t('fTerms')}</Link><Link href="/privacy" style={a}>{t('fPrivacy')}</Link><Link href="/legal" style={a}>{tl('hubTitle')}</Link></div>
          <div><b>{t('fTowns')}</b><Link href="/place/el-nido" style={a}>El Nido</Link><Link href="/place/port-barton" style={a}>Port Barton</Link></div>
          <div><b>{t('fMe')}</b><Link href="/sell" style={a}>{t('sell')}</Link><Link href="/inbox" style={a}>{t('fMessages')}</Link><Link href="/me/listings" style={a}>{t('fMyListings')}</Link></div>
        </div>
        <div className="wrap" style={{ borderTop: '1px solid var(--line)', paddingTop: 18, paddingBottom: 26, color: 'var(--m)', fontSize: 13 }}>Gusto Mo {new Date().getFullYear()}</div>
      </footer>
      <nav className="mbar" aria-label={t('mHome')}>
        <Link href="/"><Icon name="home" size={22} />{t('mHome')}</Link>
        <Link href="/search"><Icon name="search" size={22} />{t('mSearch')}</Link>
        <Link href="/sell"><Icon name="plus" size={22} />{t('mSell')}</Link>
        <Link href="/inbox" aria-label={chatUnread > 0 ? `${t('mChat')} (${chatUnread})` : undefined} style={{ position: 'relative' }}><Icon name="chat" size={22} />{t('mChat')}{chatUnread > 0 && <span className="mbadge">{chatUnread > 9 ? '9+' : chatUnread}</span>}</Link>
        <Link href="/me"><Icon name="user" size={22} />{t('mMe')}</Link>
      </nav>
    </>
  );
}
