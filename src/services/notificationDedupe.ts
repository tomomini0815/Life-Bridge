// Per-event-per-timing dedupe registry for notifications.
//
// Why this exists (Era, 2026-12-11: 「なぜ何度も通知が来るのですか」):
// the `sent` flag on scheduled reminders was not a reliable
// once-only guard —
//   * scheduleSubscriptionReminder() rebuilt reminders with
//     sent=false on every reschedule (every app startup, every
//     settings change, every setup-chain tap), and a reminder
//     whose day is today is re-armed for "5 seconds from now",
//     so the same subscription reminder re-fired on every visit;
//   * completing then un-completing a procedure task removed and
//     recreated its reminders, losing sent state;
//   * each open tab kept its own in-memory copy, so two tabs
//     could both fire the same due reminder.
//
// This registry is the single source of truth for "already
// delivered": a persisted set of dedupe keys, one per
// event + timing + target date, e.g.
//   sub:<subscriptionId>:<paymentDate>:<daysBefore>
//   task:<eventId>:<taskId>:<deadlineDate>:<daysBefore|catchup>
// claimNotificationKey() re-reads storage on every call (so other
// tabs' claims are seen) and only the first caller wins. Distinct
// timings / tasks / payment cycles have distinct keys and still
// fire once each.

export const SENT_KEYS_STORAGE_KEY = 'lifebridge_notification_sent_keys';
const MAX_AGE_MS = 180 * 86400000; // keep ~6 months of keys

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

type SentKeyMap = Record<string, number>; // key -> claimed-at epoch ms

function readMap(storage: KeyValueStorage): SentKeyMap {
  try {
    const raw = storage.getItem(SENT_KEYS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMap(storage: KeyValueStorage, map: SentKeyMap, now: number): void {
  const pruned: SentKeyMap = {};
  for (const [key, at] of Object.entries(map)) {
    if (typeof at === 'number' && now - at < MAX_AGE_MS) pruned[key] = at;
  }
  try {
    storage.setItem(SENT_KEYS_STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // Storage full/blocked: dedupe degrades to in-memory sent
    // flags; never break notification delivery over bookkeeping.
  }
}

export function hasNotificationKey(
  storage: KeyValueStorage,
  key: string
): boolean {
  return key in readMap(storage);
}

/**
 * Atomically (within this tab; cross-tab via the caller's
 * navigator.locks wrapper when available) claim a dedupe key.
 * Returns true only for the first claim — that caller delivers,
 * everyone else stays silent.
 */
export function claimNotificationKey(
  storage: KeyValueStorage,
  key: string,
  now: number = Date.now()
): boolean {
  const map = readMap(storage);
  if (key in map) return false;
  map[key] = now;
  writeMap(storage, map, now);
  return true;
}

/** Seed keys for reminders delivered before this registry existed. */
export function seedNotificationKeys(
  storage: KeyValueStorage,
  keys: string[],
  now: number = Date.now()
): void {
  if (keys.length === 0) return;
  const map = readMap(storage);
  let changed = false;
  for (const key of keys) {
    if (!(key in map)) {
      map[key] = now;
      changed = true;
    }
  }
  if (changed) writeMap(storage, map, now);
}

export function subscriptionDedupeKey(
  subscriptionId: string,
  paymentDate: string,
  daysBefore: number
): string {
  return `sub:${subscriptionId}:${paymentDate}:${daysBefore}`;
}

export function procedureDedupeKey(
  eventId: string | undefined,
  taskId: string,
  deadlineDate: string,
  // 'overdue3' = the single re-notification 3 days past the
  // deadline; `snooze:<until>` = snooze-end re-notification
  // (distinct per snooze period, so re-snoozing can fire again).
  daysBefore: number | 'catchup' | 'overdue3' | `snooze:${string}`
): string {
  return `task:${eventId ?? ''}:${taskId}:${deadlineDate}:${daysBefore}`;
}

/**
 * Key used to merge the local log entry and the service-worker
 * push log entry for the same delivery: OS notification tag +
 * local calendar day. The server push tags already match the
 * local tags (sub-<id>, <taskId>-<daysBefore>d), so both sides
 * derive the same merge key without a server change.
 */
export function logMergeKey(tag: string, at: Date = new Date()): string {
  const y = at.getFullYear();
  const m = String(at.getMonth() + 1).padStart(2, '0');
  const d = String(at.getDate()).padStart(2, '0');
  return `${tag}:${y}-${m}-${d}`;
}
