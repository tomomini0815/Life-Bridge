import { useEffect, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  procedureReminderService,
  ProcedureTarget,
  PROCEDURE_CHANGED_EVENT,
} from '@/services/ProcedureReminderService';
import { openProcedureTask } from '@/services/procedureDeepLink';

// Upcoming procedure deadlines, nearest first, with days left.
// Used in reminder settings (all) and on dashboard home
// （期限一覧 = overdue + next 7 days, only when any exist).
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

function DeadlineRow({ target }: { target: ProcedureTarget }) {
  const n = daysLeft(target.deadlineDate);
  const urgent = n <= 1;
  return (
    <button
      type="button"
      onClick={() => openProcedureTask(target.eventId, target.task.id)}
      className="w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl bg-[#fafcf7] dark:bg-slate-800/40 border border-[#d7e2c7] dark:border-slate-700 hover:border-[#08482d]/50 transition-colors min-w-0"
    >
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
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-bold text-[#101410] dark:text-slate-100 flex items-center gap-1.5 min-w-0">
          <HeadingBar />
          <CalendarClock className="w-4 h-4 text-[#08482d] dark:text-emerald-300 shrink-0" />
          <span className="whitespace-nowrap">期限が近い順</span>
          <span className="text-xs font-semibold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
            （未完了{targets.length}件）
          </span>
        </h3>
        {targets.length > 8 && (
          <ShowAllToggle
            showAll={showAll}
            total={targets.length}
            onToggle={() => setShowAll(!showAll)}
          />
        )}
      </div>
      <div className="space-y-2">
        {visible.map((t) => (
          <DeadlineRow key={`${t.eventId}-${t.task.id}`} target={t} />
        ))}
      </div>
    </div>
  );
}

/** Dashboard 期限一覧: overdue + next 7 days, hidden if none.
 *  Bare section (no card padding) so its left/right edges line up
 *  with the other home sections, like あなたへのおすすめ. */
export function WeeklyProcedureDeadlines() {
  const targets = useProcedureTargets();
  const [showAll, setShowAll] = useState(false);
  const week = targets.filter((t) => daysLeft(t.deadlineDate) <= 7);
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
          <DeadlineRow key={`${t.eventId}-${t.task.id}`} target={t} />
        ))}
      </div>
    </section>
  );
}
