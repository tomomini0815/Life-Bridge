import { useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

interface CompleteAllCheckboxProps {
  /** Human-readable scope, e.g. このイベント / 購入 / 個人事業主 */
  scopeLabel: string;
  /** All tasks in scope (whole event or current group), not the filtered view. */
  tasks: { id: string; completed: boolean }[];
  onBulkSetCompleted: (taskIds: string[], completed: boolean) => void;
}

/**
 * 「すべて完了にする」 checkbox under the category filter tabs.
 * Checked = every task in scope is complete; partial completion
 * shows the indeterminate (dash) state. Toggling always confirms
 * first (bulk change), and the toast's 元に戻す flips back exactly
 * the tasks this action changed, restoring prior states.
 */
export function CompleteAllCheckbox({
  scopeLabel,
  tasks,
  onBulkSetCompleted,
}: CompleteAllCheckboxProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (tasks.length === 0) return null;

  const incomplete = tasks.filter((t) => !t.completed);
  const allComplete = incomplete.length === 0;
  const partial = !allComplete && incomplete.length < tasks.length;
  // Tasks this action will flip.
  const targetIds = allComplete ? tasks.map((t) => t.id) : incomplete.map((t) => t.id);
  const count = targetIds.length;

  const handleConfirm = () => {
    setConfirmOpen(false);
    onBulkSetCompleted(targetIds, !allComplete);
    toast(
      allComplete ? `${count}件を未完了に戻しました` : `${count}件を完了にしました`,
      {
        description: `${scopeLabel}の手続きが対象です`,
        action: {
          label: '元に戻す',
          onClick: () => onBulkSetCompleted(targetIds, allComplete),
        },
      }
    );
  };

  return (
    <>
      <button
        type="button"
        role="checkbox"
        aria-checked={allComplete ? true : partial ? 'mixed' : false}
        aria-label={
          allComplete
            ? `${scopeLabel}の手続きをすべて未完了に戻す`
            : `${scopeLabel}の手続きをすべて完了にする`
        }
        onClick={() => setConfirmOpen(true)}
        className="inline-flex items-center gap-2 h-10 pl-[15px] sm:pl-[17px] pr-1 rounded-full text-[11.5px] font-semibold text-[#08482d] dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:text-[#08482d] dark:hover:text-emerald-300"
      >
        <span
          aria-hidden="true"
          className={cn(
            'w-6 h-6 rounded-full border-[2.5px] flex items-center justify-center shrink-0 transition-colors',
            allComplete
              ? 'bg-[#08482d] border-[#08482d] text-[#f5f8ef]'
              : partial
                ? 'bg-[#dae7c7] border-[#08482d] text-[#08482d]'
                : 'bg-white dark:bg-slate-900 border-[#08482d]/35 text-transparent'
          )}
        >
          {allComplete ? (
            <Check className="w-3.5 h-3.5" strokeWidth={3.5} />
          ) : partial ? (
            <Minus className="w-3.5 h-3.5" strokeWidth={3.5} />
          ) : null}
        </span>
        すべて完了にする
      </button>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md rounded-[18px]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {allComplete
                ? `${count}件を未完了に戻しますか？`
                : `${count}件を完了にしますか？`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {scopeLabel}の手続きが対象です。
              表示中の絞り込み（すべて／行政／給付金／民間）に関係なく、
              {allComplete
                ? '完了済みの手続きがすべて未完了に戻り、リマインダーが再開します。'
                : '未完了の手続きがすべて完了になり、リマインダーは止まります。'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="btn-sub !h-11">
              キャンセル
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className="btn-main !h-11 px-5"
            >
              {allComplete ? '未完了に戻す' : '完了にする'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
