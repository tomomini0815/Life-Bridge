import { useEffect, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  procedureReminderService,
  ProcedureTarget,
  PROCEDURE_CHANGED_EVENT,
} from '@/services/ProcedureReminderService';
import {
  isSnoozed,
  shouldShowCleanupPrompt,
} from '@/services/overduePolicy';
import { openProcedureTask } from '@/services/procedureDeepLink';

// Upcoming procedure deadlines, nearest first, with days left.
// Used in reminder settings (all) and on dashboard home
// （期限一覧 = overdue + next 7 days, only when any exist).
// Tapping an item deep-links to that task's checklist.
//
// Long-overdue policy (overduePolicy.ts): recent overdue
// (<=7 days) stays prominent with a red badge; mid (8-30 days)
// lists after upcoming/near deadlines; long (>30 days) is
// grouped collapsed in settings and excluded from home.
// Overdue rows offer スヌーズ （来週また知らせて) and 対応しない.

export function daysLeft(deadline: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(deadline);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

export function daysLeftLabel(deadline: Date): string {
  const n = daysLeft(deadline);
  if (n < 0) return `期限切れ（${-n}日過ぎ）`;
  if (n === 0) return '今日まで';
  if (n === 1) return '明日まで';
  return `あと${n}日`;
}

function useProcedureTargets(
  includeDismissed = false
): ProcedureTarget[] {
  const [targets, setTargets] = useState<ProcedureTarget[]>(() =>
    procedureReminderService.getTargets(includeDismissed)
  );
  useEffect(() => {
    const load = () =>
      setTargets(procedureReminderService.getTargets(includeDismissed));
    load();
    window.addEventListener(PROCEDURE_CHANGED_EVENT, load);
    window.addEventListener('focus', load);
    return () => {
      window.removeEventListener(PROCEDURE_CHANGED_EVENT, load);
      window.removeEventListener('focus', load);
    };
  }, [includeDismissed]);
  return targets;
}

/** Mobile-only vertical bar at the left edge of a section heading. */
export function HeadingBar() {
  return (
    <span
      aria-hidden="true"
      className="sm:hidden w-[3px] h-[1.05em] rounded-full bg-[#08482d] dark:bg-emerald-400 shrink-0"
    />
  );
}

/** すべて見る toggle: heading-row top-right only. */
function ShowAllToggle({
  showAll,
  total,
  onToggle,
}: {
  showAll: boolean;
  total: number;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex items-center gap-1 text-xs font-semibold text-[#08482d] dark:text-emerald-300 hover:underline shrink-0 whitespace-nowrap"
    >
      {showAll ? (
        <>
          折りたたむ
          <ChevronUp className="w-3.5 h-3.5" />
        </>
      ) : (
        <>
          すべて見る（全{total}件）
          <ChevronDown className="w-3.5 h-3.5" />
        </>
      )}
    </button>
  );
}

function badgeClass(target: ProcedureTarget): string {
  if (target.tier === 'recent')
    return 'bg-[#fde8e8] text-[#b42318] dark:bg-red-950/50 dark:text-red-300';
  if (target.tier === 'mid')
    return 'bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/50 dark:text-amber-300';
  if (target.tier === 'long')
    return 'bg-[#eceee8] text-[#5e5e61] dark:bg-slate-700/60 dark:text-slate-300';
  return daysLeft(target.deadlineDate) <= 1
    ? 'bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/50 dark:text-amber-300'
    : 'bg-[#dae7c7] text-[#08482d] dark:bg-emerald-950/50 dark:text-emerald-300';
}

function DeadlineRow({
  target,
  showActions = false,
}: {
  target: ProcedureTarget;
  showActions?: boolean;
}) {
  const snoozed = isSnoozed(target.snoozeUntil);
  const overdue = target.tier !== 'upcoming';
  const snoozeDate = target.snoozeUntil
    ? new Date(`${target.snoozeUntil}T00:00:00`)
    : null;

  const handleDismiss = () => {
    procedureReminderService.dismissTarget(target);
    toast('対応しないことにしました', {
      description: `「${target.task.title}」は一覧と通知から外れます`,
      action: {
        label: '元に戻す',
        onClick: () => procedureReminderService.restoreTarget(target),
      },
    });
  };
  const handleSnooze = () => {
    const until = procedureReminderService.snoozeTarget(target);
    const d = new Date(`${until}T00:00:00`);
    toast('来週またお知らせします', {
      description: `${d.getMonth() + 1}月${d.getDate()}日に1回だけ通知します`,
      action: {
        label: '元に戻す',
        onClick: () => procedureReminderService.clearSnooze(target),
      },
    });
  };

  return (
    <div className="rounded-xl bg-[#fafcf7] dark:bg-slate-800/40 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
      <button
        type="button"
        onClick={() => openProcedureTask(target.eventId, target.task.id)}
        className="w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl hover:border-[#08482d]/50 transition-colors min-w-0"
      >
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold text-[#101410] dark:text-slate-100 truncate">
            {target.task.title}
          </span>
          <span className="block text-xs text-[#5e5e61] dark:text-slate-400 truncate">
            <span className="whitespace-nowrap">
              {target.deadlineDate.getMonth() + 1}月
              {target.deadlineDate.getDate()}日まで
            </span>
            <span className="whitespace-nowrap">・{target.eventTitle}</span>
            {snoozed && snoozeDate && (
              <span className="whitespace-nowrap">
                ・{snoozeDate.getMonth() + 1}月{snoozeDate.getDate()}日に再通知
              </span>
            )}
          </span>
        </span>
        <span
          className={cn(
            'shrink-0 inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold whitespace-nowrap',
            badgeClass(target)
          )}
        >
          {snoozed ? 'スヌーズ中' : daysLeftLabel(target.deadlineDate)}
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 text-[#5e5e61] dark:text-slate-400" />
      </button>
      {showActions && overdue && (
        <div className="flex items-center justify-end gap-1 px-2 pb-2 -mt-1">
          {snoozed ? (
            <button
              type="button"
              onClick={() => procedureReminderService.clearSnooze(target)}
              className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 hover:underline px-2 py-1 whitespace-nowrap"
            >
              スヌーズ解除
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSnooze}
              className="text-[11px] font-semibold text-[#08482d] dark:text-emerald-300 hover:underline px-2 py-1 whitespace-nowrap"
            >
              来週また知らせて
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 hover:underline px-2 py-1 whitespace-nowrap"
          >
            対応しない
          </button>
        </div>
      )}
    </div>
  );
}

/** Collapsed group （長期期限切れ / 対応しないにした手続き）. */
function CollapsedGroup({
  label,
  targets,
  children,
  forceOpen = false,
}: {
  label: string;
  targets: ProcedureTarget[];
  children: React.ReactNode;
  forceOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const expanded = open || forceOpen;
  if (targets.length === 0) return null;
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen(!expanded)}
        className="w-full flex items-center justify-between gap-2 text-left py-1"
        aria-expanded={expanded}
      >
        <span className="text-xs font-bold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
          {label}（{targets.length}件）
        </span>
        {expanded ? (
          <ChevronUp className="w-4 h-4 shrink-0 text-[#5e5e61] dark:text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0 text-[#5e5e61] dark:text-slate-400" />
        )}
      </button>
      {expanded && <div className="space-y-2 mt-1">{children}</div>}
    </div>
  );
}

/** All deadlines nearest-first (reminder settings). */
export function ProcedureDeadlineList() {
  const all = useProcedureTargets(true);
  const [showAll, setShowAll] = useState(false);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [, setPromptTick] = useState(0);

  const active = all.filter((t) => !t.dismissed);
  const dismissed = all.filter((t) => t.dismissed);
  const main = active.filter((t) => t.tier !== 'long');
  const long = active.filter((t) => t.tier === 'long');
  if (active.length === 0 && dismissed.length === 0) return null;

  const visible = showAll ? main : main.slice(0, 8);
  const showCleanup = shouldShowCleanupPrompt(
    long.length,
    procedureReminderService.getOverdueState()
      .cleanupPromptDismissedForCount
  );

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-[#101410] dark:text-slate-100 flex items-center gap-1.5 min-w-0">
          <HeadingBar />
          <CalendarClock className="w-4 h-4 text-[#08482d] dark:text-emerald-300 shrink-0" />
          <span className="whitespace-nowrap">期限が近い順</span>
          <span className="text-xs font-semibold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
            （未完了{active.length}件）
          </span>
        </h3>
        {main.length > 8 && (
          <ShowAllToggle
            showAll={showAll}
            total={main.length}
            onToggle={() => setShowAll(!showAll)}
          />
        )}
      </div>

      {showCleanup && (
        <div className="mb-3 rounded-xl bg-[#f6ecd8] dark:bg-amber-950/40 border border-[#e7d5b0] dark:border-amber-900/50 px-3 py-2.5 flex items-start gap-2">
          <p className="flex-1 min-w-0 text-xs text-[#101410] dark:text-slate-100">
            <span className="whitespace-nowrap">期限を1か月以上</span>
            <span className="whitespace-nowrap">過ぎた手続きが{long.length}件</span>
            <span className="whitespace-nowrap">たまっています。</span>
            <span className="whitespace-nowrap">不要なものは</span>
            <span className="whitespace-nowrap">「対応しない」で</span>
            <span className="whitespace-nowrap">整理できます。</span>
          </p>
          <button
            type="button"
            onClick={() => setCleanupOpen(true)}
            className="shrink-0 text-xs font-bold text-[#08482d] dark:text-emerald-300 hover:underline whitespace-nowrap py-0.5"
          >
            整理する
          </button>
          <button
            type="button"
            aria-label="このお知らせを閉じる"
            onClick={() => {
              procedureReminderService.dismissCleanupPrompt(long.length);
              setPromptTick((n) => n + 1);
            }}
            className="shrink-0 w-6 h-6 -mr-1 -mt-0.5 rounded-full hover:bg-white/60 dark:hover:bg-slate-800 flex items-center justify-center text-[#5e5e61] dark:text-slate-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="space-y-2">
        {visible.map((t) => (
          <DeadlineRow
            key={`${t.eventId}-${t.task.id}`}
            target={t}
            showActions
          />
        ))}
      </div>

      <CollapsedGroup
        label="長期期限切れ"
        targets={long}
        forceOpen={cleanupOpen}
      >
        {long.map((t) => (
          <DeadlineRow
            key={`${t.eventId}-${t.task.id}`}
            target={t}
            showActions
          />
        ))}
      </CollapsedGroup>

      <CollapsedGroup label="対応しないにした手続き" targets={dismissed}>
        {dismissed.map((t) => (
          <div
            key={`${t.eventId}-${t.task.id}`}
            className="flex items-center gap-2 rounded-xl bg-[#fafcf7] dark:bg-slate-800/40 border border-[#d7e2c7] dark:border-slate-700 px-3 py-2.5 min-w-0"
          >
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold text-[#5e5e61] dark:text-slate-400 truncate line-through">
                {t.task.title}
              </span>
              <span className="block text-xs text-[#5e5e61] dark:text-slate-400 truncate">
                <span className="whitespace-nowrap">
                  {t.deadlineDate.getMonth() + 1}月{t.deadlineDate.getDate()}日まで
                </span>
                <span className="whitespace-nowrap">・{t.eventTitle}</span>
              </span>
            </span>
            <button
              type="button"
              onClick={() => procedureReminderService.restoreTarget(t)}
              className="shrink-0 text-xs font-bold text-[#08482d] dark:text-emerald-300 hover:underline whitespace-nowrap px-1 py-1"
            >
              戻す
            </button>
          </div>
        ))}
      </CollapsedGroup>
    </div>
  );
}

/** Dashboard 期限一覧: overdue (recent/mid) + next 7 days,
 *  hidden if none. Long-overdue and snoozed items are excluded
 *  so old items never occupy the home list. Bare section (no
 *  card padding) so its left/right edges line up with the
 *  other home sections, like あなたへのおすすめ. */
export function WeeklyProcedureDeadlines() {
  const targets = useProcedureTargets();
  const [showAll, setShowAll] = useState(false);
  const week = targets.filter(
    (t) =>
      t.tier !== 'long' &&
      !isSnoozed(t.snoozeUntil) &&
      daysLeft(t.deadlineDate) <= 7
  );
  if (week.length === 0) return null;
  return (
    <section aria-label="期限一覧" className="space-y-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <HeadingBar />
          <h2 className="text-base sm:text-lg font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em] truncate">
            期限一覧
          </h2>
          <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-[#dce9cc] text-[#08482d] dark:bg-emerald-950/50 dark:text-emerald-300 shrink-0">
            {week.length} 件
          </span>
        </div>
        {week.length > 3 && (
          <ShowAllToggle
            showAll={showAll}
            total={week.length}
            onToggle={() => setShowAll(!showAll)}
          />
        )}
      </div>
      <div className="space-y-2">
        {(showAll ? week : week.slice(0, 3)).map((t) => (
          <DeadlineRow
            key={`${t.eventId}-${t.task.id}`}
            target={t}
            showActions
          />
        ))}
      </div>
    </section>
  );
}
