import { lifeEvents } from '@/data/lifeEvents';
import { LifeEventType, Task } from '@/types/lifeEvent';
import { supabase } from '@/lib/supabase';
import { notificationService } from './NotificationService';
import { profileService } from './ProfileService';
import { userStateService } from './UserStateService';
import {
  OverdueTier,
  overdueTier,
  tierRank,
  isSnoozed,
  snoozeUntilStr,
  toDateStr,
  daysUntil,
  OVERDUE_RENOTIFY_AFTER_DAYS,
} from './overduePolicy';

// Procedure （手続き） reminders.
//
// Data reality (investigated 2026-12-11): procedure tasks are a
// static catalog (src/data/lifeEvents.ts) whose deadlines are
// relative text like 「出生から14日以内」; completion state lives
// in localStorage only; no anchor date （入籍日・出生日…) is stored
// anywhere, and there is no Supabase task table. So a concrete
// deadline can only be computed once the user tells us the
// anchor date for an event. That is the one input this service
// asks for (in the reminder page); everything after is automatic:
// incomplete tasks of anchored events get reminders at the
// user's 通知タイミング before their computed deadline, delivered
// through the same stack as subscriptions (toast + bell inbox +
// log + OS notification while the app is open).
//
// Closed-app push additionally needs the computed targets on the
// server, because the Edge Function cannot read localStorage.
// syncTargetsToServer() mirrors them to procedure_reminder_targets
// (see supabase/migrations/create_procedure_reminders.sql). Until
// that migration + the updated Edge Function are deployed, the
// upsert simply fails and is ignored — client reminders keep
// working; nothing breaks.

export interface ProcedureEventConfig {
  eventId: LifeEventType;
  /** Label for the anchor date input, e.g. 入籍日 */
  anchorLabel: string;
}

/** Events that have at least one deadline computable from an anchor. */
export const PROCEDURE_EVENTS: ProcedureEventConfig[] = [
  { eventId: 'marriage', anchorLabel: '入籍日' },
  { eventId: 'birth', anchorLabel: '出生日' },
  { eventId: 'job', anchorLabel: '退職日' },
  { eventId: 'moving', anchorLabel: '引越し日' },
  { eventId: 'startup', anchorLabel: '開業日・設立日' },
  { eventId: 'divorce', anchorLabel: '離婚日' },
  { eventId: 'care', anchorLabel: '介護休業の開始日' },
  { eventId: 'inheritance', anchorLabel: '相続が発生した日' },
  { eventId: 'finance', anchorLabel: '収入があった年（その年の日付）' },
];

const ANCHOR_KEY_PREFIX = 'lifebridge_event_anchor_dates_';
const OVERDUE_KEY_PREFIX = 'lifebridge_procedure_overdue_state_';
export const PROCEDURE_CHANGED_EVENT = 'procedure-reminders-changed';
/** Fired when a deadline row's 「完了にする」 (or its undo) flips a
 *  task's completion outside the checklist, so DashboardLayout
 *  can update its completedTasks state (progress counts). */
export const TASK_COMPLETION_CHANGED_EVENT =
  'procedure-task-completion-changed';
export interface TaskCompletionDetail {
  eventId: LifeEventType;
  taskId: string;
  completed: boolean;
}

export interface ProcedureTarget {
  eventId: LifeEventType;
  eventTitle: string;
  task: Task;
  deadlineDate: Date;
  /** Long-overdue policy tier (see overduePolicy.ts) */
  tier: OverdueTier;
  /** Snooze end date (YYYY-MM-DD) while snoozed, else undefined */
  snoozeUntil?: string;
}

/** Persisted per-item overdue state, keyed event:task:deadline. */
interface OverdueState {
  snoozedUntil: Record<string, string>;
  cleanupPromptClosedForCount?: number;
}

export function overdueKey(
  eventId: string,
  taskId: string,
  deadlineDate: Date
): string {
  return `${eventId}:${taskId}:${toDateStr(deadlineDate)}`;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * Compute a concrete deadline from the catalog's relative text.
 * Returns null for text with no computable date （速やかに, 物件決定後,
 * 出願期間内…) — those tasks simply get no reminder.
 */
