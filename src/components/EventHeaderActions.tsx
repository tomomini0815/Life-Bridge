import { Eye, EyeOff, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EventHeaderActionsProps {
  isPriorityEvent?: boolean;
  onTogglePriorityEvent?: () => void;
  isHiddenEvent?: boolean;
  onToggleHiddenEvent?: () => void;
}

/**
 * Top-right actions on an event detail header (shared by
 * EventDashboard and BusinessStartup so the two never drift):
 * the hide/show eye sits immediately left of the priority pill.
 * Hiding only removes the event from the home screen; the
 * sidebar menu still opens it, where the eye becomes the
 * "表示に戻す" (Eye) state.
 */
export function EventHeaderActions({
  isPriorityEvent,
  onTogglePriorityEvent,
  isHiddenEvent,
  onToggleHiddenEvent,
}: EventHeaderActionsProps) {
  if (!onTogglePriorityEvent && !onToggleHiddenEvent) return null;

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {onToggleHiddenEvent && (
        <button
          type="button"
          onClick={onToggleHiddenEvent}
          aria-pressed={!!isHiddenEvent}
          aria-label={isHiddenEvent ? '表示に戻す' : 'ホームから非表示にする'}
          title={isHiddenEvent ? '表示に戻す' : 'ホームから非表示にする'}
          className={cn(
            'w-8 h-8 sm:w-9 sm:h-9 rounded-full border inline-flex items-center justify-center transition-colors',
            isHiddenEvent
              ? 'bg-[#f6ecd8] border-[#e7d5b0] text-[#9a631d] dark:bg-amber-950/50 dark:border-amber-900/40 dark:text-amber-300'
              : 'bg-[#f5f8ef] dark:bg-slate-800 border-[#d7e2c7] dark:border-slate-700 text-[#5e5e61] dark:text-slate-300 hover:text-[#101410] dark:hover:text-slate-100'
          )}
        >
          {isHiddenEvent ? (
            <Eye className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          ) : (
            <EyeOff className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          )}
        </button>
      )}

      {onTogglePriorityEvent && (
        <button
          type="button"
          onClick={onTogglePriorityEvent}
          className={cn(
            'h-8 sm:h-9 px-2.5 sm:px-4 rounded-full text-[11px] sm:text-[13px] font-semibold inline-flex items-center gap-1 sm:gap-1.5 transition-colors border whitespace-nowrap',
            isPriorityEvent
              ? 'bg-[#f6ecd8] border-[#e7d5b0] text-[#9a631d] dark:bg-amber-950/50 dark:border-amber-900/40 dark:text-amber-300'
              : 'bg-[#f5f8ef] dark:bg-slate-800 border-[#d7e2c7] dark:border-slate-700 text-[#5e5e61] dark:text-slate-300 hover:text-[#101410] dark:hover:text-slate-100'
          )}
        >
          <Star
            className={cn(
              'w-3 h-3 sm:w-3.5 sm:h-3.5',
              isPriorityEvent ? 'fill-current' : ''
            )}
          />
          {isPriorityEvent ? '優先イベント: ON' : '優先イベントに設定'}
        </button>
      )}
    </div>
  );
}
