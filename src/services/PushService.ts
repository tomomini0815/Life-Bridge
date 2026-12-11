import { supabase } from '@/lib/supabase';

// Web Push (background notifications, delivered even when the
// app/browser is closed). The client only handles registration
// and subscription storage; the actual sending is done by the
// Supabase Edge Function `send-reminders` on a schedule.
//
// The feature stays disabled until VITE_VAPID_PUBLIC_KEY is set.
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isPushConfigured(): boolean {
  return !!VAPID_PUBLIC_KEY;
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (e) {
    console.error('Service worker registration failed:', e);
    return null;
  }
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export interface PushSubscribeResult {
  ok: boolean;
  /** User-facing reason when ok is false (for the notification log). */
  reason?: string;
}

// Subscribe this device/browser and store the subscription in
// Supabase so the scheduled sender can reach it. Failures used to
// be silent booleans, so the UI claimed reminders were on while
// background delivery was never registered — always report why.
export async function subscribePush(): Promise<PushSubscribeResult> {
  if (!isPushSupported()) {
    return { ok: false, reason: 'このブラウザ・環境ではプッシュ通知が使えません（iPhoneはホーム画面に追加したアプリから開いてください）' };
  }
  if (!isPushConfigured()) {
    return { ok: false, reason: 'プッシュ通知の鍵が設定されていません' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, reason: '通知が許可されていないため、プッシュ通知を登録できませんでした' };
  }

  const userId = await currentUserId();
  if (!userId) {
    return { ok: false, reason: 'ログインしていないため、プッシュ通知を登録できませんでした' };
  }

  const registration = await getRegistration();
  if (!registration) {
    return { ok: false, reason: '通知の受け取り準備（Service Worker登録）に失敗しました' };
  }

  try {
    const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY!);
    let subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      // A subscription created under a previous VAPID key can
      // never receive pushes signed with the current key, and
      // re-subscribing with a different key throws. Detect the
      // mismatch and start over instead of failing silently.
      const existingKey = subscription.options?.applicationServerKey;
      const existing = existingKey ? new Uint8Array(existingKey as ArrayBuffer) : null;
      const sameKey =
        existing !== null &&
        existing.length === applicationServerKey.length &&
        existing.every((byte, i) => byte === applicationServerKey[i]);
      if (!sameKey) {
        await subscription.unsubscribe();
        subscription = null;
      }
    }
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as BufferSource,
      });
    }

    const json = subscription.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: json.keys?.p256dh ?? '',
        auth: json.keys?.auth ?? '',
      },
      { onConflict: 'endpoint' }
    );
    if (error) {
      console.error('Failed to save push subscription:', error);
      return { ok: false, reason: 'プッシュ通知の登録先への保存に失敗しました' };
    }
    return { ok: true };
  } catch (e) {
    console.error('Push subscription failed:', e);
    return { ok: false, reason: 'プッシュ通知の登録に失敗しました。端末の通知設定を確認してください' };
  }
}

export interface PushStatus {
  supported: boolean;
  configured: boolean;
  permission: NotificationPermission | 'unsupported';
  /** This device/browser currently has a push subscription. */
  subscribed: boolean;
}

// Read-only status for the reminder page, so the user can see
// whether background delivery is actually connected on this
// device. Does not register the service worker as a side effect.
export async function getPushStatus(): Promise<PushStatus> {
  const supported = isPushSupported();
  const status: PushStatus = {
    supported,
    configured: isPushConfigured(),
    permission: 'Notification' in window ? Notification.permission : 'unsupported',
    subscribed: false,
  };
  if (!supported) return status;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    if (registration) {
      status.subscribed = !!(await registration.pushManager.getSubscription());
    }
  } catch (e) {
    console.warn('Failed to read push status:', e);
  }
  return status;
}

// Unsubscribe this device and remove its stored subscription.
export async function unsubscribePush(): Promise<void> {
  if (!isPushSupported()) return;
  const registration = await getRegistration();
  if (!registration) return;

  try {
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint);
      await subscription.unsubscribe();
    }
  } catch (e) {
    console.error('Push unsubscribe failed:', e);
  }
}

// Called on dashboard start: if the user already granted
// permission and reminders are enabled, make sure this device
// is subscribed (covers new devices and rotated endpoints).
export async function syncPushSubscription(remindersEnabled: boolean): Promise<void> {
  if (!isPushSupported() || !isPushConfigured()) return;
  if (remindersEnabled) {
    if (Notification.permission !== 'granted') return;
    await subscribePush();
  } else {
    // Reminders are off on this device: drop this device's
    // subscription too, instead of leaving a stale registration
    // the sender keeps trying to reach.
    await unsubscribePush();
  }
}