export function computeDeadline(deadlineText: string, anchor: Date): Date | null {
  const text = deadlineText.trim();

  // 確定申告: 翌年2月16日〜3月15日 → deadline is Mar 15 of the
  // year after the anchor (income) year.
  if (text.includes('翌年') && text.includes('3月15日')) {
    return new Date(anchor.getFullYear() + 1, 2, 15);
  }

  // Ranges ending at the anchor: 引越し14日前〜当日
  if (/日前〜当日/.test(text)) return new Date(anchor);

  // N〜M週間前 (e.g. 引越し2〜3週間前): deadline is the later end.
  const weeksRange = text.match(/(\d+)〜(\d+)週間前/);
  if (weeksRange) return addDays(anchor, -7 * parseInt(weeksRange[1]));

  // N週間前 / N日前 / Nヶ月前 (before the anchor)
  const weeksBefore = text.match(/(\d+)週間前/);
  if (weeksBefore) return addDays(anchor, -7 * parseInt(weeksBefore[1]));
  const monthsBefore = text.match(/(\d+)ヶ月前/);
  if (monthsBefore && !text.includes('数ヶ月')) {
    return addMonths(anchor, -parseInt(monthsBefore[1]));
  }
  const daysBefore = text.match(/(\d+)日前/);
  if (daysBefore) return addDays(anchor, -parseInt(daysBefore[1]));

  // Vague lead times are not computable.
  if (text.includes('数ヶ月前') || text.includes('半年前')) return null;

  // 引越し前 → by the moving day itself.
  if (text.endsWith('前')) return new Date(anchor);

  // After the anchor: N日以内 / Nヶ月以内 / N年以内. This also
  // covers 「死亡を知った日の翌日から10ヶ月以内」 (the 翌日 offset is
  // approximated by +1 day) and approximate anchors like
  // 育休開始から4ヶ月以内 anchored on the birth date.
  const base = text.includes('翌日から') ? addDays(anchor, 1) : anchor;
  const daysAfter = text.match(/(\d+)日以内/);
  if (daysAfter) return addDays(base, parseInt(daysAfter[1]));
  const monthsAfter = text.match(/(\d+)ヶ月以内/);
  if (monthsAfter) return addMonths(base, parseInt(monthsAfter[1]));
  const yearsAfter = text.match(/(\d+)年以内/);
  if (yearsAfter) return addMonths(base, 12 * parseInt(yearsAfter[1]));

  return null;
}

/** Tasks of an event whose deadline text is computable at all. */
export function computableTasks(eventId: LifeEventType): Task[] {
  const event = lifeEvents.find((e) => e.id === eventId);
  if (!event) return [];
  const probe = new Date(2026, 0, 15);
  return event.tasks.filter(
    (t) => t.deadline && computeDeadline(t.deadline, probe) !== null
  );
}

class ProcedureReminderService {
  private userId: string | null = null;
  private listening = false;
  // Cross-device sync (user_state): anchor dates and overdue
  // snooze state used to live only in this device's localStorage,
  // so another device showed every anchor as 未設定 — and its
  // startup syncTargetsToServer() replace-all then deleted the
  // server targets the first device had mirrored, silently
  // killing closed-app procedure push. Until the initial server
  // merge for this user finishes, syncTargetsToServer() is held
  // back so an empty local state can never wipe the server copy.
  private syncReadyFor: string | null = null;
  private mergeStartedFor: string | null = null;

