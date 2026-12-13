// Long-overdue procedure deadline policy (Era, 2026-12-13).
//
// Tiers for incomplete procedure tasks past their deadline:
//   recent (1-7 days past): prominent badge, ONE re-notification
//     at deadline+3 days, then silence.
//   mid (8-30 days past): no notifications, listed after
//     upcoming/near deadlines, badge stays.
//   long (>30 days past): grouped under a collapsed
//     「長期期限切れ（N件）」 in reminder settings, excluded from
//     the home 期限一覧.
// Plus per-item 「完了にする」 (marks the task completed, which
// stops its reminders) and スヌーズ (+7 days, one
// re-notification at the end), and a
// one-time cleanup prompt when long-overdue items pile up.
// Pure helpers live here so the policy is unit-testable without
// the notification/supabase stack.

export type OverdueTier = 'upcoming' | 'recent' | 'mid' | 'long';

export const RECENT_OVERDUE_MAX_DAYS = 7;
export const MID_OVERDUE_MAX_DAYS = 30;
export const OVERDUE_RENOTIFY_AFTER_DAYS = 3;
export const SNOOZE_DAYS = 7;
export const CLEANUP_PROMPT_THRESHOLD = 3;

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Whole days from today to the deadline (negative = past). */
export function daysUntil(deadline: Date, now: Date = new Date()): number {
  return Math.round(
    (startOfDay(deadline).getTime() - startOfDay(now).getTime()) / 86400000
  );
}

export function overdueTier(
  deadline: Date,
  now: Date = new Date()
): OverdueTier {
  const past = -daysUntil(deadline, now);
  if (past <= 0) return 'upcoming';
  if (past <= RECENT_OVERDUE_MAX_DAYS) return 'recent';
  if (past <= MID_OVERDUE_MAX_DAYS) return 'mid';
  return 'long';
}

/**
 * List priority: recent overdue first (most actionable), then
 * upcoming, then mid, then long — so a just-missed deadline is
 * never buried under far-future procedures.
 */
export function tierRank(tier: OverdueTier): number {
  switch (tier) {
    case 'recent':
      return 0;
    case 'upcoming':
      return 1;
    case 'mid':
      return 2;
    case 'long':
      return 3;
  }
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function toDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Snooze end date string: today + SNOOZE_DAYS. */
export function snoozeUntilStr(now: Date = new Date()): string {
  return toDateStr(addDays(startOfDay(now), SNOOZE_DAYS));
}

/** True while a snooze is still in effect (until date not reached). */
export function isSnoozed(
  snoozeUntil: string | undefined,
  now: Date = new Date()
): boolean {
  if (!snoozeUntil) return false;
  return daysUntil(new Date(`${snoozeUntil}T00:00:00`), now) > 0;
}

/**
 * Cleanup prompt: show once when long-overdue items reach the
 * threshold; after it is closed, only again if the pile grows
 * past the closed count (never nag on a schedule).
 */
export function shouldShowCleanupPrompt(
  longCount: number,
  closedForCount: number | undefined
): boolean {
  if (longCount < CLEANUP_PROMPT_THRESHOLD) return false;
  if (closedForCount === undefined) return true;
  return longCount > closedForCount;
}
