import { Task } from '@/types/lifeEvent';
import { cn } from '@/lib/utils';
import { TaskItem } from './TaskItem';

interface ProcedureTaskListProps {
  view: 'list' | 'timeline';
  tasks: Task[];
  onToggleTask: (taskId: string) => void;
  onToggleUrgentTask: (taskId: string) => void;
  userUrgentTaskIds: string[];
  eventColor: string;
  highlightTaskId?: string | null;
  /** List-view grid classes (gap differs slightly per page). */
  listClassName?: string;
  /** Extra per-item wrapper classes (e.g. entrance animation). */
  itemClassName?: string;
  itemStyle?: (index: number) => React.CSSProperties | undefined;
}

/**
 * Shared procedure list: 2-column grid （一覧） / single-column
 * timeline with dotted rail + dots + deadline labels （時系列）.
 * Used by EventDashboard and BusinessStartup so the rail styling
 * cannot drift between pages.
 */
export function ProcedureTaskList({
  view,
  tasks,
  onToggleTask,
  onToggleUrgentTask,
  userUrgentTaskIds,
  eventColor,
  highlightTaskId,
  listClassName = 'grid grid-cols-1 md:grid-cols-2 gap-3 items-start',
  itemClassName,
  itemStyle,
}: ProcedureTaskListProps) {
  return (
    <div
      className={cn(
        'transition-all duration-300',
        view === 'list'
          ? listClassName
          : 'space-y-3 pl-[18px] md:pl-20 ml-[3px] md:ml-2 border-l-2 border-dotted border-[#08482d]/50 dark:border-emerald-400/45 pb-4'
      )}
    >
      {tasks.map((task, index) => (
        <div
          key={task.id}
          className={cn(
            'relative',
            itemClassName,
            view === 'timeline' &&
              "after:absolute after:-left-[25px] md:after:-left-[87px] after:top-6 after:w-3 after:h-3 after:rounded-full after:bg-[#08482d] after:ring-4 after:ring-[#f5f8ef] dark:after:ring-slate-950 after:content-['']"
          )}
          style={itemStyle?.(index)}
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
            eventColor={eventColor}
            highlighted={task.id === highlightTaskId}
          />
        </div>
      ))}
    </div>
  );
}