  setUser(userId: string | null): void {
    const changed = this.userId !== userId;
    this.userId = userId;
    if (!this.listening && typeof window !== 'undefined') {
      this.listening = true;
      // 通知タイミング / 通知時刻 / ON-OFF changes re-schedule.
      window.addEventListener('reminder-settings-changed', () => this.sync());
    }
    if (userId && changed && this.mergeStartedFor !== userId) {
      this.mergeStartedFor = userId;
      this.syncReadyFor = null;
      const uid = userId;
      const localAnchorsAtStart = this.getAnchors();
      const localOverdueAtStart = this.getOverdueState();
      userStateService.setUser(uid);
      void userStateService.load().then((server) => {
        if (this.userId !== uid) return;
        const curAnchors = this.getAnchors();
        const curOverdue = this.getOverdueState();
        const serverAnchors =
          server?.procedureAnchors &&
          typeof server.procedureAnchors === 'object' &&
          !Array.isArray(server.procedureAnchors)
            ? (server.procedureAnchors as Record<string, string>)
            : null;
        const serverOverdue =
          server?.procedureOverdueState &&
          typeof server.procedureOverdueState === 'object' &&
          !Array.isArray(server.procedureOverdueState)
            ? (server.procedureOverdueState as OverdueState)
            : null;
        // Anchors: union, server wins a conflict — unless this
        // device changed anchors while the fetch was in flight.
        const anchorsChangedDuringLoad =
          JSON.stringify(curAnchors) !== JSON.stringify(localAnchorsAtStart);
        const mergedAnchors = anchorsChangedDuringLoad
          ? curAnchors
          : { ...curAnchors, ...(serverAnchors ?? {}) };
        // Overdue: union of snoozes (later date wins); the
        // cleanup-prompt count keeps the larger value. A change
        // made during the load wins outright, as with anchors.
        const overdueChangedDuringLoad =
          JSON.stringify(curOverdue) !== JSON.stringify(localOverdueAtStart);
        let mergedOverdue = curOverdue;
        if (!overdueChangedDuringLoad && serverOverdue) {
          const snoozedUntil: Record<string, string> = {
            ...(serverOverdue.snoozedUntil ?? {}),
          };
          for (const [key, until] of Object.entries(
            curOverdue.snoozedUntil ?? {}
          )) {
            if (!snoozedUntil[key] || until > snoozedUntil[key]) {
              snoozedUntil[key] = until;
            }
          }
          mergedOverdue = {
            snoozedUntil,
            cleanupPromptClosedForCount: Math.max(
              curOverdue.cleanupPromptClosedForCount ?? 0,
              serverOverdue.cleanupPromptClosedForCount ?? 0
            ) || undefined,
          };
        }
        try {
          localStorage.setItem(this.anchorKey(), JSON.stringify(mergedAnchors));
          localStorage.setItem(this.overdueKey(), JSON.stringify(mergedOverdue));
        } catch {
          // localStorage unavailable — server copy still patched below.
        }
        this.syncReadyFor = uid;
        // Upload the merged result (also seeds the server from
        // this device on first sync).
        userStateService.patch({
          procedureAnchors: mergedAnchors,
          procedureOverdueState: mergedOverdue,
        });
        this.sync();
      });
    }
    this.sync();
  }

  private anchorKey(): string {
    return `${ANCHOR_KEY_PREFIX}${this.userId ?? 'guest'}`;
  }

  getAnchors(): Partial<Record<LifeEventType, string>> {
    try {
      const stored = localStorage.getItem(this.anchorKey());
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  /**
   * Anchor dates we can propose from data the user already
   * entered elsewhere, for one-tap apply (never set silently).
   * Reality check (2026-12-11): the only precise date stored
   * anywhere is profile.businessStartDate （開業日・設立日 in
   * Settings). Timeline events store a year string only and
   * childrenAges are ages, not dates — too imprecise to compute
   * deadlines from, so they are not proposed.
   */
  getAnchorSuggestions(): { eventId: LifeEventType; dateStr: string; sourceLabel: string }[] {
    const anchors = this.getAnchors();
    const suggestions: { eventId: LifeEventType; dateStr: string; sourceLabel: string }[] = [];
    try {
      const businessStartDate = profileService.getProfile().businessStartDate;
      if (
        businessStartDate &&
        /^\d{4}-\d{2}-\d{2}$/.test(businessStartDate) &&
        anchors.startup !== businessStartDate
      ) {
        suggestions.push({
          eventId: 'startup',
          dateStr: businessStartDate,
          sourceLabel: 'プロフィールの開業日・設立日',
        });
      }
    } catch {
      // Profile unavailable — no suggestions, manual entry still works.
    }
    return suggestions;
  }

  setAnchor(eventId: LifeEventType, dateStr: string): void {
    const anchors = this.getAnchors();
    if (dateStr) anchors[eventId] = dateStr;
    else delete anchors[eventId];
    try {
      localStorage.setItem(this.anchorKey(), JSON.stringify(anchors));
    } catch (e) {
      console.warn('Failed to save anchor dates:', e);
    }
    if (this.userId && this.syncReadyFor === this.userId) {
      userStateService.patch({ procedureAnchors: anchors });
    }
    this.sync();
  }

  private overdueKey(): string {
    return `${OVERDUE_KEY_PREFIX}${this.userId ?? 'guest'}`;
  }

  getOverdueState(): OverdueState {
    try {
      const stored = localStorage.getItem(this.overdueKey());
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          snoozedUntil: parsed.snoozedUntil ?? {},
          cleanupPromptClosedForCount:
            parsed.cleanupPromptClosedForCount,
        };
      }
    } catch {
      // fall through to empty state
    }
    return { snoozedUntil: {} };
  }

