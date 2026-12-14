import { useState, useEffect, useRef, useCallback } from 'react';
import { Memo, CheckboxItem } from '@/types/memo';
import { memoService } from '@/services/MemoService';
import { userStateService } from '@/services/UserStateService';
import { useAuth } from '@/contexts/AuthContext';
import {
  Search,
  Loader2,
  Pin,
  ListChecks,
  Archive,
  ArchiveRestore,
  Trash2,
  X,
  Plus,
  Check,
  Lightbulb,
  StickyNote,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { MemoCard, MEMO_COLORS, MemoColorKey, memoColor } from './MemoCard';

// Card color / archive have no DB columns, so they live in an overlay
// keyed by memo id (existing memo data is untouched), stored in
// localStorage and synced across devices via user_state.memoOverlay.
interface MemoOverlay {
  colors: Record<string, string>;
  archived: string[];
  // Last local change (epoch ms); decides merge direction so an
  // un-archive on one device is not undone by a stale copy.
  updatedAt?: number;
}

const asOverlay = (value: unknown): MemoOverlay | null => {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<MemoOverlay>;
  return {
    colors:
      v.colors && typeof v.colors === 'object' ? v.colors : {},
    archived: Array.isArray(v.archived) ? v.archived : [],
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : undefined,
  };
};

// Newer overlay wins for the archived list (so restoring a memo
// sticks); colors merge per memo with the newer side winning.
function mergeOverlay(local: MemoOverlay, server: MemoOverlay): MemoOverlay {
  const localAt = local.updatedAt ?? 0;
  const serverAt = server.updatedAt ?? 0;
  if (localAt === 0 && serverAt === 0) {
    return {
      colors: { ...local.colors, ...server.colors },
      archived: Array.from(new Set([...local.archived, ...server.archived])),
    };
  }
  const newer = serverAt > localAt ? server : local;
  const older = serverAt > localAt ? local : server;
  return {
    colors: { ...older.colors, ...newer.colors },
    archived: newer.archived,
    updatedAt: Math.max(localAt, serverAt),
  };
}

const overlayKey = (userId: string) => `lifebridge_memo_overlay_${userId}`;

function loadOverlay(userId: string): MemoOverlay {
  try {
    const raw = localStorage.getItem(overlayKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return asOverlay(parsed) ?? { colors: {}, archived: [] };
    }
  } catch {
    /* ignore */
  }
  return { colors: {}, archived: [] };
}

const newItem = (text = ''): CheckboxItem => ({
  id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
  text,
  checked: false,
});

const isEmptyMemo = (title: string, content: string, items: CheckboxItem[]) =>
  !title.trim() && !content.trim() && items.every((i) => !i.text.trim());

export function MemoManager() {
  const { user } = useAuth();
  const [memos, setMemos] = useState<Memo[]>([]);
  const [overlay, setOverlay] = useState<MemoOverlay>({ colors: {}, archived: [] });
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [editing, setEditing] = useState<Memo | null>(null);

  useEffect(() => {
    if (user) {
      const uid = user.id;
      setOverlay(loadOverlay(uid));
      loadMemos();
      // Merge with the server copy so color/archive set on
      // another device appear here (and vice versa).
      userStateService.setUser(uid);
      void userStateService.load().then((server) => {
        const local = loadOverlay(uid);
        const serverOverlay = asOverlay(server?.memoOverlay);
        const merged = serverOverlay ? mergeOverlay(local, serverOverlay) : local;
        const stamped: MemoOverlay = {
          ...merged,
          updatedAt: merged.updatedAt ?? Date.now(),
        };
        setOverlay(stamped);
        try {
          localStorage.setItem(overlayKey(uid), JSON.stringify(stamped));
        } catch {
          /* ignore */
        }
        userStateService.patch({ memoOverlay: stamped });
      });
    } else {
      setMemos([]);
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadMemos = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      await memoService.setUser(user.id);
      setMemos(memoService.getAllMemos());
    } catch (error) {
      console.error('Failed to load memos:', error);
      toast.error('メモの読み込みに失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  const saveOverlay = useCallback(
    (next: MemoOverlay) => {
      const stamped: MemoOverlay = { ...next, updatedAt: Date.now() };
      setOverlay(stamped);
      if (user) {
        try {
          localStorage.setItem(overlayKey(user.id), JSON.stringify(stamped));
        } catch {
          /* ignore */
        }
        userStateService.setUser(user.id);
        userStateService.patch({ memoOverlay: stamped });
      }
    },
    [user]
  );

  const patchLocal = (id: string, patch: Partial<Memo>) =>
    setMemos((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  // ---- actions -----------------------------------------------------------
  const handleCreate = async (
    title: string,
    content: string,
    items: CheckboxItem[],
    isPinned: boolean
  ) => {
    const created = await memoService.createMemo(title.trim(), content, {
      checkboxItems: items.filter((i) => i.text.trim()).length
        ? items.filter((i) => i.text.trim())
        : undefined,
      isPinned,
    });
    if (created) {
      setMemos((prev) => [created, ...prev]);
    } else {
      toast.error('メモの作成に失敗しました');
    }
  };

  const handleUpdate = async (id: string, patch: Partial<Memo>) => {
    patchLocal(id, patch);
    const saved = await memoService.updateMemo(id, patch);
    if (!saved) {
      toast.error('メモの更新に失敗しました');
      loadMemos();
    }
  };

  const handleTogglePin = (id: string) => {
    const memo = memos.find((m) => m.id === id);
    if (memo) handleUpdate(id, { isPinned: !memo.isPinned });
  };

  const handleColorChange = (id: string, color: MemoColorKey) =>
    saveOverlay({ ...overlay, colors: { ...overlay.colors, [id]: color } });

  const handleToggleArchive = (id: string) => {
    const archived = overlay.archived.includes(id);
    saveOverlay({
      ...overlay,
      archived: archived
        ? overlay.archived.filter((a) => a !== id)
        : [...overlay.archived, id],
    });
    toast(archived ? 'アーカイブから戻しました' : 'アーカイブしました');
  };

  const handleDelete = async (memo: Memo) => {
    const color = overlay.colors[memo.id];
    const wasArchived = overlay.archived.includes(memo.id);
    setMemos((prev) => prev.filter((m) => m.id !== memo.id));
    if (editing?.id === memo.id) setEditing(null);
    const ok = await memoService.deleteMemo(memo.id);
    if (!ok) {
      toast.error('メモの削除に失敗しました');
      loadMemos();
      return;
    }
    toast('メモを削除しました', {
      action: {
        label: '元に戻す',
        onClick: async () => {
          const restored = await memoService.createMemo(memo.title, memo.content, {
            checkboxItems: memo.checkboxItems,
            category: memo.category as never,
            tags: memo.tags,
            isPinned: memo.isPinned,
          });
          if (restored) {
            setMemos((prev) => [restored, ...prev]);
            if (color || wasArchived) {
              const current = user ? loadOverlay(user.id) : overlay;
              saveOverlay({
                colors: color
                  ? { ...current.colors, [restored.id]: color }
                  : current.colors,
                archived: wasArchived
                  ? [...current.archived, restored.id]
                  : current.archived,
              });
            }
          }
        },
      },
    });
  };

  const handleToggleCheckbox = (memoId: string, itemId: string) => {
    const memo = memos.find((m) => m.id === memoId);
    if (!memo?.checkboxItems) return;
    const items = memo.checkboxItems.map((i) =>
      i.id === itemId ? { ...i, checked: !i.checked } : i
    );
    handleUpdate(memoId, { checkboxItems: items });
  };

  // ---- filtering ---------------------------------------------------------
  const q = searchQuery.trim().toLowerCase();
  const matches = (m: Memo) =>
    !q ||
    m.title.toLowerCase().includes(q) ||
    m.content.toLowerCase().includes(q) ||
    m.checkboxItems?.some((i) => i.text.toLowerCase().includes(q)) ||
    m.tags?.some((t) => t.toLowerCase().includes(q));

  const visible = memos.filter(matches);
  const active = visible.filter((m) => !overlay.archived.includes(m.id));
  const archivedMemos = visible.filter((m) => overlay.archived.includes(m.id));
  const pinned = active.filter((m) => m.isPinned);
  const others = active.filter((m) => !m.isPinned);

  const renderGrid = (list: Memo[], archived = false) => (
    <div className="columns-2 gap-2.5 sm:gap-3 md:columns-3 xl:columns-4">
      {list.map((memo) => (
        <MemoCard
          key={memo.id}
          memo={memo}
          colorKey={overlay.colors[memo.id]}
          archived={archived}
          onOpen={setEditing}
          onTogglePin={handleTogglePin}
          onColorChange={handleColorChange}
          onToggleArchive={handleToggleArchive}
          onDelete={handleDelete}
          onToggleCheckbox={handleToggleCheckbox}
          onContentUpdate={(id, content) => handleUpdate(id, { content })}
        />
      ))}
    </div>
  );

  const sectionLabel = (text: string) => (
    <h2 className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a9186]">
      {text}
    </h2>
  );

  return (
    <div className="mx-auto max-w-none animate-fade-in space-y-3 pb-6 sm:space-y-4">
      {/* Search + archive toggle (Keep style) */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5e5e61]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="メモを検索"
            className="h-11 w-full rounded-full border border-[#d7e2c7] bg-white pl-11 pr-10 text-base sm:text-sm text-[#101410] placeholder:text-[#8a9186] focus:border-[#08482d] focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="検索をクリア"
              onClick={() => setSearchQuery('')}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#5e5e61] hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          aria-pressed={showArchived}
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border text-[13px] font-semibold transition-colors sm:w-auto sm:px-4',
            showArchived
              ? 'border-[#08482d] bg-[#08482d] text-[#f5f8ef]'
              : 'border-[#d7e2c7] bg-white text-[#5e5e61] hover:border-[#08482d]/50 hover:text-[#08482d] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          )}
        >
          <Archive className="h-4 w-4" />
          <span className="hidden sm:inline">アーカイブ</span>
          {archivedMemos.length > 0 && (
            <span className="tabular-nums opacity-70">{archivedMemos.length}</span>
          )}
        </button>
      </div>

      {/* Quick input */}
      {!showArchived && <QuickInput onCreate={handleCreate} />}

      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#08482d]" />
        </div>
      )}

      {!isLoading && showArchived && (
        <div className="space-y-3">
          {sectionLabel('アーカイブ')}
          {archivedMemos.length > 0 ? (
            renderGrid(archivedMemos, true)
          ) : (
            <EmptyState
              icon={<Archive className="h-10 w-10" strokeWidth={1.2} />}
              text={q ? '見つかりませんでした' : 'アーカイブしたメモはありません'}
            />
          )}
        </div>
      )}

      {!isLoading && !showArchived && (
        <>
          {pinned.length > 0 && (
            <div className="space-y-3">
              {sectionLabel('ピン留め')}
              {renderGrid(pinned)}
            </div>
          )}
          {others.length > 0 && (
            <div className="space-y-3">
              {pinned.length > 0 && sectionLabel('その他')}
              {renderGrid(others)}
            </div>
          )}
          {active.length === 0 && (
            <EmptyState
              icon={
                q ? (
                  <Search className="h-10 w-10" strokeWidth={1.2} />
                ) : (
                  <Lightbulb className="h-10 w-10" strokeWidth={1.2} />
                )
              }
              text={
                q
                  ? '見つかりませんでした'
                  : '追加したメモがここに表示されます'
              }
            />
          )}
        </>
      )}

      {editing && (
        <MemoEditDialog
          memo={memos.find((m) => m.id === editing.id) ?? editing}
          colorKey={overlay.colors[editing.id]}
          archived={overlay.archived.includes(editing.id)}
          onClose={() => setEditing(null)}
          onUpdate={handleUpdate}
          onColorChange={handleColorChange}
          onToggleArchive={(id) => {
            handleToggleArchive(id);
            setEditing(null);
          }}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 sm:py-20 text-[#b9c4a8] dark:text-slate-600">
      {icon}
      <p className="text-sm font-medium text-[#8a9186]">{text}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quick input bar: tap to expand, auto-saves on close / outside tap.
// ---------------------------------------------------------------------------
function QuickInput({
  onCreate,
}: {
  onCreate: (
    title: string,
    content: string,
    items: CheckboxItem[],
    isPinned: boolean
  ) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [checklist, setChecklist] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [items, setItems] = useState<CheckboxItem[]>([newItem()]);
  const [isPinned, setIsPinned] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ title, content, items, checklist, isPinned, open });
  stateRef.current = { title, content, items, checklist, isPinned, open };

  const close = useCallback(async () => {
    const s = stateRef.current;
    if (!s.open) return;
    setOpen(false);
    const useItems = s.checklist ? s.items : [];
    const useContent = s.checklist ? '' : s.content;
    if (!isEmptyMemo(s.title, useContent, useItems)) {
      await onCreate(s.title, useContent, useItems, s.isPinned);
    }
    setTitle('');
    setContent('');
    setItems([newItem()]);
    setChecklist(false);
    setIsPinned(false);
  }, [onCreate]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open, close]);

  if (!open) {
    return (
      <div className="mx-auto flex w-full max-w-xl items-center rounded-[14px] border border-[#d7e2c7] bg-white shadow-[0_2px_10px_rgba(8,72,45,0.08)] dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-12 flex-1 px-4 text-left text-sm font-medium text-[#5e5e61] dark:text-slate-300"
        >
          メモを入力…
        </button>
        <button
          type="button"
          aria-label="チェックリストを作成"
          title="チェックリストを作成"
          onClick={() => {
            setChecklist(true);
            setOpen(true);
          }}
          className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#5e5e61] transition-colors hover:bg-[#edf3e3] hover:text-[#08482d] dark:text-slate-300"
        >
          <ListChecks className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      className="relative mx-auto w-full max-w-xl rounded-[14px] border border-[#d7e2c7] bg-white p-4 pb-2 shadow-[0_8px_28px_rgba(8,72,45,0.14)] dark:border-slate-800 dark:bg-slate-900"
    >
      <button
        type="button"
        aria-label={isPinned ? 'ピン留めを解除' : 'ピン留め'}
        onClick={() => setIsPinned((v) => !v)}
        className={cn(
          'absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-black/5',
          isPinned ? 'text-[#08482d]' : 'text-[#8a9186]'
        )}
      >
        <Pin className={cn('h-[18px] w-[18px]', isPinned && 'fill-current')} />
      </button>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="タイトル"
        autoFocus={!checklist}
        className="h-10 w-full bg-transparent pr-10 text-base font-bold sm:h-auto sm:text-[15px] text-[#101410] placeholder:text-[#8a9186] focus:outline-none dark:text-slate-100"
      />
      {checklist ? (
        <ChecklistEditor items={items} onChange={setItems} autoFocus />
      ) : (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="メモを入力…"
          rows={3}
          className="mt-1 w-full resize-none bg-transparent text-base leading-relaxed text-[#101410] placeholder:text-[#8a9186] focus:outline-none dark:text-slate-100 sm:text-sm"
        />
      )}
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={checklist ? 'テキストメモに切り替え' : 'チェックリストに切り替え'}
          title={checklist ? 'テキストメモに切り替え' : 'チェックリストに切り替え'}
          onClick={() => setChecklist((v) => !v)}
          className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-[#5e5e61] transition-colors hover:bg-[#edf3e3] hover:text-[#08482d] dark:text-slate-300"
        >
          {checklist ? (
            <StickyNote className="h-5 w-5" />
          ) : (
            <ListChecks className="h-5 w-5" />
          )}
        </button>
        <button
          type="button"
          onClick={close}
          className="h-10 rounded-full px-4 text-sm font-semibold text-[#08482d] transition-colors hover:bg-[#edf3e3] dark:text-emerald-300"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Checklist rows editor (shared by quick input and edit dialog).
// ---------------------------------------------------------------------------
function ChecklistEditor({
  items,
  onChange,
  autoFocus,
}: {
  items: CheckboxItem[];
  onChange: (items: CheckboxItem[]) => void;
  autoFocus?: boolean;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const update = (id: string, patch: Partial<CheckboxItem>) =>
    onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const addAfter = (index: number) => {
    const next = [...items];
    next.splice(index + 1, 0, newItem());
    onChange(next);
    requestAnimationFrame(() => inputRefs.current[index + 1]?.focus());
  };

  return (
    <div className="mt-1">
      {items.map((item, index) => (
        <div key={item.id} className="group flex items-center gap-2">
          <button
            type="button"
            aria-label={item.checked ? '未完了に戻す' : '完了にする'}
            onClick={() => update(item.id, { checked: !item.checked })}
            className="flex h-10 w-9 shrink-0 items-center justify-center sm:h-9 sm:w-7"
          >
            <span
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded-[5px] border-2 transition-colors sm:h-[18px] sm:w-[18px]',
                item.checked
                  ? 'border-[#08482d] bg-[#08482d] text-[#f5f8ef]'
                  : 'border-[#9aa393] bg-white/70'
              )}
            >
              {item.checked && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
          </button>
          <input
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            value={item.text}
            autoFocus={autoFocus && index === 0}
            onChange={(e) => update(item.id, { text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addAfter(index);
              } else if (
                e.key === 'Backspace' &&
                !item.text &&
                items.length > 1
              ) {
                e.preventDefault();
                onChange(items.filter((i) => i.id !== item.id));
                requestAnimationFrame(() =>
                  inputRefs.current[Math.max(0, index - 1)]?.focus()
                );
              }
            }}
            placeholder="リスト項目"
            className={cn(
              'h-10 min-w-0 flex-1 bg-transparent text-base text-[#101410] sm:h-9 sm:text-sm placeholder:text-[#8a9186] focus:outline-none dark:text-slate-100',
              item.checked && 'text-[#8a9186] line-through'
            )}
          />
          <button
            type="button"
            aria-label="項目を削除"
            onClick={() => onChange(items.filter((i) => i.id !== item.id))}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#8a9186] sm:h-9 sm:w-9 transition-colors hover:bg-black/5 hover:text-[#101410]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => addAfter(items.length - 1)}
        className="flex h-10 items-center gap-2 pl-1 text-sm font-medium sm:h-9 text-[#5e5e61] transition-colors hover:text-[#08482d] dark:text-slate-300"
      >
        <Plus className="h-4 w-4" />
        項目を追加
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Edit dialog: auto-saves (debounced + on close), no save button.
// ---------------------------------------------------------------------------
function MemoEditDialog({
  memo,
  colorKey,
  archived,
  onClose,
  onUpdate,
  onColorChange,
  onToggleArchive,
  onDelete,
}: {
  memo: Memo;
  colorKey?: string;
  archived: boolean;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<Memo>) => Promise<void>;
  onColorChange: (id: string, color: MemoColorKey) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (memo: Memo) => void;
}) {
  const hasItems = (memo.checkboxItems?.length ?? 0) > 0;
  const [title, setTitle] = useState(
    memo.title === '無題のメモ' ? '' : memo.title
  );
  const [content, setContent] = useState(memo.content);
  const [items, setItems] = useState<CheckboxItem[]>(
    hasItems ? memo.checkboxItems! : [newItem()]
  );
  const [checklist, setChecklist] = useState(hasItems);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ title, content, items, checklist });
  latest.current = { title, content, items, checklist };
  const color = memoColor(colorKey);

  const save = useCallback(() => {
    const s = latest.current;
    const cleanItems = s.checklist
      ? s.items.filter((i) => i.text.trim())
      : memo.checkboxItems;
    onUpdate(memo.id, {
      title: s.title.trim(),
      content: s.checklist ? memo.content : s.content,
      ...(s.checklist ? { checkboxItems: cleanItems } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memo.id]);

  const scheduleSave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  };

  const handleClose = () => {
    if (timer.current) clearTimeout(timer.current);
    const s = latest.current;
    const useItems = s.checklist ? s.items : memo.checkboxItems ?? [];
    const useContent = s.checklist ? memo.content : s.content;
    if (isEmptyMemo(s.title, useContent, useItems)) {
      onDelete(memo);
    } else {
      save();
    }
    onClose();
  };

  const editedDate = memo.updatedAt.toLocaleDateString('ja-JP', {
    month: 'long',
    day: 'numeric',
  });

  return (
    <Dialog open onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="flex max-h-[92dvh] w-[calc(100vw-16px)] max-w-lg flex-col overflow-hidden rounded-[18px] border p-0 dark:!bg-slate-900 sm:max-h-[88dvh] sm:w-[calc(100vw-32px)] [&>button]:hidden"
        style={{ backgroundColor: color.bg, borderColor: color.border }}
      >
        <DialogTitle className="sr-only">メモを編集</DialogTitle>
        <div className="relative min-h-0 flex-1 overflow-y-auto p-4 pb-2 sm:p-5 sm:pb-2">
          <button
            type="button"
            aria-label={memo.isPinned ? 'ピン留めを解除' : 'ピン留め'}
            onClick={() => onUpdate(memo.id, { isPinned: !memo.isPinned })}
            className={cn(
              'absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-black/5',
              memo.isPinned ? 'text-[#08482d]' : 'text-[#8a9186]'
            )}
          >
            <Pin
              className={cn('h-5 w-5', memo.isPinned && 'fill-current')}
            />
          </button>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleSave();
            }}
            placeholder="タイトル"
            className="w-full bg-transparent pr-10 text-lg font-bold text-[#101410] placeholder:text-[#8a9186] focus:outline-none dark:text-slate-100"
          />
          {checklist ? (
            <ChecklistEditor
              items={items}
              onChange={(next) => {
                setItems(next);
                scheduleSave();
              }}
            />
          ) : (
            <textarea
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                scheduleSave();
              }}
              placeholder="メモを入力…"
              rows={Math.min(14, Math.max(4, content.split('\n').length + 1))}
              className="mt-2 w-full resize-none bg-transparent text-base leading-relaxed sm:text-sm text-[#101410] placeholder:text-[#8a9186] focus:outline-none dark:text-slate-100"
            />
          )}
          <p className="mt-2 text-right text-[11px] text-[#8a9186]">
            編集日: {editedDate}
          </p>
        </div>

        {/* Color palette */}
        <div className="flex shrink-0 flex-nowrap items-center justify-between gap-1 px-4 pb-1 pt-1 sm:flex-wrap sm:justify-start sm:gap-1.5 sm:px-5">
          {MEMO_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-label={c.label}
              title={c.label}
              onClick={() => onColorChange(memo.id, c.key)}
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-transform hover:scale-110 sm:h-9 sm:w-9',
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

        <div className="flex shrink-0 items-center justify-between px-3 pb-3">
          <div className="flex items-center">
            <button
              type="button"
              aria-label={checklist ? 'テキストメモに切り替え' : 'チェックリストに切り替え'}
              title={checklist ? 'テキストメモに切り替え' : 'チェックリストに切り替え'}
              onClick={() => {
                setChecklist((v) => !v);
                scheduleSave();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#5e5e61] transition-colors hover:bg-black/5 hover:text-[#08482d] dark:text-slate-300"
            >
              {checklist ? (
                <StickyNote className="h-5 w-5" />
              ) : (
                <ListChecks className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              aria-label={archived ? 'アーカイブから戻す' : 'アーカイブ'}
              title={archived ? 'アーカイブから戻す' : 'アーカイブ'}
              onClick={() => onToggleArchive(memo.id)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#5e5e61] transition-colors hover:bg-black/5 hover:text-[#08482d] dark:text-slate-300"
            >
              {archived ? (
                <ArchiveRestore className="h-5 w-5" />
              ) : (
                <Archive className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              aria-label="削除"
              title="削除"
              onClick={() => onDelete(memo)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#5e5e61] transition-colors hover:bg-black/5 hover:text-red-600 dark:text-slate-300"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="h-10 rounded-full px-4 text-sm font-semibold text-[#08482d] transition-colors hover:bg-black/5 dark:text-emerald-300"
          >
            閉じる
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
