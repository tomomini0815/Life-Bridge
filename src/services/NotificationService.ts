import { Task } from '@/types/lifeEvent';
import { supabase } from '@/lib/supabase';
import { addNotificationLog } from './NotificationLog';
import {
  claimNotificationKey,
  hasNotificationKey,
  logMergeKey,
  procedureDedupeKey,
  seedNotificationKeys,
  subscriptionDedupeKey,
} from './notificationDedupe';
import { toast } from 'sonner';
import { openProcedureTask, procedureTaskUrl } from './procedureDeepLink';
import { userStateService } from './UserStateService';

export interface ReminderSettings {
  enabled: boolean;
  daysBeforeDeadline: number[]; // e.g., [1, 3, 7] for 1 day, 3 days, 7 days before
  notificationTime: string; // e.g., "09:00" for 9 AM
  /** 手続き (procedure task) reminders; undefined = ON (default) */
  procedureEnabled?: boolean;
}

export interface ScheduledReminder {
  id: string;
  type: 'task' | 'subscription';
  targetId: string; // taskId or subscriptionId
  title: string; // taskTitle or subscriptionName
  deadline: string;
  reminderDate: Date;
  eventId?: string;
  /** Life-event title for procedure reminders, e.g. 子どもが生まれた */
  eventTitle?: string;
  /** Concrete deadline (ISO date) for procedure reminders */
  deadlineDate?: string;
  sent: boolean;
  /** Days before the deadline/payment date this reminder is for */
  daysBefore?: number;
  /** Once-only delivery key (see notificationDedupe.ts) */
  dedupeKey?: string;
  amount?: number;
  currency?: string;
}

const STORAGE_KEY = 'lifebridge_reminder_settings';
const REMINDERS_KEY = 'lifebridge_scheduled_reminders';
// When this device last changed the reminder settings, so the
// cross-device copy in user_state can resolve last-write-wins
// instead of a stale device overwriting newer settings at
// startup (syncSettingsToServer runs every session).
const SETTINGS_UPDATED_KEY = 'lifebridge_reminder_settings_updated_at';

export class NotificationService {
  private static instance: NotificationService;
  private settings: ReminderSettings;
  private scheduledReminders: ScheduledReminder[] = [];
  private checkInterval: number | null = null;
  private checking = false;
  private lastTestShownAt = 0;
  private testInFlight = false;
  /** Cached: this device has a Web Push subscription, so the
   *  server push will banner even while the app is open. */
  private pushSubscriptionActive = false;
  /** User whose server settings copy has been merged this session. */
  private settingsMergedFor: string | null = null;

