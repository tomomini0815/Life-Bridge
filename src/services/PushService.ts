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

// Subscribe this device/browser and store the subscription in
// Supabase so the scheduled sender can reach it.
export async function subscribePush(): Promise<boolean> {
  if (!isPushSupported() || !isPushConfigured()) return false;
  if (Notification.permission !== 'granted') return false;

  const userId = await currentUserId();
  if (!userId) return false;

  const registration = await getRegistration();
  if (!registration) return false;

  try {
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY!) as BufferSource,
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
      return false;
    }
    return true;
  } catch (e) {
    console.error('Push subscription failed:', e);
    return false;
  }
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
  if (Notification.permission !== 'granted') return;
  if (remindersEnabled) {
    await subscribePush();
  }
}
