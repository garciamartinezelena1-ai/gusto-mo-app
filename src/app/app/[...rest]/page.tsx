import { notFound } from 'next/navigation';

// Any unknown /app/... address gets the app's own "not found" screen instead of the website's.
export default function AppUnknown() { notFound(); }
