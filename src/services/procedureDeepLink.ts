import { lifeEvents } from '@/data/lifeEvents';
import { LifeEventType } from '@/types/lifeEvent';

// Deep link from a procedure notification to the actual task:
// tapping the OS notification / bell inbox entry / log entry /
// deadline list item opens that event's checklist with the task
// scrolled into view and highlighted, instead of dumping the
// user on the reminder page to hunt for it.
//
// Two transports, same destination:
// - App open: OPEN_TASK_EVENT window event (no reload).
// - App closed (Web Push click): the service worker opens
//   /dashboard?event=<eventId>&task=<taskId>; DashboardLayout
//   reads the params on mount. Pushes sent before this change
//   only carry the tag (`<taskId>-<days>d`), so sw.js falls back
//   to /dashboard?task=<taskId> and the event is resolved from
//   the catalog here — no server redeploy needed for the link
//   to work, though the Edge Function now sends both params.

export const OPEN_TASK_EVENT = 'lifebridge-open-task';

export interface OpenTaskDetail {
  eventId: LifeEventType;
  taskId: string;
}

export function procedureTaskUrl(eventId: string, taskId: string): string {
  return `/dashboard?event=${encodeURIComponent(eventId)}&task=${encodeURIComponent(taskId)}`;
}

/** Which life event a catalog task belongs to (null if unknown). */
export function eventIdForTask(taskId: string): LifeEventType | null {
  const event = lifeEvents.find((e) => e.tasks.some((t) => t.id === taskId));
  return event ? event.id : null;
}

/**
 * Recover the task id from a procedure notification tag
 * (`<taskId>-<days>d` or `<taskId>-catchup`). Subscription tags
 * (`sub-…`) and generic tags return null.
 */
export function taskIdFromNotificationTag(tag: string | undefined): string | null {
  if (!tag || tag.startsWith('sub-') || tag.startsWith('lifebridge')) return null;
  const m = /^(.+?)(?:-\d+d|-catchup|-overdue3|-snooze)$/.exec(tag);
  return m ? m[1] : null;
}

/** In-app navigation to a task (bell inbox, log, deadline list). */
export function openProcedureTask(eventId: string, taskId: string): void {
  window.dispatchEvent(
    new CustomEvent<OpenTaskDetail>(OPEN_TASK_EVENT, {
      detail: { eventId: eventId as LifeEventType, taskId },
    })
  );
}