  private constructor() {
    this.settings = this.loadSettings();
    this.scheduledReminders = this.loadReminders();
    this.seedSentKeysFromReminders();
    // Other tabs share localStorage: pick up their sent flags /
    // settings instead of firing from a stale in-memory copy.
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === REMINDERS_KEY) this.scheduledReminders = this.loadReminders();
        if (e.key === STORAGE_KEY) this.settings = this.loadSettings();
      });
    }
    void this.refreshPushSubscriptionState();
    this.startReminderCheck();
  }

  // Reminders delivered before the dedupe registry existed only
  // have sent=true in storage; seed their keys so the first
  // reschedule after this update cannot re-fire them.
  private seedSentKeysFromReminders(): void {
    const keys: string[] = [];
    for (const r of this.scheduledReminders) {
      if (!r.sent) continue;
      const key = r.dedupeKey ?? this.deriveDedupeKey(r);
      if (key) keys.push(key);
    }
    seedNotificationKeys(localStorage, keys);
  }

  private deriveDedupeKey(r: ScheduledReminder): string | null {
    if (r.dedupeKey) return r.dedupeKey;
    if (r.type === 'subscription') {
      const m = /-(\d+)d$/.exec(r.id);
      const daysBefore = r.daysBefore ?? (m ? parseInt(m[1]) : null);
      if (daysBefore === null || !r.deadline) return null;
      return subscriptionDedupeKey(r.targetId, r.deadline, daysBefore);
    }
    if (!r.deadlineDate) return null;
    if (r.id.endsWith('-catchup')) {
      return procedureDedupeKey(r.eventId, r.targetId, r.deadlineDate, 'catchup');
    }
    if (r.id.endsWith('-overdue3')) {
      return procedureDedupeKey(r.eventId, r.targetId, r.deadlineDate, 'overdue3');
    }
    const m = /-(\d+)d$/.exec(r.id);
    const daysBefore = r.daysBefore ?? (m ? parseInt(m[1]) : null);
    if (daysBefore === null) return null;
    return procedureDedupeKey(r.eventId, r.targetId, r.deadlineDate, daysBefore);
  }

  private async refreshPushSubscriptionState(): Promise<void> {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = await registration?.pushManager.getSubscription();
      this.pushSubscriptionActive = !!subscription;
    } catch {
      // Unknown: keep local OS notifications enabled.
    }
  }

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  // Request notification permission from browser
  async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.warn('This browser does not support notifications');
      return false;
    }

    if (Notification.permission === 'granted') {
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }

    return false;
  }

  // Check if notifications are supported and permitted
  isNotificationEnabled(): boolean {
    return (
      'Notification' in window &&
      Notification.permission === 'granted' &&
      this.settings.enabled
    );
  }

  // Get current settings
  getSettings(): ReminderSettings {
    return { ...this.settings };
  }

  // Update settings
  updateSettings(newSettings: Partial<ReminderSettings>): void {
    // The setup chain / guide set enabled=true even when it is
    // already on; a no-op change must not broadcast
    // 'reminder-settings-changed', which reschedules everything.
    const changed = Object.entries(newSettings).some(
      ([key, value]) =>
        JSON.stringify(this.settings[key as keyof ReminderSettings]) !==
        JSON.stringify(value)
    );
    this.settings = { ...this.settings, ...newSettings };
    if (!changed) {
      this.saveSettings();
      return;
    }
    this.saveSettings();
    try {
      localStorage.setItem(SETTINGS_UPDATED_KEY, new Date().toISOString());
    } catch {
      // Stamp is best-effort; the server patch below still runs.
    }
    void this.patchSettingsToUserState();
    // Let schedulers (e.g. SubscriptionService) re-schedule with
    // the new settings — otherwise a changed notification time
    // never reaches already-scheduled reminders.
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('reminder-settings-changed'));
    }
    this.syncSettingsToServer();
  }

  // The background push sender (Supabase Edge Function) cannot
  // read localStorage, so mirror the settings to the user's
  // server-side row. Called on every settings change AND on
  // dashboard startup: the sender only iterates users who have a
  // user_reminder_settings row, so a user who never touched the
  // settings screen (or switched devices) would silently never
  // receive background push.
  /** Mirror the full settings (incl. 通知タイミング, which the
   *  user_reminder_settings table does not hold) into user_state
   *  so another device adopts them instead of its stale copy. */
  private async patchSettingsToUserState(): Promise<void> {
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      userStateService.setUser(data.user.id);
      userStateService.patch({
        reminderSettings: {
          ...this.settings,
          updatedAt:
            localStorage.getItem(SETTINGS_UPDATED_KEY) ??
            new Date().toISOString(),
        },
      });
    } catch {
      // Offline / signed out — local settings still apply here.
    }
  }

  syncSettingsToServer(): void {
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (!data.user) return;
        // Once per user per session, merge the cross-device copy
        // before mirroring anything: a device with stale (or
        // default) local settings must adopt the newer server
        // copy, not overwrite it at startup.
        if (this.settingsMergedFor !== data.user.id) {
          this.settingsMergedFor = data.user.id;
          userStateService.setUser(data.user.id);
          const server = await userStateService.load();
          const remote = server?.reminderSettings as
            | (ReminderSettings & { updatedAt?: string })
            | undefined;
          const localUpdatedAt = localStorage.getItem(SETTINGS_UPDATED_KEY);
          const localHasSettings = localStorage.getItem(STORAGE_KEY) !== null;
          if (
            remote &&
            typeof remote === 'object' &&
            (!localHasSettings ||
              (remote.updatedAt ?? '') > (localUpdatedAt ?? ''))
          ) {
            const { updatedAt, ...remoteSettings } = remote;
            this.settings = { ...this.settings, ...remoteSettings };
            this.saveSettings();
            if (updatedAt) {
              try {
                localStorage.setItem(SETTINGS_UPDATED_KEY, updatedAt);
              } catch {
                // best-effort stamp
              }
            }
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('reminder-settings-changed')
              );
            }
          } else if (localHasSettings) {
            // This device holds the newer copy (or the server has
            // none yet): seed/refresh the server copy from here.
            void this.patchSettingsToUserState();
          }
        }
        const { error } = await supabase.from('user_reminder_settings').upsert({
          user_id: data.user.id,
          enabled: this.settings.enabled,
          notification_time: this.settings.notificationTime,
          updated_at: new Date().toISOString(),
        });
        if (error) {
          console.warn('Failed to sync reminder settings to server:', error);
        }
      } catch (e) {
        console.warn('Failed to sync reminder settings to server:', e);
      }
    })();
  }

  // Schedule reminders for a subscription
  scheduleSubscriptionReminder(
    subscription: { id: string; name: string; nextPaymentDate: string; amount: number; currency: string; reminderDays?: number[] }
  ): void {
    if (!subscription.nextPaymentDate) return;

    const deadlineDate = new Date(subscription.nextPaymentDate);
    // Validate date
    if (isNaN(deadlineDate.getTime())) return;

    // Remove existing reminders for this subscription
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => !(r.type === 'subscription' && r.targetId === subscription.id)
    );

    // Use custom reminder days or default (1 day before and On the day)
    // Default: Today(0), Yesterday(1), 3 Days before(3)
    // IMPORTANT: If reminderDays is [], it means NO reminders (OFF). Check for undefined/null to apply default.
    const reminderDays = (subscription.reminderDays !== undefined && subscription.reminderDays !== null)
      ? subscription.reminderDays
      : [0, 1, 3];

    reminderDays.forEach((daysBefore) => {
      const reminderDate = new Date(deadlineDate);
      reminderDate.setDate(reminderDate.getDate() - daysBefore);

      // Set notification time (default 09:00)
      if (this.settings.notificationTime && this.settings.notificationTime.includes(':')) {
        const [hours, minutes] = this.settings.notificationTime.split(':');
        reminderDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      } else {
        reminderDate.setHours(9, 0, 0, 0);
      }

      const now = new Date();
      let finalReminderTime = reminderDate.getTime();

      // If the calculated reminder time has passed
      if (finalReminderTime <= now.getTime()) {
        // If it's today but the scheduled time has passed, schedule it for immediate future (5 seconds later)
        // This ensures the user still receives the notification if they open the app late on the reminder day.
        if (reminderDate.toDateString() === now.toDateString()) {
          finalReminderTime = now.getTime() + 5000; // Schedule 5 seconds from now
        } else {
          // It's a past date (yesterday or before), so skip scheduling this reminder
          return;
        }
      }

      const dedupeKey = subscriptionDedupeKey(
        subscription.id,
        subscription.nextPaymentDate,
        daysBefore
      );
      const reminder: ScheduledReminder = {
        id: `sub-${subscription.id}-${daysBefore}d`,
        type: 'subscription',
        targetId: subscription.id,
        title: subscription.name,
        deadline: subscription.nextPaymentDate,
        reminderDate: new Date(finalReminderTime), // Use the potentially adjusted time
        // Rescheduling (every startup / settings change) must
        // never reset an already-delivered reminder to unsent —
        // that re-fired today's reminder on every app visit.
        sent: hasNotificationKey(localStorage, dedupeKey),
        daysBefore,
        dedupeKey,
        amount: subscription.amount,
        currency: subscription.currency
      };

      this.scheduledReminders.push(reminder);
    });

    this.saveReminders();
  }

  // Schedule reminders for a procedure task with a concrete
  // deadline date (computed from the event anchor date by
  // ProcedureReminderService). Uses the user's 通知タイミング
  // (daysBeforeDeadline) and 通知時刻 settings.
  scheduleRemindersForTask(
    task: Task,
    eventId: string,
    deadlineDate: Date,
    eventTitle?: string,
    meta: { snoozeUntil?: string } = {}
  ): void {
    if (!task.deadline || isNaN(deadlineDate.getTime())) return;

    // Preserve already-sent reminders: re-syncing (anchor edit,
    // settings change, another task toggled, complete →
    // un-complete) must never re-fire a reminder the user
    // already received. The persisted dedupe registry is the
    // source of truth, not the in-memory list (which sync
    // removes/recreates).
    const deadlineDateStr = deadlineDate.toISOString().slice(0, 10);
    const alreadySent = (
      daysBefore: number | 'catchup' | 'overdue3' | `snooze:${string}`
    ) =>
      hasNotificationKey(
        localStorage,
        procedureDedupeKey(eventId, task.id, deadlineDateStr, daysBefore)
      );
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => !(r.type === 'task' && r.targetId === task.id)
    );

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const atNotificationTime = (date: Date): Date => {
      const d = new Date(date);
      if (this.settings.notificationTime?.includes(':')) {
        const [hours, minutes] = this.settings.notificationTime.split(':');
        d.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      } else {
        d.setHours(9, 0, 0, 0);
      }
      return d;
    };
    const pushReminder = (
      id: string,
      fireTime: number,
      dedupeKind: 'overdue3' | `snooze:${string}`
    ) => {
      this.scheduledReminders.push({
        id,
        type: 'task',
        targetId: task.id,
        title: task.title,
        deadline: task.deadline!,
        deadlineDate: deadlineDateStr,
        reminderDate: new Date(fireTime),
        eventId,
        eventTitle,
        sent: alreadySent(dedupeKind),
        dedupeKey: procedureDedupeKey(
          eventId,
          task.id,
          deadlineDateStr,
          dedupeKind
        ),
      });
    };

    // Snoozed: silent until the snooze ends, then exactly one
    // re-notification (dedupe key carries the snooze end date,
    // so a later re-snooze can fire again, this one cannot).
    if (meta.snoozeUntil) {
      const until = new Date(`${meta.snoozeUntil}T00:00:00`);
      if (!isNaN(until.getTime())) {
        const fire = atNotificationTime(until).getTime();
        pushReminder(
          `${task.id}-snooze`,
          fire > now.getTime() ? fire : now.getTime() + 5000,
          `snooze:${meta.snoozeUntil}`
        );
        this.saveReminders();
        return;
      }
    }

    // Deadline already passed (long-overdue policy): one
    // re-notification 3 days after the deadline, catch-up while
    // still within a week, silence after that.
    if (deadlineDate < todayStart) {
      const daysPast = Math.round(
        (todayStart.getTime() -
          new Date(
            deadlineDate.getFullYear(),
            deadlineDate.getMonth(),
            deadlineDate.getDate()
          ).getTime()) /
          86400000
      );
      if (daysPast <= 7 && !alreadySent('overdue3')) {
        const renotify = new Date(deadlineDate);
        renotify.setDate(renotify.getDate() + 3);
        const fire = atNotificationTime(renotify).getTime();
        pushReminder(
          `${task.id}-overdue3`,
          fire > now.getTime() ? fire : now.getTime() + 5000,
          'overdue3'
        );
      }
      this.saveReminders();
      return;
    }

    let scheduledAny = false;
    this.settings.daysBeforeDeadline.forEach((daysBefore) => {
      const reminderDate = new Date(deadlineDate);
      reminderDate.setDate(reminderDate.getDate() - daysBefore);
      if (this.settings.notificationTime?.includes(':')) {
        const [hours, minutes] = this.settings.notificationTime.split(':');
        reminderDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      } else {
        reminderDate.setHours(9, 0, 0, 0);
      }

      let fireTime = reminderDate.getTime();
      if (fireTime <= now.getTime()) {
        // Reminder day is today but the time has passed: still
        // deliver shortly after opening the app (same as
        // subscriptions), instead of silently dropping it.
        if (reminderDate.toDateString() === now.toDateString()) {
          fireTime = now.getTime() + 5000;
        } else {
          return;
        }
      }

      const id = `${task.id}-${daysBefore}d`;
      this.scheduledReminders.push({
        id,
        type: 'task',
        targetId: task.id,
        title: task.title,
        deadline: task.deadline!,
        deadlineDate: deadlineDateStr,
        reminderDate: new Date(fireTime),
        eventId,
        eventTitle,
        sent: alreadySent(daysBefore),
        daysBefore,
        dedupeKey: procedureDedupeKey(eventId, task.id, deadlineDateStr, daysBefore),
      });
      scheduledAny = true;
    });

    // Anchor was set after every 通知タイミング point but before
    // the deadline (e.g. birth 10 days ago, deadline in 4 days):
    // deliver one catch-up reminder now rather than none at all.
    if (!scheduledAny && !alreadySent('catchup')) {
      const id = `${task.id}-catchup`;
      this.scheduledReminders.push({
        id,
        type: 'task',
        targetId: task.id,
        title: task.title,
        deadline: task.deadline,
        deadlineDate: deadlineDateStr,
        reminderDate: new Date(now.getTime() + 5000),
        eventId,
        eventTitle,
        sent: false,
        dedupeKey: procedureDedupeKey(eventId, task.id, deadlineDateStr, 'catchup'),
      });
    }

    this.saveReminders();
  }

  // Get all scheduled reminders
  getScheduledReminders(): ScheduledReminder[] {
    return [...this.scheduledReminders].sort(
      (a, b) => a.reminderDate.getTime() - b.reminderDate.getTime()
    );
  }

  // Get upcoming reminders (within next 7 days)
  getUpcomingReminders(): ScheduledReminder[] {
    const now = new Date();
    const weekFromNow = new Date();
    weekFromNow.setDate(weekFromNow.getDate() + 7);

    return this.scheduledReminders.filter(
      (r) =>
        !r.sent &&
        r.reminderDate >= now &&
        r.reminderDate <= weekFromNow
    );
  }

  // Show a notification while the app is open.
  //
  // Mobile browsers (iOS Safari / installed PWA, Android Chrome)
  // reject the `new Notification()` constructor — it throws after
  // any in-app sound has already played, so the user hears a ding
  // but never sees any text. The supported route there is
  // ServiceWorkerRegistration.showNotification(), using the same
  // /sw.js worker that receives Web Push. Fall back to the
  // constructor only where service workers are unavailable.
  private async showLocalNotification(
    title: string,
    options: NotificationOptions
  ): Promise<{ shown: boolean; reason?: string }> {
    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('/sw.js');
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(title, options);
        return { shown: true };
      } catch (e) {
        console.warn('Service worker notification failed:', e);
      }
    }

    try {
      new Notification(title, options);
      return { shown: true };
    } catch (e) {
      console.error('Failed to show notification:', e);
      return {
        shown: false,
        reason: 'このブラウザ・環境では通知を表示できませんでした（iPhoneはホーム画面に追加したアプリから開いてください）',
      };
    }
  }

  // Send a test notification with sound. Returns whether the
  // notification was actually shown, so the caller can report
  // honestly instead of always claiming success.
  async sendTestNotification(): Promise<boolean> {
    // The setup chain, dashboard prompt and guide button can all
    // trigger a test within seconds of each other (and double
    // taps happen); one visible test per 15s is enough.
    if (this.testInFlight) return true;
    if (Date.now() - this.lastTestShownAt < 15000) return true;
    this.testInFlight = true;
    try {
      return await this.sendTestNotificationOnce();
    } finally {
      this.testInFlight = false;
    }
  }

  private async sendTestNotificationOnce(): Promise<boolean> {
    const title = 'LifeBridge - 通知テスト';
    const body = 'これはサブスクリプションリマインダーのテスト通知です。';

    // Record every attempt in the in-page log, including the
    // failure paths — "sound only, no text anywhere" must be
    // explainable from the reminder page afterwards.
    if (!('Notification' in window)) {
      addNotificationLog({
        kind: 'test', title, body, status: 'failed',
        reason: 'このブラウザ・環境では通知が使えません（iPhoneはホーム画面に追加したアプリから開いてください）',
      });
      return false;
    }
    if (Notification.permission !== 'granted') {
      addNotificationLog({
        kind: 'test', title, body, status: 'failed',
        reason: Notification.permission === 'denied'
          ? 'ブラウザで通知がブロックされています'
          : '通知がまだ許可されていません',
      });
      return false;
    }
    if (!this.settings.enabled) {
      addNotificationLog({
        kind: 'test', title, body, status: 'failed',
        reason: 'リマインダーがOFFになっています',
      });
      return false;
    }

    const result = await this.showLocalNotification(title, {
      body,
      icon: '/lb-logo.png',
      badge: '/notification-badge.png',
      tag: 'lifebridge-test',
      data: { url: '/dashboard' },
    });
    // Sound only ever accompanies a visible notification —
    // never a ding with no text anywhere.
    if (result.shown) {
      this.lastTestShownAt = Date.now();
      this.playAlertSound();
    }
    addNotificationLog({
      kind: 'test', title, body,
      status: result.shown ? 'shown' : 'failed',
      reason: result.reason,
    });
    return result.shown;
  }

  // Play a pleasant notification sound using Web Audio API
  private playAlertSound() {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;

      const ctx = new AudioContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      // "Ding" sound (Sine wave, high pitch, quick decay)
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, ctx.currentTime); // A5
      oscillator.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.5); // Drop to A4

      gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.5);
    } catch (e) {
      console.error('Failed to play notification sound:', e);
    }
  }

  // Send a notification. Returns true if this call delivered it
  // (won the dedupe claim), false if it was already delivered
  // by another tab / reschedule / earlier session.
  private sendNotification(
    reminder: ScheduledReminder,
    options: { sound?: boolean } = {}
  ): boolean {
    if (!this.settings.enabled) return false;

    const dedupeKey = this.deriveDedupeKey(reminder);
    if (dedupeKey && !claimNotificationKey(localStorage, dedupeKey)) {
      reminder.sent = true;
      return false;
    }

    let title, body, tag;

    if (reminder.type === 'subscription') {
      title = `サブスクリプションの更新通知`;
      const amountStr = reminder.currency === 'JPY'
        ? `¥${reminder.amount?.toLocaleString()}`
        : `$${reminder.amount?.toLocaleString()}`;
      body = `「${reminder.title}」の支払日が近づいています\n金額: ${amountStr}\n更新日: ${reminder.deadline}`;
      tag = `sub-${reminder.targetId}`;
    } else {
      title = '手続きの期限リマインダー';
      const dateLabel = reminder.deadlineDate
        ? new Date(`${reminder.deadlineDate}T00:00:00`).toLocaleDateString('ja-JP', {
            month: 'long',
            day: 'numeric',
          })
        : reminder.deadline;
      const daysLeft = reminder.deadlineDate
        ? Math.round(
            (new Date(`${reminder.deadlineDate}T00:00:00`).getTime() -
              new Date(new Date().toDateString()).getTime()) /
              86400000
          )
        : null;
      const when =
        daysLeft === null
          ? ''
          : daysLeft < 0
            ? `（期限から${-daysLeft}日過ぎています。まだ手続きできる場合があります）`
            : daysLeft === 0
              ? '（本日が期限です）'
              : `（あと${daysLeft}日）`;
      body = `「${reminder.title}」の期限は${dateLabel}です${when}${
        reminder.eventTitle ? `\n${reminder.eventTitle}の手続き` : ''
      }`;
      tag = reminder.id;
    }

    // In-app delivery first: a visible toast + the bell inbox
    // entry work with zero OS permission, like a native app.
    // The sound only ever accompanies this visible toast, and
    // only once per batch (see checkReminders).
    const isProcedure = reminder.type === 'task' && !!reminder.eventId;
    toast(title, {
      description: body,
      ...(isProcedure
        ? {
            action: {
              label: '手続きを見る',
              onClick: () => openProcedureTask(reminder.eventId!, reminder.targetId),
            },
          }
        : {}),
    });
    if (options.sound !== false) this.playAlertSound();
    addNotificationLog({
      kind: reminder.type === 'task' ? 'procedure' : 'reminder',
      title, body, status: 'shown',
      mergeKey: logMergeKey(tag),
      ...(isProcedure
        ? { eventId: reminder.eventId, taskId: reminder.targetId }
        : {}),
    });

    // OS notification on top, when permitted — unless this
    // device has a Web Push subscription: the server push then
    // banners for the same event (same tag), and showing a
    // local banner too re-alerts (sound/vibration) for what is
    // one reminder. The toast + inbox above already cover the
    // app-open case; push covers closed/hidden. Clicks are
    // handled by the service worker's notificationclick
    // listener, which focuses/opens data.url.
    if (
      'Notification' in window &&
      Notification.permission === 'granted' &&
      !this.pushSubscriptionActive
    ) {
      void this.showLocalNotification(title, {
        body: body,
        icon: '/lb-logo.png',
        badge: '/notification-badge.png',
        tag: tag,
        data: {
          type: reminder.type,
          id: reminder.targetId,
          eventId: reminder.eventId,
          // Procedure taps land on the task itself, not the
          // dashboard top; subscriptions keep current behavior.
          url: isProcedure
            ? procedureTaskUrl(reminder.eventId!, reminder.targetId)
            : '/dashboard',
        },
      });
    }

    // Mark as sent even if showing failed: leaving it unsent
    // would re-play the alert sound on every minute's check.
    const index = this.scheduledReminders.findIndex((r) => r.id === reminder.id);
    if (index !== -1) {
      this.scheduledReminders[index].sent = true;
      this.saveReminders();
    }
    return true;
  }

  // Check for due reminders (called periodically). Serialized
  // across tabs with navigator.locks when available so two open
  // tabs cannot both pass the dedupe claim for the same reminder.
  private checkReminders(): void {
    if (this.checking) return;
    this.checking = true;
    // Know whether server push will banner before deciding on
    // a local OS banner (avoids local+push double-alert).
    void this.refreshPushSubscriptionState().then(() => this.checkRemindersLocked());
  }

  private checkRemindersLocked(): void {
    const run = () => {
      try {
        this.checkRemindersOnce();
      } finally {
        this.checking = false;
      }
    };
    const locks = (navigator as any).locks;
    if (locks?.request) {
      // ifAvailable: another tab is checking right now — it will
      // deliver; this tab's next minute check sees the claims.
      void locks
        .request('lifebridge-notification-check', { ifAvailable: true }, (lock: any) => {
          if (lock) run();
          else this.checking = false;
        })
        .catch(() => {
          if (this.checking) run();
        });
    } else {
      run();
    }
  }

  private checkRemindersOnce(): void {
    const now = new Date();

    // Reminders that came due more than a day ago while
    // notifications were off/blocked (or the app was closed)
    // must not suddenly fire whenever permission is granted
    // later — that reads as a random ding with stale text.
    // Mark them handled and leave a log entry explaining why
    // nothing was shown. Claiming the dedupe key first keeps
    // reschedules/other tabs from logging the same stale
    // reminder again on every startup.
    const stale = this.scheduledReminders.filter(
      (r) => !r.sent && now.getTime() - r.reminderDate.getTime() > 86400000
    );
    if (stale.length > 0) {
      stale.forEach((reminder) => {
        reminder.sent = true;
        const key = this.deriveDedupeKey(reminder);
        if (key && !claimNotificationKey(localStorage, key)) return;
        addNotificationLog({
          kind: reminder.type === 'task' ? 'procedure' : 'reminder',
          title: reminder.type === 'subscription'
            ? 'サブスクリプションの更新通知'
            : '手続きの期限リマインダー',
          body: `「${reminder.title}」の通知予定時刻を過ぎていました`,
          status: 'failed',
          reason: '通知時刻を過ぎたため表示しませんでした',
        });
      });
      this.saveReminders();
    }

    // Due reminders are delivered in-app (toast + bell inbox)
    // even without OS permission; only the reminders ON/OFF
    // setting gates them.
    if (!this.settings.enabled) return;

    const dueReminders = this.scheduledReminders.filter(
      (r) => !r.sent && r.reminderDate <= now
    );

    // One sound per batch: first-time setup (anchor date set,
    // several subscriptions due today) can make many reminders
    // due at once — that is one moment, not N dings.
    let sounded = false;
    dueReminders.forEach((reminder) => {
      const delivered = this.sendNotification(reminder, { sound: !sounded });
      if (delivered) sounded = true;
    });
  }

  // Start periodic reminder check
  private startReminderCheck(): void {
    if (this.checkInterval) return;

    // Check every minute
    this.checkInterval = window.setInterval(() => {
      this.checkReminders();
    }, 60000);

    // Also check immediately
    this.checkReminders();
  }

  // Stop periodic reminder check
  stopReminderCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  // Clear a specific reminder
  clearReminder(reminderId: string): void {
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => r.id !== reminderId
    );
    this.saveReminders();
  }

  // Clear all reminders for a task
  clearTaskReminders(taskId: string): void {
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => !(r.type === 'task' && r.targetId === taskId)
    );
    this.saveReminders();
  }

  // Clear all reminders for a subscription
  clearSubscriptionReminders(subscriptionId: string): void {
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => !(r.type === 'subscription' && r.targetId === subscriptionId)
    );
    this.saveReminders();
  }

  // Sync subscription reminders (remove orphans)
  syncSubscriptionReminders(activeSubscriptionIds: string[]): void {
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => r.type !== 'subscription' || activeSubscriptionIds.includes(r.targetId)
    );
    this.saveReminders();
  }

  // Sync procedure reminders (remove completed/unanchored tasks)
  syncTaskReminders(activeTaskIds: string[]): void {
    this.scheduledReminders = this.scheduledReminders.filter(
      (r) => r.type !== 'task' || activeTaskIds.includes(r.targetId)
    );
    this.saveReminders();
  }

  // Storage methods
  private loadSettings(): ReminderSettings {
    const defaultSettings: ReminderSettings = {
      enabled: true,
      daysBeforeDeadline: [1, 3, 7],
      notificationTime: '09:00',
    };

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return { ...defaultSettings, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.error('Failed to load reminder settings', e);
    }

    return defaultSettings;
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.error('Failed to save reminder settings', e);
    }
  }

  private loadReminders(): ScheduledReminder[] {
    try {
      const stored = localStorage.getItem(REMINDERS_KEY);
      if (stored) {
        const reminders = JSON.parse(stored);
        // Convert date strings back to Date objects
        return reminders.map((r: any) => ({
          ...r,
          reminderDate: new Date(r.reminderDate),
        }));
      }
    } catch (e) {
      console.error('Failed to load reminders', e);
    }
    return [];
  }

  private saveReminders(): void {
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(this.scheduledReminders));
    } catch (e) {
      console.error('Failed to save reminders', e);
    }
  }
}

// Export singleton instance
export const notificationService = NotificationService.getInstance();
