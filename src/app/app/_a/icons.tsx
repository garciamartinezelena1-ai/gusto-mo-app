import { Icon, type IconName } from '@/components/Icon';

// Icons of the prototype that the shared Icon component does not have (kept here so the shared file stays untouched).
const EXTRA = {
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  rocket: '<path d="M5 15c-1 1-2 4-2 6 2 0 5-1 6-2M14 4c3-1 6-1 6-1s0 3-1 6l-7 7-5-5z"/><circle cx="15" cy="9" r="1.5"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 10c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
  flame: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-9-1 3-2 4-4 5 0-2-1-3-2-4-1 3-2 5-2 8a6 6 0 0 0 6 6z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  minus: '<path d="M5 12h14"/>',
  verified: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5v1.5M12 16v1.5"/>',
} as const;
export type XName = IconName | keyof typeof EXTRA;

export function XIcon({ name, size = 22, stroke = 2 }: { name: XName; size?: number; stroke?: number }) {
  if (name in EXTRA) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: EXTRA[name as keyof typeof EXTRA] }} />;
  }
  return <Icon name={name as IconName} size={size} stroke={stroke} />;
}

/** The green seal of the prototype. Sellers must confirm their email to publish, so every seller with a listing has it. */
export function VerifiedMark({ size = 16, label }: { size?: number; label: string }) {
  return (
    <span className="a-ver" title={label} aria-label={label}>
      <svg width={size} height={size} viewBox="0 0 24 24"><path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1 3 1 3-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6 1-3-1-3 2.8-1.6.9-3.1 3.2.3z" fill="currentColor" /><path d="M8 12l3 3 5-6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}

export const LEVEL_ICON: Record<string, XName> = { new: 'sprout', first_sale: 'check', active: 'tag', hot: 'flame', pro: 'coin', gusto_mo_seller: 'star', top_seller: 'trophy' };
