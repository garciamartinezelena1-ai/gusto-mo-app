import { LegalPage } from '@/components/LegalPage';
import { getTranslations } from 'next-intl/server';
export async function generateMetadata() { const t = await getTranslations('legal'); return { title: t('privacyTitle') }; }

// Real text lives in messages/ui/*.json. It describes what the app actually does; have a Philippine lawyer review it
// (RA 10173) before you publish, and update LEGAL_UPDATED when it changes.
export default function Page() { return <LegalPage kind="privacy" />; }
