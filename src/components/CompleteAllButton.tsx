import { useState } from 'react';
import { CheckCheck, Undo2 } from 'lucide-react';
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

interface CompleteAllButtonProps {
  /** Human-readable scope, e.g. このイベント / 購入 / 個人事業主 */
  scopeLabel: string;
  /** All tasks in scope (whole event or current group), not the filtered view. */
  tasks: { id: string; completed: boolean }[];
  onBulkSetCompleted: (taskIds: string[], completed: boolean) => void;
}

/**
 * 「すべて完了にする」/「すべて未完了に戻す」 for an event checklist.
 * Sits at the right of the progress display. Always confirms first
 * (bulk change), and the toast's 元に戻す flips back exactly the
 * tasks this action changed, restoring prior states.
 */
export function CompleteAllButton({
  scopeLabel,
  tasks,
  onBulkSetCompleted,
}: CompleteAllButtonProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (tasks.length === 0) return null;

  const incomplete = tasks.filter((t) => !t.completed);
  const allComplete = incomplete.length === 0;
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
        onClick={() => setConfirmOpen(true)}
        className="btn-sub !h-9 px-3.5 text-[13px] shrink-0 whitespace-nowrap"
      >
        {allComplete ? (
          <Undo2 className="w-3.5 h-3.5 text-[#5e5e61]" />
        ) : (
          <CheckCheck className="w-3.5 h-3.5 text-[#08482d]" />
        )}
        {allComplete ? 'すべて未完了に戻す' : 'すべて完了にする'}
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
