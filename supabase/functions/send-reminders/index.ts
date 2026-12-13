// LifeBridge — scheduled Web Push sender for subscription and
// procedure （手続き） reminders.
//
// Runs every 15 minutes (pg_cron + pg_net, see
// supabase/migrations/create_push_notifications.sql). For each user
// with reminders enabled, when the current time in Asia/Tokyo has
// reached their notification time, it sends a push for every
// subscription whose payment date minus its reminder days is today,
// and for every mirrored procedure target (procedure_reminder_targets,
// computed client-side from anchor dates — see
// supabase/migrations/create_procedure_reminders.sql) whose deadline
// minus its reminder days is today. If that table does not exist yet,
// procedure push is skipped and subscription push is unaffected.
//
// Required secrets (supabase secrets set ...):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...),
//   CRON_SECRET (shared with the pg_cron job's x-cron-secret header)
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are provided automatically.

// @ts-ignore npm specifier, resolved by the Edge Functions runtime
import webpush from "npm:web-push@3.6.7";
// @ts-ignore npm specifier, resolved by the Edge Functions runtime
import { createClient } from "npm:@supabase/supabase-js@2";

const TIME_ZONE = "Asia/Tokyo";
const DEFAULT_REMINDER_DAYS = [0, 1, 3];

function jstNow(): { dateStr: string; minutes: number } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    dateStr: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: parseInt(get("hour")) * 60 + parseInt(get("minute")),
  };
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseTimeToMinutes(time: string | null | undefined): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  if (!m) return 9 * 60;
  return parseInt(m[1]) * 60 + parseInt(m[2]);
}

