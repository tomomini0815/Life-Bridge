import { useState, useMemo, useEffect } from 'react';
import { LifeEvent } from '@/types/lifeEvent';
import { TaskItem } from './TaskItem';
import { ProgressRing } from './ProgressRing';
import { CompleteAllButton } from './CompleteAllButton';
import { cn } from '@/lib/utils';
import { ListTodo, Clock, Star } from 'lucide-react';

interface EventDashboardProps {
  event: LifeEvent;
  completedTaskIds: string[];
  userUrgentTaskIds: string[];
  isPriorityEvent?: boolean;
  onToggleTask: (taskId: string) => void;
  onBulkSetCompleted: (taskIds: string[], completed: boolean) => void;
  onToggleUrgentTask: (taskId: string) => void;
  onTogglePriorityEvent?: () => void;
  highlightTaskId?: string | null;
}

type FilterType = 'all' | 'government' | 'benefit' | 'private';
type ViewType = 'list' | 'timeline';

export function EventDashboard({
  event,
  completedTaskIds,
  userUrgentTaskIds,
  isPriorityEvent,
  onToggleTask,
  onBulkSetCompleted,
  onToggleUrgentTask,
  onTogglePriorityEvent,
  highlightTaskId,
}: EventDashboardProps) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [view, setView] = useState<ViewType>('list');
  const [activeGroupId, setActiveGroupId] = useState<string | null>(
    event.taskGroups?.[0]?.id || null
  );

  // Deep link from a procedure notification: make sure the task
  // is visible (right group, no category filter), then scroll.
  useEffect(() => {
    if (!highlightTaskId) return;
    const task = event.tasks.find((t) => t.id === highlightTaskId);
    if (!task) return;
    setFilter('all');
    if (task.groupId) setActiveGroupId(task.groupId);
    const timer = window.setTimeout(() => {
      document
        .getElementById(`task-${highlightTaskId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [highlightTaskId, event.tasks]);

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
    { value: 'all', label: 'すべて' },
    { value: 'government', label: '行政' },
    { value: 'benefit', label: '給付金' },
    { value: 'private', label: '民間' },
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

        {/* Complete-all, right of/below the progress display */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 border-t border-[#d7e2c7] dark:border-slate-800">
          <p className="text-xs text-[#5e5e61] dark:text-slate-400 min-w-0">
            {event.taskGroups
              ? `${event.taskGroups.find((g) => g.id === activeGroupId)?.title ?? ''}の手続き`
              : 'このイベントの手続き'}
          </p>
          <CompleteAllButton
            scopeLabel={
              event.taskGroups
                ? (event.taskGroups.find((g) => g.id === activeGroupId)?.title ?? 'このグループ')
                : 'このイベント'
            }
            tasks={filteredTasksByGroup}
            onBulkSetCompleted={onBulkSetCompleted}
          />
        </div>
      </div>

      {/*
        Controls hierarchy (one form per role, per docs/button-system.md):
        1. Group switch （購入/売却） = primary content switch -> underline tabs
        2. Category filter = selection chips (dark filled when active)
        3. View toggle （一覧/時系列） = display mode -> compact segmented
           (soft-mint fill when active)
      */}
      <div className="space-y-3">
        {event.taskGroups && (
          <div
            role="tablist"
            aria-label="グループ切替"
            className="flex items-stretch border-b border-[#d7e2c7] dark:border-slate-800"
          >
            {event.taskGroups.map((group) => {
              const active = activeGroupId === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveGroupId(group.id)}
                  className={cn(
                    'relative flex-1 sm:flex-none sm:px-6 h-11 text-[15px] font-bold tracking-[-0.01em] transition-colors',
                    active
                      ? 'text-[#08482d] dark:text-emerald-300'
                      : 'text-[#8a9186] hover:text-[#101410] dark:hover:text-slate-100'
                  )}
                >
                  {group.title}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute left-0 right-0 -bottom-px h-[2.5px] rounded-full bg-[#08482d] dark:bg-emerald-400 transition-opacity',
                      active ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto" role="group" aria-label="カテゴリで絞り込み">
            {filters.map((f) => {
              const active = filter === f.value;
              const count = f.value === 'all'
                ? filteredTasksByGroup.length
                : categoryCounts[f.value as keyof typeof categoryCounts];
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.value)}
                  className={cn(
                    'h-9 px-2 sm:px-3 rounded-full border text-[12.5px] font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors',
                    active
                      ? 'bg-[#08482d] border-[#08482d] text-[#f5f8ef]'
                      : 'bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800 text-[#5e5e61] hover:border-[#b9d19b] hover:text-[#101410] dark:hover:text-slate-100',
                    count === 0 && !active && 'opacity-55'
                  )}
                >
                  {f.label}
                  <span className={cn('text-[11px] tabular-nums', active ? 'text-[#f5f8ef]/60' : 'text-[#9aa79a]')}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="ml-auto inline-flex items-center gap-0.5 p-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 shrink-0"
            role="group"
            aria-label="表示切替"
          >
            <button
              type="button"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              className={cn(
                'h-8 px-2.5 rounded-full border text-[11.5px] font-semibold inline-flex items-center gap-1 transition-all',
                view === 'list'
                  ? 'bg-[#dae7c7] border-[#b9d19b] text-[#08482d]'
                  : 'border-transparent text-[#7c8578] hover:text-[#101410] dark:hover:text-slate-100'
              )}
              title="2カラム一覧表示"
            >
              <ListTodo className="w-3.5 h-3.5" />
              一覧
            </button>
            <button
              type="button"
              aria-pressed={view === 'timeline'}
              onClick={() => setView('timeline')}
              className={cn(
                'h-8 px-2.5 rounded-full border text-[11.5px] font-semibold inline-flex items-center gap-1 transition-all',
                view === 'timeline'
                  ? 'bg-[#dae7c7] border-[#b9d19b] text-[#08482d]'
                  : 'border-transparent text-[#7c8578] hover:text-[#101410] dark:hover:text-slate-100'
              )}
              title="タイムライン表示"
            >
              <Clock className="w-3.5 h-3.5" />
              時系列
            </button>
          </div>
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
              highlighted={task.id === highlightTaskId}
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
