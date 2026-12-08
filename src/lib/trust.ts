// Pure rules for reporting (mirrors the database constraints so people get a clear message before the request is sent).
export const REPORT_REASONS = ['scam', 'fake', 'inappropriate', 'prohibited', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportCheck = { ok: true; details: string | null } | { ok: false; error: 'text_required' | 'too_long' };

/** "Other" must carry a description for the moderation team (at least 3 characters); every other reason may carry one. */
export function checkReport(reason: ReportReason, rawDetails: string): ReportCheck {
  const details = rawDetails.trim();
  if (details.length > 1000) return { ok: false, error: 'too_long' };
  if (reason === 'other' && details.length < 3) return { ok: false, error: 'text_required' };
  return { ok: true, details: details || null };
}

/** The admin queue offers listing-only actions only for listing reports. */
export const actionsFor = (targetType: 'listing' | 'user') =>
  targetType === 'listing' ? (['dismiss', 'remove', 'flag', 'ban'] as const) : (['dismiss', 'ban'] as const);
