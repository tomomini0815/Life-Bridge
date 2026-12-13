import { useEffect, useRef, useState } from 'react';
import { Bell, Check, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  getNotificationLog,
  subscribeNotificationLog,
  countUnreadNotifications,
  markNotificationLogRead,
  NotificationLogEntry,
} from '@/services/NotificationLog';
import { eventIdForTask, openProcedureTask } from '@/services/procedureDeepLink';

// In-app notification inbox behind the header bell — the part
// that makes this feel like a native app. It works with zero OS
// permission: reminders that fire while the app is open and
// pushes received while it was closed both land here with an
// unread badge, so notification text is never "a sound with no
// explanation" again. Tapping an entry opens the reminder page
// (settings + full log).

interface NotificationInboxProps {
  onNavigate: (page: string) => void;
  /** mobile = plain round icon button, desktop = bordered pill */
  variant?: 'mobile' | 'desktop';
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const time = date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `今日 ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `昨日 ${time}`;
  return `${date.toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' })} ${time}`;
}

export function NotificationInbox({ onNavigate, variant = 'mobile' }: NotificationInboxProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<NotificationLogEntry[]>([]);
  const [unread, setUnread] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const load = () => {
    getNotificationLog()
      .then((log) => {
        setEntries(log);
        setUnread(countUnreadNotifications(log));
      })
      .catch(() => {
        setEntries([]);
        setUnread(0);
      });
  };

  useEffect(() => {
    load();
    const unsubscribe = subscribeNotificationLog(load);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Close on outside tap / Escape, like a native popover.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      load();
      // Opening the inbox marks everything read, like a native
      // app. The entries stay listed; only the badge clears.
      markNotificationLogRead();
    }
  };

  const goToReminders = () => {
    setOpen(false);
    onNavigate('reminders');
  };

  // Procedure entries open the task itself; everything else
  // keeps going to the reminder page.
  const openEntry = (entry: NotificationLogEntry) => {
    const eventId = entry.eventId ?? (entry.taskId ? eventIdForTask(entry.taskId) : null);
    if (entry.taskId && eventId) {
      setOpen(false);
      openProcedureTask(eventId, entry.taskId);
    } else {
      goToReminders();
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `通知（未読${unread}件）` : '通知'}
        aria-expanded={open}
        className={cn(
          'relative flex items-center justify-center transition-colors',
          variant === 'mobile' ? 'w-10 h-10 rounded-full' : 'w-9 h-9 rounded-full border',
          open
            ? 'bg-[#08482d] border-[#08482d] text-[#f5f8ef] hover:bg-[#08482d] hover:text-[#f5f8ef]'
            : variant === 'mobile'
              ? 'hover:bg-[#dae7c7]/70 hover:text-[#08482d] text-[#101410] dark:text-slate-300'
              : 'bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800 hover:bg-[#edf3e3] text-[#08482d] dark:text-slate-200'
        )}
      >
        <Bell className={variant === 'mobile' ? 'w-5 h-5' : 'w-4 h-4'} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#b87a2b] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#f5f8ef] dark:ring-slate-950">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="通知"
          className="fixed left-2.5 right-2.5 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[380px] z-[60] rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 shadow-[0_16px_40px_rgba(8,72,45,0.16)] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-[#d7e2c7] dark:border-slate-800">
            <h2 className="text-[15px] font-bold text-[#101410] dark:text-slate-100 flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#08482d] dark:text-emerald-300" />
              通知
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="閉じる"
              className="w-8 h-8 rounded-full hover:bg-[#edf3e3] dark:hover:bg-slate-800 flex items-center justify-center text-[#5e5e61] dark:text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-[60dvh] overflow-y-auto">
            {entries.length > 0 ? (
              <ul className="divide-y divide-[#edf3e3] dark:divide-slate-800">
                {entries.slice(0, 30).map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => openEntry(entry)}
                      className="w-full text-left px-4 py-3 hover:bg-[#f5f8ef] dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <span className="flex items-center gap-2 mb-0.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap',
                            entry.status === 'shown'
                              ? 'bg-[#dae7c7] text-[#08482d] dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/40 dark:text-amber-300'
                          )}
                        >
                          {entry.status === 'shown' && <Check className="w-3 h-3" />}
                          {entry.status === 'shown' ? '表示済み' : '届きませんでした'}
                        </span>
                        <span className="text-[10px] font-semibold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
                          {entry.kind === 'procedure'
                            ? '手続き'
                            : entry.kind === 'test'
                              ? 'テスト通知'
                              : entry.kind === 'push'
                                ? 'プッシュ通知'
                                : 'サブスク'}
                        </span>
                        <span className="text-[11px] text-[#5e5e61] dark:text-slate-400 whitespace-nowrap ml-auto">
                          {formatWhen(entry.at)}
                        </span>
                      </span>
                      <span className="block text-sm font-bold text-[#101410] dark:text-slate-100 break-words">
                        {entry.title}
                      </span>
                      {entry.body && (
                        <span className="block text-xs text-[#5e5e61] dark:text-slate-400 whitespace-pre-line break-words mt-0.5">
                          {entry.body}
                        </span>
                      )}
                      {entry.status === 'failed' && entry.reason && (
                        <span className="block text-xs text-[#9a631d] dark:text-amber-300 break-words mt-1">
                          {entry.reason}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-center px-6 py-10">
                <div className="w-12 h-12 rounded-full bg-[#edf3e3] dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                  <Bell className="w-6 h-6 text-[#08482d]/50 dark:text-emerald-300/50" />
                </div>
                <p className="text-sm font-bold text-[#101410] dark:text-slate-100 mb-1">
                  まだ通知はありません
                </p>
                <p className="text-xs text-[#5e5e61] dark:text-slate-400 break-keep">
                  支払日や期限が近づくと、
                  ここにお知らせが届きます。
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={goToReminders}
            className="w-full flex items-center justify-center gap-1 px-4 py-3 border-t border-[#d7e2c7] dark:border-slate-800 bg-[#f5f8ef] dark:bg-slate-800/60 text-sm font-bold text-[#08482d] dark:text-emerald-300 hover:bg-[#edf3e3] dark:hover:bg-slate-800 transition-colors"
          >
            通知の設定・履歴を見る
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
