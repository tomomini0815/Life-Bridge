import { useState, useMemo } from 'react';
import { LifeEvent } from '@/types/lifeEvent';
import { TaskItem } from './TaskItem';
import { ProgressRing } from './ProgressRing';
import { cn } from '@/lib/utils';
import { ListTodo, Clock, Star } from 'lucide-react';

interface EventDashboardProps {
  event: LifeEvent;
  completedTaskIds: string[];
  userUrgentTaskIds: string[];
  isPriorityEvent?: boolean;
  onToggleTask: (taskId: string) => void;
  onToggleUrgentTask: (taskId: string) => void;
  onTogglePriorityEvent?: () => void;
}

type FilterType = 'all' | 'government' | 'benefit' | 'private';
type ViewType = 'list' | 'timeline';

export function EventDashboard({
  event,
  completedTaskIds,
  userUrgentTaskIds,
  isPriorityEvent,
  onToggleTask,
  onToggleUrgentTask,
  onTogglePriorityEvent,
}: EventDashboardProps) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [view, setView] = useState<ViewType>('list');
  const [activeGroupId, setActiveGroupId] = useState<string | null>(
    event.taskGroups?.[0]?.id || null
  );

  const tasksWithStatus = useMemo(() => {
    return event.tasks.map((task) => ({
      ...task,
      completed: completedTaskIds.includes(task.id),
    }));
  }, [event.tasks, completedTaskIds]);

  const filteredTasksByGroup = useMemo(() => {
    if (!activeGroupId) return tasksWithStatus;
    return tasksWithStatus.filter((task) => task.groupId === activeGroupId);
  }, [tasksWithStatus, activeGroupId]);

  const filteredTasks = useMemo(() => {
    if (filter === 'all') return filteredTasksByGroup;
    return filteredTasksByGroup.filter((task) => task.category === filter);
  }, [filteredTasksByGroup, filter]);

  const completedCount = tasksWithStatus.filter((t) => t.completed).length;
  const progress =
    tasksWithStatus.length > 0 ? (completedCount / tasksWithStatus.length) * 100 : 0;

  const totalBenefits = tasksWithStatus
    .filter((t) => t.benefitAmount)
    .reduce((sum, t) => sum + (t.benefitAmount || 0), 0);

  const claimedBenefits = tasksWithStatus
    .filter((t) => t.completed && t.benefitAmount)
    .reduce((sum, t) => sum + (t.benefitAmount || 0), 0);

  const remainingBenefits = totalBenefits - claimedBenefits;
  const remainingBenefitCount = tasksWithStatus.filter(
    (t) => !t.completed && t.benefitAmount
  ).length;

  const categoryCounts = useMemo(
    () => ({
      government: filteredTasksByGroup.filter((t) => t.category === 'government').length,
      benefit: filteredTasksByGroup.filter((t) => t.category === 'benefit').length,
      private: filteredTasksByGroup.filter((t) => t.category === 'private').length,
    }),
    [filteredTasksByGroup]
  );

  const filters: { value: FilterType; label: string }[] = [
    { value: 'all', label: `すべて (${filteredTasksByGroup.length})` },
    { value: 'government', label: `行政 (${categoryCounts.government})` },
    { value: 'benefit', label: `給付金 (${categoryCounts.benefit})` },
    { value: 'private', label: `民間 (${categoryCounts.private})` },
  ];

  return (
    <div className="space-y-3.5 animate-fade-in max-w-none mx-auto pb-6">
      {/* Top Unified Event Header & KPI Summary Bar (Slim & High-Legibility) */}
      <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
                Life Event Roadmap
              </p>
              <h1 className="text-xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em] leading-tight">
                {event.title}
              </h1>
            </div>

            {onTogglePriorityEvent && (
              <button
                type="button"
                onClick={onTogglePriorityEvent}
                className={cn(
                  'h-8 sm:h-9 px-2.5 sm:px-4 rounded-full text-[11px] sm:text-[13px] font-semibold inline-flex items-center gap-1 sm:gap-1.5 transition-colors border shrink-0 whitespace-nowrap',
                  isPriorityEvent
                    ? 'bg-[#f6ecd8] border-[#e7d5b0] text-[#9a631d]'
                    : 'bg-[#f5f8ef] dark:bg-slate-800 border-[#d7e2c7] dark:border-slate-700 text-[#5e5e61] hover:text-[#101410]'
                )}
              >
                <Star className={cn('w-3 h-3 sm:w-3.5 sm:h-3.5', isPriorityEvent ? 'fill-current' : '')} />
                {isPriorityEvent ? '優先イベント: ON' : '優先イベントに設定'}
              </button>
            )}
          </div>
          <p className="text-[#5e5e61] dark:text-slate-400 text-xs sm:text-[15px] leading-relaxed mt-1.5 sm:mt-1 max-w-3xl">
            {event.description}
          </p>
        </div>

        {/* Tinted Soft-Mint & Warm-Ochre Stats Strip (Always 3 columns even on mobile) */}
        <div className="grid grid-cols-3 divide-x divide-[#c8d8b4] dark:divide-slate-800 border-t border-[#c8d8b4] dark:border-slate-800">
          <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex items-center gap-3 bg-[#dce9cc] dark:bg-emerald-950/35">
            <div className="hidden sm:block shrink-0">
              <ProgressRing progress={progress} size={52} strokeWidth={5} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-[#3f5236] dark:text-emerald-200/80 truncate">
                進捗
              </p>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg sm:text-xl font-bold text-[#08482d] dark:text-emerald-300 tracking-[-0.02em] sm:hidden">
                  {Math.round(progress)}%
                </span>
                <span className="hidden sm:inline text-xl font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em]">
                  {completedCount}
                </span>
                <span className="hidden sm:inline text-sm text-[#4a5744] dark:text-slate-400">/ {tasksWithStatus.length}件</span>
              </div>
              <p className="text-[11px] sm:hidden text-[#4a5744] dark:text-slate-400 mt-0.5">
                {completedCount}/{tasksWithStatus.length}完了
              </p>
            </div>
          </div>

          <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-center min-w-0 bg-[#e6efdb] dark:bg-slate-800/80">
            <p className="text-[11px] sm:text-xs font-semibold text-[#475343] dark:text-slate-300 truncate">
              獲得可能額
            </p>
            <p className="text-base sm:text-xl font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em] mt-0.5 tabular-nums truncate">
              ¥{totalBenefits.toLocaleString()}
            </p>
            <p className="text-[11px] sm:text-xs text-[#4a5744] dark:text-slate-400 mt-0.5 tabular-nums truncate">
              済 ¥{claimedBenefits.toLocaleString()}
            </p>
          </div>

          <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-center min-w-0 bg-[#f3e3c3] dark:bg-amber-950/35">
            <p className="text-[11px] sm:text-xs font-semibold text-[#6e5023] dark:text-amber-200/80 truncate">
              未申請見込み
            </p>
            <p className="text-base sm:text-xl font-bold text-[#8a5514] dark:text-amber-300 tracking-[-0.02em] mt-0.5 tabular-nums truncate">
              ¥{remainingBenefits.toLocaleString()}
            </p>
            <p className="text-[11px] sm:text-xs text-[#6e5023]/90 dark:text-amber-200/70 mt-0.5 truncate">
              {remainingBenefits === 0 ? '対象なし' : `あと${remainingBenefitCount}件`}
            </p>
          </div>
        </div>
      </div>

      {/* Group Tabs + Filter & View Switcher (Mobile-optimized) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {event.taskGroups && (
            <div className="grid grid-cols-2 sm:inline-flex p-1 bg-white dark:bg-slate-900 rounded-full border border-[#d7e2c7] dark:border-slate-800 w-full sm:w-auto">
              {event.taskGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setActiveGroupId(group.id)}
                  className={cn(
                    'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-colors',
                    activeGroupId === group.id
                      ? 'bg-[#08482d] text-[#f5f8ef]'
                      : 'text-[#5e5e61] hover:text-[#101410]'
                  )}
                >
                  {group.title}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-full border border-[#d7e2c7] dark:border-slate-800 w-full sm:w-auto">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={cn(
                  'px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap text-center truncate',
                  filter === f.value
                    ? 'bg-[#08482d] text-[#f5f8ef]'
                    : 'text-[#5e5e61] hover:bg-[#edf3e3] hover:text-[#101410]'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-white dark:bg-slate-900 rounded-full border border-[#d7e2c7] dark:border-slate-800 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setView('list')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors',
              view === 'list'
                ? 'bg-[#08482d] text-[#f5f8ef]'
                : 'text-[#5e5e61] hover:text-[#101410]'
            )}
            title="2カラム一覧表示"
          >
            <ListTodo className="w-3.5 h-3.5" />
            一覧
          </button>
          <button
            type="button"
            onClick={() => setView('timeline')}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors',
              view === 'timeline'
                ? 'bg-[#08482d] text-[#f5f8ef]'
                : 'text-[#5e5e61] hover:text-[#101410]'
            )}
            title="タイムライン表示"
          >
            <Clock className="w-3.5 h-3.5" />
            時系列
          </button>
        </div>
      </div>

      {/* Required Procedures: 2-Column Grid (List View) / Single-Column Timeline */}
      <div
        className={cn(
          'transition-all duration-300',
          view === 'list'
            ? 'grid grid-cols-1 md:grid-cols-2 gap-3 items-start'
            : 'space-y-3 pl-14 md:pl-20 ml-2 border-l border-dashed border-[#08482d]/30 pb-4'
        )}
      >
        {filteredTasks.map((task) => (
          <div
            key={task.id}
            className={cn(
              'relative',
              view === 'timeline' &&
                "after:absolute after:-left-[calc(3.5rem+5px)] md:after:-left-[calc(5rem+5px)] after:top-6 after:w-2.5 after:h-2.5 after:rounded-full after:bg-[#08482d] after:ring-4 after:ring-[#f5f8ef] after:content-['']"
            )}
          >
            {view === 'timeline' && task.deadline && (
              <div className="mb-1.5 text-[11px] font-semibold text-[#08482d] dark:text-emerald-300">
                {task.deadline}
              </div>
            )}
            <TaskItem
              task={task}
              onToggle={onToggleTask}
              onToggleUrgent={onToggleUrgentTask}
              isUserUrgent={userUrgentTaskIds.includes(task.id)}
              eventColor={event.color}
            />
          </div>
        ))}
      </div>

      {filteredTasks.length === 0 && (
        <div className="text-center py-14 bg-white dark:bg-slate-900 rounded-[22px] border border-dashed border-[#d7e2c7]">
          <p className="text-sm font-semibold text-[#101410] dark:text-slate-100 mb-1">
            該当する手続きがありません
          </p>
          <p className="text-xs text-[#5e5e61]">フィルター条件を変更してご確認ください</p>
        </div>
      )}
    </div>
  );
}
