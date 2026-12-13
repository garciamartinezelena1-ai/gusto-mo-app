import { LegalPage } from '@/components/LegalPage';

// Real text lives in messages/ui/*.json. It describes what the app actually does; have a Philippine lawyer review it
// (RA 10173) before you publish, and update LEGAL_UPDATED when it changes.
export default function Page() { return <LegalPage kind="privacy" />; }
