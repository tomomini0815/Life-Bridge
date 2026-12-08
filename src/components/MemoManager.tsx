import { useState, useEffect } from 'react';
import { Memo } from '@/types/memo';
import { memoService } from '@/services/MemoService';
import { useAuth } from '@/contexts/AuthContext';
import { Plus, Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { MemoCard } from './MemoCard';

export function MemoManager() {
  const { user } = useAuth();
  const [memos, setMemos] = useState<Memo[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadMemos();
    } else {
      setMemos([]);
      setIsLoading(false);
    }
  }, [user]);

  const loadMemos = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      await memoService.setUser(user.id);
      const allMemos = memoService.getAllMemos();
      setMemos(allMemos);
    } catch (error) {
      console.error('Failed to load memos:', error);
      toast.error('メモの読み込みに失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredMemos = searchQuery ? memoService.searchMemos(searchQuery) : memos;
  const pinnedMemos = filteredMemos.filter((m) => m.isPinned);
  const unpinnedMemos = filteredMemos.filter((m) => !m.isPinned);

  const handleCreate = async () => {
    if (!newTitle.trim() && !newContent.trim()) return;

    try {
      await memoService.createMemo(newTitle.trim() || '無題のメモ', newContent);
      setNewTitle('');
      setNewContent('');
      setIsCreating(false);
      await loadMemos();
      toast.success('メモを作成しました');
    } catch (error) {
      console.error('Failed to create memo:', error);
      toast.error('メモの作成に失敗しました');
    }
  };

  const handleEdit = (memo: Memo) => {
    setEditingId(memo.id);
    setEditTitle(memo.title);
    setEditContent(memo.content);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;

    try {
      await memoService.updateMemo(editingId, {
        title: editTitle.trim() || '無題のメモ',
        content: editContent,
      });
      setEditingId(null);
      await loadMemos();
      toast.success('メモを更新しました');
    } catch (error) {
      console.error('Failed to update memo:', error);
      toast.error('メモの更新に失敗しました');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await memoService.deleteMemo(id);
      await loadMemos();
      toast.success('メモを削除しました');
    } catch (error) {
      console.error('Failed to delete memo:', error);
      toast.error('メモの削除に失敗しました');
    }
  };

  const handleTogglePin = async (id: string) => {
    try {
      await memoService.togglePin(id);
      await loadMemos();
    } catch (error) {
      console.error('Failed to toggle pin:', error);
      toast.error('ピン留めの切り替えに失敗しました');
    }
  };

  const handleToggleCheckbox = async (memoId: string, itemId: string) => {
    try {
      await memoService.toggleCheckboxItem(memoId, itemId);
      await loadMemos();
    } catch (error) {
      console.error('Failed to toggle checkbox:', error);
      toast.error('チェックボックスの更新に失敗しました');
    }
  };

  const handleInlineContentUpdate = async (memoId: string, newContent: string) => {
    try {
      await memoService.updateMemo(memoId, { content: newContent });
      await loadMemos();
    } catch (error) {
      console.error('Failed to update inline content:', error);
      toast.error('メモの更新に失敗しました');
    }
  };

  return (
    <div className="space-y-4 animate-fade-in max-w-none mx-auto pb-6">
      {/* Studio Header */}
      <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
            Smart Notes
          </p>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em]">
            メモ
          </h1>
          <p className="text-sm sm:text-[15px] text-[#5e5e61] dark:text-slate-400 mt-1">
            手続きの控え番号や窓口メモ、TODOを自由に記録・整理できます
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          新しいメモ
        </button>
      </div>

      {/* Search & Quick Create Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5e5e61]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="メモを検索..."
            className="w-full h-11 pl-11 pr-4 rounded-full bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 text-sm text-[#101410] dark:text-slate-100 placeholder:text-[#5e5e61] focus:outline-none focus:border-[#08482d] transition-colors"
          />
        </div>

        <div className="lg:col-span-7">
          {isCreating ? (
            <div className="rounded-[20px] border border-[#08482d]/40 bg-white dark:bg-slate-900 p-5 space-y-3">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="タイトル"
                className="w-full px-0 py-1 bg-transparent border-0 text-base font-bold text-[#101410] dark:text-slate-100 focus:outline-none placeholder:text-[#5e5e61]"
                autoFocus
              />
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="メモを入力..."
                rows={4}
                className="w-full px-0 py-1 bg-transparent border-0 text-sm text-[#101410] dark:text-slate-200 focus:outline-none resize-none placeholder:text-[#5e5e61]"
              />
              <div className="flex gap-2 justify-end pt-2 border-t border-[#edf3e3] dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(false);
                    setNewTitle('');
                    setNewContent('');
                  }}
                  className="h-9 px-4 rounded-full text-xs font-semibold text-[#5e5e61] hover:text-[#101410]"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  className="h-9 px-5 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-xs font-semibold transition-colors"
                >
                  保存する
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="w-full h-11 px-5 rounded-full border border-[#d7e2c7] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#08482d]/50 text-left text-sm text-[#5e5e61] transition-colors"
            >
              クイックメモを入力...
            </button>
          )}
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center items-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-[#08482d]" />
        </div>
      )}

      {/* Pinned Memos */}
      {!isLoading && pinnedMemos.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-[#5e5e61] uppercase tracking-wider px-1">
            ピン留め済み
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
            {pinnedMemos.map((memo) => (
              <MemoCard
                key={memo.id}
                memo={memo}
                isEditing={editingId === memo.id}
                editTitle={editTitle}
                editContent={editContent}
                onEditTitleChange={setEditTitle}
                onEditContentChange={setEditContent}
                onSave={handleSaveEdit}
                onCancel={() => setEditingId(null)}
                onEditStart={handleEdit}
                onDelete={handleDelete}
                onTogglePin={handleTogglePin}
                onToggleCheckbox={handleToggleCheckbox}
                onContentUpdate={handleInlineContentUpdate}
              />
            ))}
          </div>
        </div>
      )}

      {/* Other Memos */}
      {!isLoading && unpinnedMemos.length > 0 && (
        <div className="space-y-3">
          {pinnedMemos.length > 0 && (
            <h2 className="text-xs font-semibold text-[#5e5e61] uppercase tracking-wider px-1">
              その他
            </h2>
          )}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
            {unpinnedMemos.map((memo) => (
              <MemoCard
                key={memo.id}
                memo={memo}
                isEditing={editingId === memo.id}
                editTitle={editTitle}
                editContent={editContent}
                onEditTitleChange={setEditTitle}
                onEditContentChange={setEditContent}
                onSave={handleSaveEdit}
                onCancel={() => setEditingId(null)}
                onEditStart={handleEdit}
                onDelete={handleDelete}
                onTogglePin={handleTogglePin}
                onToggleCheckbox={handleToggleCheckbox}
                onContentUpdate={handleInlineContentUpdate}
              />
            ))}
          </div>
        </div>
      )}

      {!isLoading && filteredMemos.length === 0 && (
        <div className="text-center py-16 rounded-[22px] bg-white dark:bg-slate-900 border border-dashed border-[#d7e2c7]">
          <h3 className="text-base font-bold text-[#101410] dark:text-slate-100 mb-1">
            {searchQuery ? 'メモが見つかりません' : 'まだメモがありません'}
          </h3>
          <p className="text-xs text-[#5e5e61]">
            {searchQuery ? '別のキーワードで検索してみてください' : '「新しいメモ」から記録を始めましょう'}
          </p>
        </div>
      )}
    </div>
  );
}
