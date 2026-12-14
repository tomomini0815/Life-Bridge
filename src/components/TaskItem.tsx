import { Task } from '@/types/lifeEvent';
import { cn } from '@/lib/utils';
import { Check, ChevronDown, ExternalLink, Star } from 'lucide-react';
import { useState } from 'react';

interface TaskItemProps {
  task: Task;
  onToggle: (taskId: string) => void;
  onToggleUrgent: (taskId: string) => void;
  isUserUrgent: boolean;
  eventColor: string;
  /** Deep-linked from a procedure notification: ring highlight. */
  highlighted?: boolean;
}

const categoryLabels = {
  government: '行政手続き',
  benefit: '給付金申請',
  private: '民間・自己管理',
};

export function TaskItem({
  task,
  onToggle,
  onToggleUrgent,
  isUserUrgent,
  highlighted,
}: TaskItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleExternalLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (task.officialUrl) {
      window.open(task.officialUrl, '_blank');
    }
  };

  // The corner star is filled when the user marked the task
  // 要対応 or the procedure is inherently 優先度高. The small
  // 優先度高 label left of the star shows only for the latter,
  // so a manually starred normal task has no label.
  const isPriorityHigh = task.priority === 'high';
  const isUrgent = isUserUrgent || isPriorityHigh;

  return (
    <div
      id={`task-${task.id}`}
      className={cn(
        'group relative rounded-[18px] border transition-all duration-500 overflow-hidden scroll-mt-24',
        task.completed
          ? 'bg-[#edf3e3]/55 dark:bg-slate-900/50 border-[#e4ecd8] dark:border-slate-800/80'
          : 'bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800 hover:border-[#08482d]/45 hover:shadow-[0_10px_26px_-16px_rgba(8,72,45,0.14)]',
        highlighted &&
          'border-[#b87a2b] ring-4 ring-[#f6ecd8] dark:ring-amber-900/60 shadow-[0_12px_30px_-14px_rgba(184,122,43,0.45)]'
      )}
    >
      {/* Star sits alone in the card's top-right corner, well
          away from the chevron in the title row below, so the
          two are not mis-tapped for each other. */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleUrgent(task.id);
        }}
        aria-label={isUrgent ? '要対応から外す' : '要対応に追加'}
        className={cn(
          'absolute top-1 right-1 z-10 w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-[#f6ecd8] dark:hover:bg-slate-800',
          isUrgent
            ? 'text-[#b87a2b] dark:text-amber-400'
            : 'text-[#c3d4ab] hover:text-[#5e5e61]'
        )}
        title={isUrgent ? '要対応タスク' : '要対応に追加'}
      >
        <Star className={cn('w-[18px] h-[18px]', isUrgent && 'fill-current')} />
      </button>

      {/* 優先度高 label sits immediately left of the corner star,
          vertically centred with it (same 40px height band). */}
      {isPriorityHigh && (
        <span className="absolute top-1 right-11 z-10 h-10 inline-flex items-center text-[11px] font-semibold text-[#9a631d] dark:text-amber-300 whitespace-nowrap pointer-events-none">
          優先度高
        </span>
      )}

      <div className="p-3.5 sm:p-4 cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="flex items-start gap-3">
          {/* Check Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(task.id);
            }}
            aria-label={task.completed ? `${task.title}を未完了に戻す` : `${task.title}を完了にする`}
            className={cn(
              'w-6 h-6 rounded-full border-[1.5px] flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors',
              task.completed
                ? 'bg-[#08482d] border-[#08482d] text-[#f5f8ef]'
                : 'border-[#08482d]/35 bg-white dark:bg-slate-900 hover:border-[#08482d]'
            )}
          >
            {task.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>

          {/* Content */}
          <div className="flex-1 min-w-0 flex flex-col min-h-[222px] sm:min-h-[190px]">
            {/* Subtle Metadata Row (Larger for crisp legibility) */}
            {/* Right padding reserves the top-right corner for the
                star (plus the 優先度高 label left of it when present)
                so meta chips/deadline never slide underneath;
                min-h keeps the title-row chevron's tap area below
                the star's, even when this row is a single line */}
            <div
              className={cn(
                'flex items-center gap-2 mb-2 flex-wrap text-xs min-h-[32px]',
                isPriorityHigh ? 'pr-[92px]' : 'pr-9'
              )}
            >
              <span className="font-semibold text-[#5e5e61] dark:text-slate-400 bg-[#f5f8ef] dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
                {categoryLabels[task.category]}
              </span>

              {task.benefitAmount && (
                <span className="font-bold text-[#9a631d] dark:text-amber-300 bg-[#f6ecd8] dark:bg-amber-950/50 px-2.5 py-0.5 rounded-full">
                  +¥{task.benefitAmount.toLocaleString()}
                </span>
              )}

              {task.deadline && (
                <span className="font-medium text-[#5e5e61] dark:text-slate-400">
                  期限: <strong className="text-[#101410] dark:text-slate-200">{task.deadline}</strong>
                </span>
              )}
            </div>

            {/* Title Row */}
            <div className="flex items-center justify-between gap-2.5">
              <h4
                className={cn(
                  'font-bold text-base text-[#101410] dark:text-slate-100 leading-snug line-clamp-2 min-h-[2.8em]',
                  task.completed && 'line-through text-[#5e5e61] dark:text-slate-500'
                )}
              >
                {task.title}
              </h4>

              {/* Chevron alone in the title row (40px tap target,
                  24px icon); the star lives in the top-right
                  corner. The negative right margin aligns the
                  chevron glyph's right edge with the star
                  glyph's right edge above it (the chevron glyph
                  sits narrower inside its icon box than the
                  star glyph does). Negative vertical margin
                  keeps the card header height unchanged. */}
              <div className="flex items-center shrink-0 -my-2 -mr-[11.25px] sm:-mr-[13.25px]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }}
                  aria-expanded={isExpanded}
                  aria-label={isExpanded ? '詳細を閉じる' : '詳細を開く'}
                  className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-[#edf3e3] dark:hover:bg-slate-800"
                >
                  <ChevronDown
                    className={cn(
                      'w-6 h-6 text-[#5e5e61] dark:text-slate-400 transition-transform duration-200',
                      isExpanded && 'rotate-180'
                    )}
                  />
                </button>
              </div>
            </div>

            <p
              className={cn(
                'text-sm text-[#5e5e61] dark:text-slate-400 mt-1 leading-relaxed',
                !isExpanded && 'line-clamp-2 min-h-[3.25em]'
              )}
            >
              {task.description}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-auto pt-2 text-xs sm:text-[13px] text-[#5e5e61] dark:text-slate-400">
              {task.methods && task.methods.length > 0 ? (
                <>
                  <span className="flex flex-wrap items-center gap-1">
                    {task.methods.map((method) => (
                      <span
                        key={method}
                        className={cn(
                          'font-semibold px-2 py-0.5 rounded-full whitespace-nowrap',
                          method === 'オンライン'
                            ? 'bg-[#edf3e3] text-[#08482d] dark:bg-slate-800 dark:text-emerald-300'
                            : 'bg-[#f5f8ef] text-[#5e5e61] dark:bg-slate-800 dark:text-slate-300'
                        )}
                      >
                        {method}
                      </span>
                    ))}
                  </span>
                  {task.workTime && (
                    <span className="whitespace-nowrap">
                      作業 <strong className="text-[#101410] dark:text-slate-200">{task.workTime}</strong>
                    </span>
                  )}
                  {task.leadTime && (
                    <span>
                      完了まで{' '}
                      <strong className="text-[#101410] dark:text-slate-200">{task.leadTime}</strong>
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span>所要時間: {task.estimatedTime}</span>
                  {task.isOnline && (task.category === 'government' || task.category === 'benefit') && (
                    <span className="font-semibold text-[#08482d] dark:text-emerald-300">
                      オンライン申請可
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Details */}
      <div
        className={cn(
          'grid transition-all duration-200 ease-out border-t border-[#edf3e3] dark:border-slate-800 bg-[#fafcf7] dark:bg-slate-950/40',
          isExpanded ? 'grid-rows-[1fr] opacity-100 py-3.5' : 'grid-rows-[0fr] opacity-0 py-0 border-t-0'
        )}
      >
        <div className="overflow-hidden px-4">
          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <h5 className="text-xs font-bold text-[#5e5e61] dark:text-slate-400 uppercase tracking-wider">
                {task.category === 'private' ? '準備するもの' : '必要書類'}
              </h5>
              <ul className="space-y-1.5">
                {task.requiredDocs.length > 0 ? (
                  task.requiredDocs.map((doc, i) => (
                    <li key={i} className="text-sm flex items-start gap-2.5 text-[#101410] dark:text-slate-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#08482d] mt-2 flex-shrink-0" />
                      <span>{doc}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-[#5e5e61]">特になし</li>
                )}
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <h5 className="text-xs font-bold text-[#5e5e61] dark:text-slate-400 uppercase tracking-wider">
                  {task.category === 'private' ? '実施方法・窓口' : '提出先・方法'}
                </h5>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800">
                  <p className="text-sm font-medium text-[#101410] dark:text-slate-200">
                    {task.submitTo || (task.category === 'private' ? '自己実施' : '未定')}
                  </p>
                  {task.methods && task.methods.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-[#edf3e3] dark:border-slate-800 space-y-1 text-[13px] text-[#5e5e61] dark:text-slate-400">
                      <p>
                        方法: <span className="font-semibold text-[#101410] dark:text-slate-200">{task.methods.join('・')}</span>
                        {task.methodNote && <span>（{task.methodNote}）</span>}
                      </p>
                      {task.workTime && (
                        <p>
                          作業時間: <span className="font-semibold text-[#101410] dark:text-slate-200">{task.workTime}</span>
                          {task.leadTime && (
                            <>
                              {' ／ '}完了まで: <span className="font-semibold text-[#101410] dark:text-slate-200">{task.leadTime}</span>
                            </>
                          )}
                        </p>
                      )}
                      <p className="text-xs">時間は目安です。自治体・窓口の混雑で前後します。</p>
                    </div>
                  )}
                </div>
              </div>

              {task.officialUrl && !task.completed && (
                <button
                  type="button"
                  onClick={handleExternalLink}
                  className="w-full h-10 px-4 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {(task.category === 'government' || task.category === 'benefit') && task.isOnline
                    ? 'オンライン申請サイトへ'
                    : '公式サイトで詳しく見る'}
                  <ExternalLink className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
