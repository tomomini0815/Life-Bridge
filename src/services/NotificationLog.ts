// In-page notification log.
//
// OS notifications are easy to miss (banner suppressed, permission
// blocked, notification center cleared), which left the user with
// "a sound played but I don't know what it was". Every notification
// attempt is therefore also recorded here and shown in the reminder
// page, so what was sent — and what failed, and why — stays visible
// inside the app.
//
// Storage:
// - Test / local reminders (app open): localStorage, written by
//   NotificationService.
// - Web Push received while the app is closed: the service worker
//   cannot use localStorage, so public/sw.js writes the same entry
//   shape into IndexedDB (db "lifebridge-notification-log", store
//   "entries"). Keep the names/shape in sync with sw.js.
// - Server-side push_send_log is intentionally NOT read: its RLS
//   has no client policies (service-role only, for dedupe), and it
//   has no title/body/user columns. The IndexedDB record covers
//   what actually arrived on this device, which is what matters
//   for "did I miss something".

export type NotificationLogKind = 'test' | 'reminder' | 'push' | 'procedure';
export type NotificationLogStatus = 'shown' | 'failed';

export interface NotificationLogEntry {
  id: string;
  /** ISO timestamp of the attempt */
  at: string;
  kind: NotificationLogKind;
  title: string;
  body: string;
  status: NotificationLogStatus;
  /** Why it failed, in user-facing Japanese. Only for status=failed. */
  reason?: string;
  /**
   * Same-delivery merge key (OS tag + local day). The local
   * reminder and the server push for one event both get logged
   * (localStorage vs service-worker IndexedDB); entries sharing
   * a mergeKey are one notification, shown once in the inbox.
   */
  mergeKey?: string;
  /** Procedure deep link: tapping the entry opens this task. */
  eventId?: string;
  taskId?: string;
}

const STORAGE_KEY = 'lifebridge_notification_log';
const READ_KEY = 'lifebridge_notification_log_read_at';
const MAX_ENTRIES = 100;
const IDB_NAME = 'lifebridge-notification-log';
const IDB_STORE = 'entries';
export const NOTIFICATION_LOG_EVENT = 'notification-log-changed';
const CHANNEL_NAME = 'lifebridge-notification-log';

function notifyChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_LOG_EVENT));
  }
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage('changed');
    channel.close();
  } catch {
    // BroadcastChannel unsupported — the window event still covers
    // the common same-tab case.
  }
}

export function getLocalNotificationLog(): NotificationLogEntry[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addNotificationLog(
  entry: Omit<NotificationLogEntry, 'id' | 'at'> & { at?: string }
): void {
  try {
    const full: NotificationLogEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: entry.at ?? new Date().toISOString(),
    };
    const entries = [full, ...getLocalNotificationLog()].slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (e) {
    console.warn('Failed to write notification log:', e);
  }
  notifyChanged();
}

function openLogDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(IDB_STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

/** Push notifications the service worker received on this device. */
export async function getPushNotificationLog(): Promise<NotificationLogEntry[]> {
  const db = await openLogDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const request = tx.objectStore(IDB_STORE).getAll();
      request.onsuccess = () =>
        resolve(Array.isArray(request.result) ? request.result : []);
      request.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/** Local + push entries merged, newest first. */
export async function getNotificationLog(): Promise<NotificationLogEntry[]> {
  const [pushEntries] = await Promise.all([getPushNotificationLog()]);
  const sorted = [...getLocalNotificationLog(), ...pushEntries].sort((a, b) =>
    b.at.localeCompare(a.at)
  );
  // One event, one inbox entry: drop later entries whose
  // mergeKey was already seen (local + push double-logging).
  const seen = new Set<string>();
  const merged: NotificationLogEntry[] = [];
  for (const entry of sorted) {
    if (entry.mergeKey) {
      if (seen.has(entry.mergeKey)) continue;
      seen.add(entry.mergeKey);
    }
    merged.push(entry);
  }
  return merged.slice(0, MAX_ENTRIES);
}

// --- In-app inbox read state ---
// The header bell works like a native app's notification inbox:
// entries newer than the last time the inbox was opened count as
// unread. This needs no OS permission at all, so notifications
// are never lost even when banners are blocked or missed.
export function getNotificationLogReadAt(): string | null {
  try {
    return localStorage.getItem(READ_KEY);
  } catch {
    return null;
  }
}

export function countUnreadNotifications(entries: NotificationLogEntry[]): number {
  const readAt = getNotificationLogReadAt();
  if (!readAt) return entries.length;
  return entries.filter((e) => e.at > readAt).length;
}

export function markNotificationLogRead(): void {
  try {
    localStorage.setItem(READ_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
  notifyChanged();
}

export async function clearNotificationLog(): Promise<void> {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  const db = await openLogDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  notifyChanged();
}

/**
 * Subscribe to log changes from this tab, other tabs, and the
 * service worker (which posts on the same BroadcastChannel after
 * recording a received push). Returns an unsubscribe function.
 */
export function subscribeNotificationLog(callback: () => void): () => void {
  const onEvent = () => callback();
  window.addEventListener(NOTIFICATION_LOG_EVENT, onEvent);
  let channel: BroadcastChannel | null = null;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => callback();
  } catch {
    channel = null;
  }
  return () => {
    window.removeEventListener(NOTIFICATION_LOG_EVENT, onEvent);
    channel?.close();
  };
}
