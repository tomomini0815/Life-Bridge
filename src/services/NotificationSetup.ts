import { notificationService } from './NotificationService';
import { subscribePush } from './PushService';
import { addNotificationLog } from './NotificationLog';

// The one-tap notification setup chain, shared by the dashboard
// prompt card and the reminder-page guide so both behave
// identically: permission → reminders ON → device registration
// for background push → settings sync → test notification.
//
// Web apps cannot skip the OS permission dialog the way native
// apps bundle it into install/first launch, so the goal is that
// this single tap is the ONLY thing the user ever has to do —
// everything after the dialog is automated, and every outcome
// lands in the in-app notification log/inbox.

export interface NotificationSetupResult {
  /** 'unsupported' = no Notification API (e.g. iOS Safari tab). */
  permission: 'granted' | 'denied' | 'default' | 'unsupported';
  /** Background-push registration for this device succeeded. */
  registered: boolean;
  /** Test notification was actually shown. */
  testShown: boolean;
}

export async function enableNotificationsOneTap(): Promise<NotificationSetupResult> {
  if (!('Notification' in window)) {
    return { permission: 'unsupported', registered: false, testShown: false };
  }

  if (Notification.permission === 'default') {
    await notificationService.requestPermission();
  }
  if (Notification.permission !== 'granted') {
    return {
      permission: Notification.permission === 'denied' ? 'denied' : 'default',
      registered: false,
      testShown: false,
    };
  }

  notificationService.updateSettings({ enabled: true });
  notificationService.syncSettingsToServer();

  const registration = await subscribePush();
  if (!registration.ok) {
    addNotificationLog({
      kind: 'push',
      title: 'プッシュ通知の登録',
      body: 'アプリを閉じている間の通知を受け取るための登録です',
      status: 'failed',
      reason: registration.reason,
    });
  }

  const testShown = await notificationService.sendTestNotification();
  return { permission: 'granted', registered: registration.ok, testShown };
}