// @ts-ignore Deno global, provided by the Edge Functions runtime
Deno.serve(async (req: Request) => {
  // @ts-ignore Deno global
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (cronSecret && req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response("unauthorized", { status: 401 });
  }

  // @ts-ignore Deno global
  const supabase = createClient(
    // @ts-ignore Deno global
    Deno.env.get("SUPABASE_URL")!,
    // @ts-ignore Deno global
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  webpush.setVapidDetails(
    // @ts-ignore Deno global
    Deno.env.get("VAPID_SUBJECT") || "mailto:admin@lifebridgeapp.jp",
    // @ts-ignore Deno global
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    // @ts-ignore Deno global
    Deno.env.get("VAPID_PRIVATE_KEY")!
  );

  const { dateStr: today, minutes: nowMinutes } = jstNow();

  const { data: settingsRows, error: settingsError } = await supabase
    .from("user_reminder_settings")
    .select("user_id, enabled, notification_time")
    .eq("enabled", true);
  if (settingsError) {
    return Response.json({ error: settingsError.message }, { status: 500 });
  }

  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const settings of settingsRows ?? []) {
    // Not yet time for this user
    if (nowMinutes < parseTimeToMinutes(settings.notification_time)) {
      skipped++;
      continue;
    }

    const [{ data: subs }, { data: devices }, { data: targets }] =
      await Promise.all([
        supabase
          .from("subscriptions")
          .select("id, name, amount, currency, next_payment_date, reminder_days")
          .eq("user_id", settings.user_id),
        supabase
          .from("push_subscriptions")
          .select("id, endpoint, p256dh, auth")
          .eq("user_id", settings.user_id),
        // Error (e.g. table not migrated yet) => data is null =>
        // procedure push skipped, subscriptions unaffected.
        supabase
          .from("procedure_reminder_targets")
          .select("event_id, event_title, task_id, title, deadline_date, reminder_days")
          .eq("user_id", settings.user_id),
      ]);

    if (!devices || devices.length === 0) {
      skipped++;
      continue;
    }

    for (const sub of subs ?? []) {
      const daysList: number[] =
        sub.reminder_days === null || sub.reminder_days === undefined
          ? DEFAULT_REMINDER_DAYS
          : sub.reminder_days;

      for (const daysBefore of daysList) {
        // Reminder fires when paymentDate - daysBefore == today,
        // i.e. paymentDate == today + daysBefore.
        if (addDays(today, daysBefore) !== sub.next_payment_date) continue;

        // Dedupe via the send log (unique constraint).
        const { error: logError } = await supabase.from("push_send_log").insert({
          subscription_id: sub.id,
          payment_date: sub.next_payment_date,
          days_before: daysBefore,
        });
        if (logError) {
          skipped++; // already sent (or log conflict)
          continue;
        }

        const amountStr =
          sub.currency === "USD"
            ? `$${Number(sub.amount).toLocaleString()}`
            : `¥${Number(sub.amount).toLocaleString()}`;
        const when =
          daysBefore === 0 ? "本日" : daysBefore === 1 ? "明日" : `${daysBefore}日後`;
        const payload = JSON.stringify({
          title: "サブスクリプションの更新通知",
          body: `「${sub.name}」の支払日は${when}です\n金額: ${amountStr}\n更新日: ${sub.next_payment_date}`,
          tag: `sub-${sub.id}`,
          url: "/dashboard",
        });

        for (const device of devices) {
          try {
            await webpush.sendNotification(
              {
                endpoint: device.endpoint,
                keys: { p256dh: device.p256dh, auth: device.auth },
              },
              payload
            );
            sent++;
          } catch (e: any) {
            if (e?.statusCode === 404 || e?.statusCode === 410) {
              // Endpoint is gone — remove it so we stop trying.
              await supabase.from("push_subscriptions").delete().eq("id", device.id);
            } else {
              errors.push(`${sub.id}/${device.id}: ${e?.message ?? e}`);
            }
          }
        }
      }
    }

    for (const target of targets ?? []) {
      const daysList: number[] = target.reminder_days ?? [1, 3, 7];
      for (const daysBefore of daysList) {
        // Negative days_before = after-deadline re-notification
        // (long-overdue policy): -3 is the single reminder 3 days
        // past the deadline; other negatives encode a snooze end
        // (deadline - snoozeUntil). Fire on the day, with a
        // 4-day catch-up window if the app/server was away; the
        // send log dedupes so it still fires only once.
        const fireDate = addDays(target.deadline_date, -daysBefore);
        const due =
          daysBefore >= 0
            ? fireDate === today
            : today >= fireDate && today <= addDays(fireDate, 4);
        if (!due) continue;

        const { error: logError } = await supabase
          .from("procedure_push_send_log")
          .insert({
            user_id: settings.user_id,
            event_id: target.event_id,
            task_id: target.task_id,
            deadline_date: target.deadline_date,
            days_before: daysBefore,
          });
        if (logError) {
          skipped++; // already sent (or log conflict)
          continue;
        }

        const when =
          daysBefore === -3
            ? "期限から3日過ぎています。まだ手続きできる場合があります"
            : daysBefore < 0
              ? "期限を過ぎています。まだ手続きできる場合があります"
              : daysBefore === 0
                ? "本日が期限です"
                : `あと${daysBefore}日です`;
        const payload = JSON.stringify({
          title: "手続きの期限リマインダー",
          body: `「${target.title}」の期限は${target.deadline_date}です（${when}）${
            target.event_title ? `\n${target.event_title}の手続き` : ""
          }`,
          // Same tag as the in-app local notification, so the OS
          // replaces rather than duplicates while the app is open.
          tag:
            daysBefore === -3
              ? `${target.task_id}-overdue3`
              : daysBefore < 0
                ? `${target.task_id}-snooze`
                : `${target.task_id}-${daysBefore}d`,
          // Deep link: tapping opens this task's checklist.
          // (sw.js also derives it from the tag, so older
          // deployments of this function still deep-link.)
          url: `/dashboard?event=${encodeURIComponent(target.event_id)}&task=${encodeURIComponent(target.task_id)}`,
        });

        for (const device of devices) {
          try {
            await webpush.sendNotification(
              {
                endpoint: device.endpoint,
                keys: { p256dh: device.p256dh, auth: device.auth },
              },
              payload
            );
            sent++;
          } catch (e: any) {
            if (e?.statusCode === 404 || e?.statusCode === 410) {
              await supabase.from("push_subscriptions").delete().eq("id", device.id);
            } else {
              errors.push(`${target.task_id}/${device.id}: ${e?.message ?? e}`);
            }
          }
        }
      }
    }
  }

  return Response.json({ ok: true, date: today, sent, skipped, errors });
});
