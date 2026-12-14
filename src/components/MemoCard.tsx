import { useState } from 'react';
import { Memo } from '@/types/memo';
import { cn } from '@/lib/utils';
import { Pin, Palette, Archive, ArchiveRestore, Trash2, Check } from 'lucide-react';

// Keep-style pale palette, tuned to the app's tone (soft mint / warm ochre).
export const MEMO_COLORS = [
  { key: 'white', label: '白', bg: '#ffffff', border: '#d7e2c7' },
  { key: 'mint', label: 'ミント', bg: '#edf3e3', border: '#c8d8b4' },
  { key: 'sage', label: 'セージ', bg: '#dae7c7', border: '#b9d19b' },
  { key: 'cream', label: 'クリーム', bg: '#f6ecd8', border: '#e7d5b0' },
  { key: 'peach', label: 'ピーチ', bg: '#fbe9dd', border: '#f0cdb2' },
  { key: 'pink', label: 'ピンク', bg: '#fbe4ec', border: '#f0c3d4' },
  { key: 'sky', label: 'スカイ', bg: '#e1eef7', border: '#bcd6ea' },
  { key: 'lavender', label: 'ラベンダー', bg: '#e9e4f5', border: '#cfc3e8' },
  { key: 'gray', label: 'グレー', bg: '#eef0ea', border: '#d4d8cc' },
] as const;

export type MemoColorKey = (typeof MEMO_COLORS)[number]['key'];

export function memoColor(key?: string) {
  return MEMO_COLORS.find((c) => c.key === key) ?? MEMO_COLORS[0];
}

interface MemoCardProps {
  memo: Memo;
  colorKey?: string;
  archived?: boolean;
  onOpen: (memo: Memo) => void;
  onTogglePin: (id: string) => void;
  onColorChange: (id: string, color: MemoColorKey) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (memo: Memo) => void;
  onToggleCheckbox: (memoId: string, itemId: string) => void;
  onContentUpdate: (memoId: string, content: string) => void;
}

const actionBtn =
  'flex h-10 w-10 items-center justify-center rounded-full text-[#5e5e61] transition-colors hover:bg-black/5 hover:text-[#08482d] active:bg-black/10 dark:text-slate-300 dark:hover:bg-white/10';