  private saveOverdueState(state: OverdueState): void {
    try {
      localStorage.setItem(this.overdueKey(), JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save overdue state:', e);
    }
    if (this.userId && this.syncReadyFor === this.userId) {
      userStateService.patch({ procedureOverdueState: state });
    }
    this.sync();
  }

  /**
   * 「完了にする」 on an overdue row: mark the procedure task
   * completed in the same storage the checklist uses, so
   * progress counts it and reminders stop (sync excludes
   * completed tasks locally and on the server). Undo passes
   * completed=false, which revives the reminder.
   */
  setTaskCompleted(target: ProcedureTarget, completed: boolean): void {
    const all = this.getCompletedTaskIds();
    const ids = new Set(all[target.eventId] ?? []);
    if (completed) ids.add(target.task.id);
    else ids.delete(target.task.id);
    all[target.eventId] = Array.from(ids);
    try {
      localStorage.setItem(this.completedKey(), JSON.stringify(all));
    } catch (e) {
      console.warn('Failed to save completed tasks:', e);
    }
    if (typeof window !== 'undefined') {
      const detail: TaskCompletionDetail = {
        eventId: target.eventId,
        taskId: target.task.id,
        completed,
      };
      window.dispatchEvent(
        new CustomEvent(TASK_COMPLETION_CHANGED_EVENT, { detail })
      );
    }
    this.sync();
  }

  /** スヌーズ: hide from home, re-notify once in 7 days. */
  snoozeTarget(target: ProcedureTarget): string {
    const state = this.getOverdueState();
    const until = snoozeUntilStr();
    state.snoozedUntil[
      overdueKey(target.eventId, target.task.id, target.deadlineDate)
    ] = until;
    this.saveOverdueState(state);
    return until;
  }

  clearSnooze(target: ProcedureTarget): void {
    const state = this.getOverdueState();
    delete state.snoozedUntil[
      overdueKey(target.eventId, target.task.id, target.deadlineDate)
    ];
    this.saveOverdueState(state);
  }

  closeCleanupPrompt(longCount: number): void {
    const state = this.getOverdueState();
    state.cleanupPromptClosedForCount = longCount;
    this.saveOverdueState(state);
  }

  private completedKey(): string {
    return `lifebridge_completed_tasks_${this.userId ?? 'guest'}`;
  }

  private getCompletedTaskIds(): Record<string, string[]> {
    try {
      const stored = localStorage.getItem(this.completedKey());
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  /**
   * Incomplete, anchored, computable procedure tasks with
   * deadlines, ordered by overdue-policy priority (upcoming,
   * recent overdue, mid, long; snoozed after non-snoozed within
   * a tier). Completed tasks never appear.
   */
  getTargets(): ProcedureTarget[] {
    const anchors = this.getAnchors();
    const completed = this.getCompletedTaskIds();
    const overdue = this.getOverdueState();
    const targets: ProcedureTarget[] = [];
    for (const { eventId } of PROCEDURE_EVENTS) {
      const anchorStr = anchors[eventId];
      if (!anchorStr) continue;
      const anchor = new Date(`${anchorStr}T00:00:00`);
      if (isNaN(anchor.getTime())) continue;
      const event = lifeEvents.find((e) => e.id === eventId);
      if (!event) continue;
      const done = new Set(completed[eventId] ?? []);
      for (const task of event.tasks) {
        if (!task.deadline || done.has(task.id)) continue;
        const deadlineDate = computeDeadline(task.deadline, anchor);
        if (!deadlineDate) continue;
        const key = overdueKey(eventId, task.id, deadlineDate);
        const snoozeUntil = overdue.snoozedUntil[key];
        targets.push({
          eventId,
          eventTitle: event.title,
          task,
          deadlineDate,
          tier: overdueTier(deadlineDate),
          // Raw value: an expired snooze still owes one
          // re-notification; UI checks isSnoozed() for display.
          snoozeUntil,
        });
      }
    }
    return targets.sort((a, b) => {
      const rank = tierRank(a.tier) - tierRank(b.tier);
      if (rank !== 0) return rank;
      const snooze =
        Number(isSnoozed(a.snoozeUntil)) - Number(isSnoozed(b.snoozeUntil));
      if (snooze !== 0) return snooze;
      return a.deadlineDate.getTime() - b.deadlineDate.getTime();
    });
  }

  /**
   * Recompute all procedure reminders from anchors + completion +
   * settings. Called on startup, anchor change, task toggle, and
   * reminder-settings change. Sent reminders are preserved inside
   * NotificationService so re-syncing never re-fires them.
   */
  sync(): void {
    const settings = notificationService.getSettings();
    const targets =
      settings.enabled && settings.procedureEnabled !== false
        ? this.getTargets()
        : [];

    notificationService.syncTaskReminders(
      targets.map((t) => t.task.id)
    );
    for (const target of targets) {
      notificationService.scheduleRemindersForTask(
        target.task,
        target.eventId,
        target.deadlineDate,
        target.eventTitle,
        { snoozeUntil: target.snoozeUntil }
      );
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PROCEDURE_CHANGED_EVENT));
    }
    void this.syncTargetsToServer(targets);
  }

  // Mirror computed targets for the background push sender.
  // Replace-all per user (the set is tiny). Silently no-ops until
  // the procedure_reminder_targets migration is deployed.
  private async syncTargetsToServer(targets: ProcedureTarget[]): Promise<void> {
    if (!this.userId) return;
    // Never replace-all from a device whose anchor dates have
    // not merged with the server copy yet: its empty target set
    // would delete the targets another device mirrored.
    if (this.syncReadyFor !== this.userId) return;
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user || data.user.id !== this.userId) return;
      const settings = notificationService.getSettings();
      const { error: deleteError } = await supabase
        .from('procedure_reminder_targets')
        .delete()
        .eq('user_id', this.userId);
      if (deleteError) return; // table not deployed yet
      // Only targets that can still notify go to the server:
      // upcoming (normal timings), recent overdue (one
      // re-notification at deadline+3, encoded as days_before
      // -3), and snoozed items (encoded as the negative offset
      // deadline - snoozeUntil). Mid/long overdue items stay
      // silent, so they are not mirrored.
      const pushTargets = targets
        .map((t) => {
          let reminderDays: number[] | null = null;
          if (t.snoozeUntil) {
            reminderDays = [
              daysUntil(
                t.deadlineDate,
                new Date(`${t.snoozeUntil}T00:00:00`)
              ),
            ];
          } else if (t.tier === 'upcoming') {
            reminderDays = settings.daysBeforeDeadline;
          } else if (t.tier === 'recent') {
            reminderDays = [-OVERDUE_RENOTIFY_AFTER_DAYS];
          }
          return reminderDays ? { t, reminderDays } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      if (pushTargets.length === 0) return;
      await supabase.from('procedure_reminder_targets').insert(
        pushTargets.map(({ t, reminderDays }) => ({
          user_id: this.userId,
          event_id: t.eventId,
          event_title: t.eventTitle,
          task_id: t.task.id,
          title: t.task.title,
          deadline_date: toDateStr(t.deadlineDate),
          reminder_days: reminderDays,
          updated_at: new Date().toISOString(),
        }))
      );
    } catch {
      // Offline / table missing — client reminders are unaffected.
    }
  }
}

export const procedureReminderService = new ProcedureReminderService();
