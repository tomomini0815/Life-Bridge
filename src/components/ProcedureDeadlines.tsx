import { useEffect, useState } from 'react';
import { CalendarClock, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  procedureReminderService,
  ProcedureTarget,
  PROCEDURE_CHANGED_EVENT,
} from '@/services/ProcedureReminderService';
import { openProcedureTask } from '@/services/procedureDeepLink';

// Upcoming procedure deadlines, nearest first, with days left.
// Used in reminder settings (all) and on dashboard home
// （今週の期限 = overdue + next 7 days, only when any exist).
// Tapping an item deep-links to that task's checklist.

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

function useProcedureTargets(): ProcedureTarget[] {
  const [targets, setTargets] = useState<ProcedureTarget[]>(() =>
    procedureReminderService.getTargets()
  );
  useEffect(() => {
    const load = () => setTargets(procedureReminderService.getTargets());
    load();
    window.addEventListener(PROCEDURE_CHANGED_EVENT, load);
    window.addEventListener('focus', load);
    return () => {
      window.removeEventListener(PROCEDURE_CHANGED_EVENT, load);
      window.removeEventListener('focus', load);
    };
  }, []);
  return targets;
}

function DeadlineRow({ target }: { target: ProcedureTarget }) {
  const n = daysLeft(target.deadlineDate);
  const urgent = n <= 1;
  return (
    <button
      type="button"
      onClick={() => openProcedureTask(target.eventId, target.task.id)}
      className="w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl bg-[#fafcf7] dark:bg-slate-800/40 border border-[#d7e2c7] dark:border-slate-700 hover:border-[#08482d]/50 transition-colors min-w-0"
    >
      <span
        className={cn(
          'shrink-0 inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold whitespace-nowrap',
          urgent
            ? 'bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/50 dark:text-amber-300'
            : 'bg-[#dae7c7] text-[#08482d] dark:bg-emerald-950/50 dark:text-emerald-300'
        )}
      >
        {daysLeftLabel(target.deadlineDate)}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-[#101410] dark:text-slate-100 truncate">
          {target.task.title}
        </span>
        <span className="block text-xs text-[#5e5e61] dark:text-slate-400 truncate">
          <span className="whitespace-nowrap">
            {target.deadlineDate.getMonth() + 1}月{target.deadlineDate.getDate()}日まで
          </span>
          <span className="whitespace-nowrap">・{target.eventTitle}</span>
        </span>
      </span>
      <ChevronRight className="w-4 h-4 shrink-0 text-[#5e5e61] dark:text-slate-400" />
    </button>
  );
}

/** All deadlines nearest-first (reminder settings). */
export function ProcedureDeadlineList() {
  const targets = useProcedureTargets();
  const [showAll, setShowAll] = useState(false);
  if (targets.length === 0) return null;
  const visible = showAll ? targets : targets.slice(0, 8);
  return (
    <div className="mt-4">
      <h3 className="text-sm font-bold text-[#101410] dark:text-slate-100 flex items-center gap-1.5 mb-2">
        <CalendarClock className="w-4 h-4 text-[#08482d] dark:text-emerald-300 shrink-0" />
        <span className="whitespace-nowrap">期限が近い順</span>
        <span className="text-xs font-semibold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
          （未完了{targets.length}件）
        </span>
      </h3>
      <div className="space-y-2">
        {visible.map((t) => (
          <DeadlineRow key={`${t.eventId}-${t.task.id}`} target={t} />
        ))}
      </div>
      {targets.length > 8 && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="btn-sub w-full !h-10 text-sm mt-2"
        >
          {showAll ? '閉じる' : `すべて見る（あと${targets.length - 8}件）`}
        </button>
      )}
    </div>
  );
}

/** Compact dashboard card: overdue + next 7 days, hidden if none. */
export function WeeklyProcedureDeadlines() {
  const targets = useProcedureTargets();
  const [showAll, setShowAll] = useState(false);
  const week = targets.filter((t) => daysLeft(t.deadlineDate) <= 7);
  if (week.length === 0) return null;
  return (
    <section
      aria-label="今週の期限"
      className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 min-w-0"
    >
      <h2 className="text-[15px] font-bold text-[#101410] dark:text-slate-100 flex items-center gap-1.5 mb-2.5">
        <CalendarClock className="w-4 h-4 text-[#08482d] dark:text-emerald-300 shrink-0" />
        <span className="whitespace-nowrap">今週の期限</span>
        <span className="text-xs font-semibold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
          （{week.length}件）
        </span>
      </h2>
      <div className="space-y-2">
        {(showAll ? week : week.slice(0, 3)).map((t) => (
          <DeadlineRow key={`${t.eventId}-${t.task.id}`} target={t} />
        ))}
      </div>
      {week.length > 3 && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="btn-sub w-full !h-10 text-sm mt-2"
        >
          {showAll ? '閉じる' : `すべて見る（あと${week.length - 3}件）`}
        </button>
      )}
    </section>
  );
}