export function MemoCard({
  memo,
  colorKey,
  archived,
  onOpen,
  onTogglePin,
  onColorChange,
  onToggleArchive,
  onDelete,
  onToggleCheckbox,
  onContentUpdate,
}: MemoCardProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const color = memoColor(colorKey);
  const title = memo.title && memo.title !== '無題のメモ' ? memo.title : '';
  // Long memos must not stretch the masonry column forever on
  // mobile (a 14-line memo measured 1385px at 430px wide):
  // cap the visible body and fade the cut edge. Full text is
  // one tap away in the edit dialog. PC keeps full height.
  const bodyLong =
    memo.content.length > 200 ||
    memo.content.split('\n').length > 8 ||
    (memo.checkboxItems?.length ?? 0) > 6;
  const hiddenItemCount = Math.max(0, (memo.checkboxItems?.length ?? 0) - 6);

  const toggleInline = (index: number, line: string) => {
    const lines = memo.content.split('\n');
    if (lines[index] !== line) return;
    const next = /^[-*] \[x\]/.test(line) ? ' ' : 'x';
    lines[index] = line.replace(/^([-*] \[)[ x](\])/, `$1${next}$2`);
    onContentUpdate(memo.id, lines.join('\n'));
  };

  return (
    <div
      className="group relative mb-2.5 break-inside-avoid rounded-[14px] border p-3 pb-1 sm:mb-3 sm:p-3.5 sm:pb-1.5 transition-shadow hover:shadow-[0_4px_16px_rgba(8,72,45,0.12)] dark:!bg-slate-900"
      style={{ backgroundColor: color.bg, borderColor: color.border }}
    >
      {/* Pin (top-right, Keep style) */}
      <button
        type="button"
        aria-label={memo.isPinned ? 'ピン留めを解除' : 'ピン留め'}
        onClick={(e) => {
          e.stopPropagation();
          onTogglePin(memo.id);
        }}
        className={cn(
          'absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-black/5 dark:hover:bg-white/10',
          memo.isPinned
            ? 'text-[#08482d] dark:text-emerald-300'
            : 'text-[#8a9186] opacity-70 hover:opacity-100'
        )}
      >
        <Pin className={cn('h-[18px] w-[18px]', memo.isPinned && 'fill-current')} />
      </button>

      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(memo)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onOpen(memo);
        }}
        className="cursor-pointer pr-8"
      >
        {title && (
          <h3 className="mb-1 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[#101410] dark:text-slate-100">
            {title}
          </h3>
        )}

        <div className={cn('relative', bodyLong && 'max-h-[272px] overflow-hidden sm:max-h-none sm:overflow-visible')}>
        {memo.content &&
          memo.content.split('\n').map((line, i) => {
            const m = line.match(/^([-*] \[)([ x])(\]) (.*)$/);
            if (m) {
              const checked = m[2] === 'x';
              return (
                <div
                  key={i}
                  className="flex min-h-[36px] items-center gap-2 py-1 sm:min-h-[28px] sm:items-start sm:py-0.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleInline(i, line);
                  }}
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors sm:mt-0.5 sm:h-[18px] sm:w-[18px]',
                      checked
                        ? 'border-[#08482d] bg-[#08482d] text-[#f5f8ef]'
                        : 'border-[#9aa393] bg-white/70'
                    )}
                  >
                    {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span
                    className={cn(
                      'flex-1 break-words text-sm leading-[1.55] text-[#101410] sm:leading-relaxed dark:text-slate-200',
                      checked && 'text-[#8a9186] line-through'
                    )}
                  >
                    {m[4]}
                  </span>
                </div>
              );
            }
            return (
              <p
                key={i}
                className="min-h-[1.4em] whitespace-pre-wrap break-words text-sm leading-[1.55] text-[#333a33] sm:leading-relaxed dark:text-slate-200"
              >
                {line || ' '}
              </p>
            );
          })}

        {memo.checkboxItems && memo.checkboxItems.length > 0 && (
          <div className={cn(title || memo.content ? 'mt-1' : '')}>
            {memo.checkboxItems.map((item, itemIndex) => (
              <div
                key={item.id}
                className={cn('flex min-h-[36px] items-center gap-2 py-1 sm:min-h-[28px] sm:items-start sm:py-0.5', itemIndex >= 6 && 'hidden sm:flex')}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCheckbox(memo.id, item.id);
                }}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors sm:mt-0.5 sm:h-[18px] sm:w-[18px]',
                    item.checked
                      ? 'border-[#08482d] bg-[#08482d] text-[#f5f8ef]'
                      : 'border-[#9aa393] bg-white/70'
                  )}
                >
                  {item.checked && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span
                  className={cn(
                    'flex-1 break-words text-sm leading-[1.55] text-[#101410] sm:leading-relaxed dark:text-slate-200',
                    item.checked && 'text-[#8a9186] line-through'
                  )}
                >
                  {item.text}
                </span>
              </div>
            ))}
          </div>
        )}

        {!title && !memo.content && !(memo.checkboxItems?.length) && (
          <p className="text-sm text-[#8a9186]">空のメモ</p>
        )}

        {bodyLong && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 sm:hidden" style={{ background: `linear-gradient(to bottom, transparent, ${color.bg})` }} />
        )}
        </div>
        {hiddenItemCount > 0 && (
          <p className="mt-1 text-xs font-medium text-[#8a9186] sm:hidden">他 {hiddenItemCount} 件</p>
        )}
        {memo.tags && memo.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {memo.tags.map((tag, idx) => (
              <span
                key={idx}
                className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] text-[#5e5e61] dark:bg-white/10 dark:text-slate-300"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="relative -ml-2 mt-1 flex items-center">
        <button
          type="button"
          aria-label="背景色を変更"
          onClick={(e) => {
            e.stopPropagation();
            setPaletteOpen((v) => !v);
          }}
          className={actionBtn}
        >
          <Palette className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          aria-label={archived ? 'アーカイブから戻す' : 'アーカイブ'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleArchive(memo.id);
          }}
          className={actionBtn}
        >
          {archived ? (
            <ArchiveRestore className="h-[18px] w-[18px]" />
          ) : (
            <Archive className="h-[18px] w-[18px]" />
          )}
        </button>
        <button
          type="button"
          aria-label="削除"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(memo);
          }}
          className={cn(actionBtn, 'ml-auto hover:text-red-600')}
        >
          <Trash2 className="h-[18px] w-[18px]" />
        </button>

        {paletteOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={(e) => {
                e.stopPropagation();
                setPaletteOpen(false);
              }}
            />
            <div className="absolute bottom-11 left-0 z-20 grid grid-cols-5 gap-1.5 rounded-[14px] border border-[#d7e2c7] bg-white p-2 shadow-[0_10px_30px_rgba(8,72,45,0.18)] dark:border-slate-700 dark:bg-slate-900">
              {MEMO_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-label={c.label}
                  title={c.label}
                  onClick={(e) => {
                    e.stopPropagation();
                    onColorChange(memo.id, c.key);
                    setPaletteOpen(false);
                  }}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform hover:scale-110',
                    (colorKey ?? 'white') === c.key
                      ? 'border-[#08482d]'
                      : 'border-black/10'
                  )}
                  style={{ backgroundColor: c.bg }}
                >
                  {(colorKey ?? 'white') === c.key && (
                    <Check className="h-4 w-4 text-[#08482d]" strokeWidth={3} />
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
