import { useState, useCallback, useEffect, useRef } from 'react';
import { LifeEventType } from '@/types/lifeEvent';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { DashboardHome } from '@/components/DashboardHome';
import { EventDashboard } from '@/components/EventDashboard';
import { BusinessStartup } from '@/components/BusinessStartup';
import { MemoManager } from '@/components/MemoManager';
import { BenefitSimulator } from '@/components/BenefitSimulator';
import { ReminderSettings } from '@/components/ReminderSettings';
import { NotificationInbox } from '@/components/NotificationInbox';
import { Settings } from '@/components/Settings';
import { HelpPage } from '@/components/HelpPage';
import { ReverseScheduler } from '@/components/ReverseScheduler';
import { DecisionBoard } from '@/components/DecisionBoard';
import { LifeBridgeLogo } from '@/components/ui/LifeBridgeLogo';
import { Search, ScanLine, Sparkles, UserCog, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { lifeEvents } from '@/data/lifeEvents';
import { DocumentScanner } from '@/components/DocumentScanner';
import { ChatWidget } from '@/components/ChatWidget';
import { UserContext } from '@/services/AiConciergeService';
import { toast } from 'sonner';
import { SearchService, SearchResult } from '@/services/SearchService';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

import { useAuth } from '@/contexts/AuthContext';
import { subscriptionService } from '@/services/SubscriptionService';
import { notificationService } from '@/services/NotificationService';
import { syncPushSubscription } from '@/services/PushService';
import {
  procedureReminderService,
  TASK_COMPLETION_CHANGED_EVENT,
  TaskCompletionDetail,
} from '@/services/ProcedureReminderService';
import { profileService } from '@/services/ProfileService';
import { userStateService } from '@/services/UserStateService';
import {
  OPEN_TASK_EVENT,
  OpenTaskDetail,
  eventIdForTask,
} from '@/services/procedureDeepLink';


// ---- cross-device sync helpers (user_state) ----
type TaskMap = Record<string, string[]>;

const parseTaskMap = (raw: string | null): TaskMap => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const parseStringArray = (raw: string | null): string[] | null => {
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const asTaskMap = (value: unknown): TaskMap | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as TaskMap)
    : null;

const asStringArray = (value: unknown): string[] | null =>
  Array.isArray(value) ? (value as string[]) : null;

// Union per event so a check made on either device is kept.
const unionTaskMaps = (a: TaskMap, b: TaskMap): TaskMap => {
  const merged: TaskMap = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    merged[key] = Array.from(new Set([...(a[key] ?? []), ...(b[key] ?? [])]));
  }
  return merged;
};

export function DashboardLayout() {
  const { user } = useAuth();
  const [activeEvent, setActiveEvent] = useState<LifeEventType | null>(null);
  const [activePage, setActivePage] = useState<string | null>(null);
  // Task to scroll to + highlight after a procedure-notification
  // deep link; cleared after a few seconds so it fades out.
  const [highlightTaskId, setHighlightTaskId] = useState<string | null>(null);
  const [userName, setUserName] = useState('ゲスト');
  const [profile, setProfile] = useState<any>(null);
  const [completedTasks, setCompletedTasks] = useState<Record<string, string[]>>({
    marriage: [],
    birth: [],
    job: [],
    startup: [],
    moving: [],
    care: [],
  });
  const [userUrgentTasks, setUserUrgentTasks] = useState<Record<string, string[]>>({
    marriage: [],
    birth: [],
    job: [],
    startup: [],
    moving: [],
    care: [],
  });
  const [priorityEvents, setPriorityEvents] = useState<string[]>([]);
  // Events hidden from the home screen via the eye button on
  // the event detail header. The sidebar menu still opens them.
  const [hiddenEvents, setHiddenEvents] = useState<string[]>([]);
  // Cross-device sync guards: don't persist before the local
  // load ran, and don't push to the server before the initial
  // server merge finished (an empty state must never overwrite
  // another device's checks).
  const localLoadedForRef = useRef<string | null>(null);
  const syncReadyForRef = useRef<string | null>(null);
  const [showGlobalScanner, setShowGlobalScanner] = useState(false);
  const [isScannerMinimized, setIsScannerMinimized] = useState(false);

  // Search State
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Sync user ID with ProfileService and load completed tasks
  useEffect(() => {
    profileService.setUserId(user?.id || null);
    // Start the reminder engine for every dashboard session:
    // loading subscriptions (re)schedules their reminders and
    // importing NotificationService starts its periodic check.
    // Previously both only happened when the user opened the
    // subscription/reminder screen, so notifications silently
    // never fired in other sessions.
    void notificationService;
    // Mirror reminder settings to the server on every session:
    // the background push sender only reaches users who have a
    // settings row, and previously that row was only written
    // when the user changed a setting on the reminder screen.
    notificationService.syncSettingsToServer();
    subscriptionService.setUser(user?.id || null);
    // Procedure （手続き） reminders: (re)compute from anchor dates
    // + completion state every session.
    procedureReminderService.setUser(user?.id || null);
    // If notifications are permitted and reminders are on, make
    // sure this device has a Web Push subscription registered
    // so reminders also arrive while the app is closed.
    syncPushSubscription(notificationService.getSettings().enabled);

    const initialProfile = profileService.getProfile();
    setUserName(initialProfile.name || 'ゲスト');
    setProfile(initialProfile);

    const unsubscribeProfile = profileService.subscribe((updatedProfile) => {
      setUserName(updatedProfile.name || 'ゲスト');
      setProfile(updatedProfile);
    });

    // Load completed tasks etc. from localStorage first (fast
    // paint, works offline), then merge with the server copy so
    // checks made on another device show up here. Once per user:
    // re-running on auth-object refreshes could resurrect a
    // just-unchecked task from the not-yet-flushed server copy.
    if (user?.id && localLoadedForRef.current !== user.id) {
      const uid = user.id;
      const completedKey = `lifebridge_completed_tasks_${uid}`;
      const urgentKey = `lifebridge_urgent_tasks_${uid}`;
      const priorityEvtsKey = `lifebridge_priority_events_${uid}`;
      const hiddenEvtsKey = `lifebridge_hidden_events_${uid}`;

      const localCompleted = parseTaskMap(localStorage.getItem(completedKey));
      const localUrgent = parseTaskMap(localStorage.getItem(urgentKey));
      const localPriority = parseStringArray(localStorage.getItem(priorityEvtsKey));
      const localHidden = parseStringArray(localStorage.getItem(hiddenEvtsKey));

      setCompletedTasks(localCompleted);
      setUserUrgentTasks(localUrgent);
      setPriorityEvents(localPriority ?? []);
      setHiddenEvents(localHidden ?? []);
      localLoadedForRef.current = uid;
      syncReadyForRef.current = null;

      userStateService.setUser(uid);
      void userStateService.load().then((server) => {
        // Re-read local values: the user may have toggled
        // something while the fetch was in flight (the persist
        // effect keeps localStorage current).
        const curCompleted = parseTaskMap(localStorage.getItem(completedKey));
        const curUrgent = parseTaskMap(localStorage.getItem(urgentKey));
        const curPriority = parseStringArray(localStorage.getItem(priorityEvtsKey));
        const curHidden = parseStringArray(localStorage.getItem(hiddenEvtsKey));

        const serverCompleted = asTaskMap(server?.completedTasks);
        const serverUrgent = asTaskMap(server?.userUrgentTasks);
        const serverPriority = asStringArray(server?.priorityEvents);
        const serverHidden = asStringArray(server?.hiddenEvents);

        const mergedCompleted = serverCompleted
          ? unionTaskMaps(curCompleted, serverCompleted)
          : curCompleted;
        const mergedUrgent = serverUrgent
          ? unionTaskMaps(curUrgent, serverUrgent)
          : curUrgent;
        // Priority/hidden: server wins when it has a value,
        // unless this device changed it during the load.
        const priorityChangedDuringLoad =
          JSON.stringify(curPriority) !== JSON.stringify(localPriority);
        const hiddenChangedDuringLoad =
          JSON.stringify(curHidden) !== JSON.stringify(localHidden);
        const mergedPriority =
          serverPriority && !priorityChangedDuringLoad
            ? serverPriority
            : curPriority ?? [];
        const mergedHidden =
          serverHidden && !hiddenChangedDuringLoad
            ? serverHidden
            : curHidden ?? [];

        setCompletedTasks(mergedCompleted);
        setUserUrgentTasks(mergedUrgent);
        setPriorityEvents(mergedPriority);
        setHiddenEvents(mergedHidden);
        syncReadyForRef.current = uid;
        // Upload the merged result (also seeds the server from
        // this device's local data on first sync). No-ops when
        // the user_state table does not exist yet.
        userStateService.patch({
          completedTasks: mergedCompleted,
          userUrgentTasks: mergedUrgent,
          priorityEvents: mergedPriority,
          hiddenEvents: mergedHidden,
        });
      });
    }

    return () => {
      unsubscribeProfile();
    };
  }, [user]);

  // Persist completed tasks and urgent tasks when they change:
  // localStorage immediately, server via debounced sync once the
  // initial merge for this user has finished.
  useEffect(() => {
    if (user?.id && localLoadedForRef.current === user.id) {
      localStorage.setItem(`lifebridge_completed_tasks_${user.id}`, JSON.stringify(completedTasks));
      localStorage.setItem(`lifebridge_urgent_tasks_${user.id}`, JSON.stringify(userUrgentTasks));
      localStorage.setItem(`lifebridge_priority_events_${user.id}`, JSON.stringify(priorityEvents));
      localStorage.setItem(`lifebridge_hidden_events_${user.id}`, JSON.stringify(hiddenEvents));
      if (syncReadyForRef.current === user.id) {
        userStateService.patch({
          completedTasks,
          userUrgentTasks,
          priorityEvents,
          hiddenEvents,
        });
      }
      // Completing a procedure cancels its reminders (and
      // un-completing brings them back).
      procedureReminderService.sync();
    }
  }, [completedTasks, userUrgentTasks, priorityEvents, hiddenEvents, user]);

  // Scroll to top when navigating between events or pages
  // (not on a deep link — the task scrolls itself into view).
  useEffect(() => {
    if (highlightTaskId) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEvent, activePage]);

  const handleSelectEvent = useCallback((eventId: LifeEventType | null) => {
    setActiveEvent(eventId);
    setActivePage(null); // Clear page when selecting event
  }, []);

  // Procedure deep link: open the task's event checklist with
  // the task highlighted. Arrives either as an in-app event
  // (bell inbox / log / deadline list / toast) or as URL params
  // when a closed-app push notification is tapped.
  const openTask = useCallback((eventId: LifeEventType | null, taskId: string) => {
    const resolved = eventId ?? eventIdForTask(taskId);
    if (!resolved) return;
    setActivePage(null);
    setActiveEvent(resolved);
    setHighlightTaskId(taskId);
  }, []);

  useEffect(() => {
    const onOpenTask = (e: Event) => {
      const detail = (e as CustomEvent<OpenTaskDetail>).detail;
      if (detail?.taskId) openTask(detail.eventId ?? null, detail.taskId);
    };
    window.addEventListener(OPEN_TASK_EVENT, onOpenTask);
    return () => window.removeEventListener(OPEN_TASK_EVENT, onOpenTask);
  }, [openTask]);

  useEffect(() => {
    let search = window.location.search;
    if (!new URLSearchParams(search).get('task')) {
      try {
        search = sessionStorage.getItem('lifebridge_pending_task_link') ?? '';
        sessionStorage.removeItem('lifebridge_pending_task_link');
      } catch { /* ignore */ }
    }
    const params = new URLSearchParams(search);
    const taskId = params.get('task');
    if (!taskId) return;
    const eventParam = params.get('event') as LifeEventType | null;
    openTask(
      eventParam && lifeEvents.some((e) => e.id === eventParam) ? eventParam : null,
      taskId
    );
    // Drop the params so a reload doesn't re-highlight.
    window.history.replaceState(null, '', window.location.pathname);
    // Mount only: params are consumed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!highlightTaskId) return;
    const timer = window.setTimeout(() => setHighlightTaskId(null), 6000);
    return () => window.clearTimeout(timer);
  }, [highlightTaskId]);

  const handleSelectPage = useCallback((page: string) => {
    setActivePage(page);
    setActiveEvent(null); // Clear event when selecting page
  }, []);

  const handleToggleTask = useCallback((eventId: LifeEventType, taskId: string) => {
    setCompletedTasks(prev => {
      const eventTasks = prev[eventId] || [];
      const isCompleted = eventTasks.includes(taskId);

      return {
        ...prev,
        [eventId]: isCompleted
          ? eventTasks.filter(id => id !== taskId)
          : [...eventTasks, taskId]
      };
    });
  }, []);

  // 「完了にする」 on an overdue deadline row flips completion
  // outside the checklist; mirror it into state so progress
  // counts update (the persist effect then saves + re-syncs).
  useEffect(() => {
    const onCompletionChanged = (e: Event) => {
      const detail = (e as CustomEvent<TaskCompletionDetail>).detail;
      if (!detail?.taskId) return;
      setCompletedTasks(prev => {
        const eventTasks = prev[detail.eventId] || [];
        const has = eventTasks.includes(detail.taskId);
        if (detail.completed === has) return prev;
        return {
          ...prev,
          [detail.eventId]: detail.completed
            ? [...eventTasks, detail.taskId]
            : eventTasks.filter(id => id !== detail.taskId),
        };
      });
    };
    window.addEventListener(TASK_COMPLETION_CHANGED_EVENT, onCompletionChanged);
    return () =>
      window.removeEventListener(
        TASK_COMPLETION_CHANGED_EVENT,
        onCompletionChanged
      );
  }, []);

  // Bulk complete/uncomplete (すべて完了にする). The completedTasks
  // effect above persists and re-syncs procedure reminders, so
  // completed procedures stop reminding and un-completed revive.
  const handleBulkSetCompleted = useCallback(
    (eventId: LifeEventType, taskIds: string[], completed: boolean) => {
      setCompletedTasks(prev => {
        const eventTasks = prev[eventId] || [];
        return {
          ...prev,
          [eventId]: completed
            ? Array.from(new Set([...eventTasks, ...taskIds]))
            : eventTasks.filter(id => !taskIds.includes(id)),
        };
      });
    },
    []
  );

  const handleToggleUrgentTask = useCallback((eventId: LifeEventType, taskId: string) => {
    setUserUrgentTasks(prev => {
      const eventTasks = prev[eventId] || [];
      const isUrgent = eventTasks.includes(taskId);

      return {
        ...prev,
        [eventId]: isUrgent
          ? eventTasks.filter(id => id !== taskId)
          : [...eventTasks, taskId]
      };
    });
  }, []);

  const handleTogglePriorityEvent = useCallback((eventId: string) => {
    setPriorityEvents(prev =>
      prev.includes(eventId) ? prev.filter(id => id !== eventId) : [...prev, eventId]
    );
  }, []);

  // Hide/show an event on the home screen. No confirmation:
  // the toast's 元に戻す flips it straight back.
  const handleToggleHiddenEvent = useCallback(
    (eventId: string, eventTitle: string) => {
      const hiding = !hiddenEvents.includes(eventId);
      setHiddenEvents(prev =>
        hiding ? [...prev, eventId] : prev.filter(id => id !== eventId)
      );
      toast(
        hiding
          ? `「${eventTitle}」をホームから非表示にしました`
          : `「${eventTitle}」をホームに表示しました`,
        {
          description: hiding
            ? 'メニューからは今まで通り開けます。'
            : undefined,
          action: {
            label: '元に戻す',
            onClick: () =>
              setHiddenEvents(current =>
                hiding
                  ? current.filter(id => id !== eventId)
                  : Array.from(new Set([...current, eventId]))
              ),
          },
        }
      );
    },
    [hiddenEvents]
  );

  const handleGlobalScanComplete = (data: any) => {
    toast.success("スキャン完了！", {
      description: "新しいドキュメントをマイボックスに保存しました",
      icon: <Sparkles className="w-5 h-5 text-amber-400" />,
    });
  };

  const selectedEvent = activeEvent ? lifeEvents.find(e => e.id === activeEvent) : null;

  // Render current page content
  const renderContent = () => {
    if (activePage === 'memo') {
      return <MemoManager />;
    }
    if (activePage === 'simulator') {
      return <BenefitSimulator />;
    }
    if (activePage === 'reminders') {
      return <ReminderSettings />;
    }
    if (activePage === 'settings') {
      return <Settings />;
    }
    if (activePage === 'help') {
      return <HelpPage />;
    }
    if (activePage === 'scheduler') {
      return <ReverseScheduler />;
    }
    if (activePage === 'decision') {
      return <DecisionBoard />;
    }
    if (selectedEvent) {
      // Use BusinessStartup component for startup event
      if (selectedEvent.id === 'startup') {
        return (
          <BusinessStartup
            event={selectedEvent}
            completedTaskIds={completedTasks[selectedEvent.id] || []}
            userUrgentTaskIds={userUrgentTasks[selectedEvent.id] || []}
            isPriorityEvent={priorityEvents.includes(selectedEvent.id)}
            isHiddenEvent={hiddenEvents.includes(selectedEvent.id)}
            onToggleTask={(taskId) => handleToggleTask(selectedEvent.id, taskId)}
            onBulkSetCompleted={(taskIds, completed) => handleBulkSetCompleted(selectedEvent.id, taskIds, completed)}
            onToggleUrgentTask={(taskId) => handleToggleUrgentTask(selectedEvent.id, taskId)}
            onTogglePriorityEvent={() => handleTogglePriorityEvent(selectedEvent.id)}
            onToggleHiddenEvent={() => handleToggleHiddenEvent(selectedEvent.id, selectedEvent.title)}
            highlightTaskId={highlightTaskId}
          />
        );
      }
      // Use regular EventDashboard for other events.
      // Keyed by event so tab/filter state (e.g. 購入/売却,
      // 死亡直後/相続) never leaks into another event's list.
      return (
        <EventDashboard
          key={selectedEvent.id}
          event={selectedEvent}
          completedTaskIds={completedTasks[selectedEvent.id] || []}
          userUrgentTaskIds={userUrgentTasks[selectedEvent.id] || []}
          isPriorityEvent={priorityEvents.includes(selectedEvent.id)}
          isHiddenEvent={hiddenEvents.includes(selectedEvent.id)}
          onToggleTask={(taskId) => handleToggleTask(selectedEvent.id, taskId)}
            onBulkSetCompleted={(taskIds, completed) => handleBulkSetCompleted(selectedEvent.id, taskIds, completed)}
          onToggleUrgentTask={(taskId) => handleToggleUrgentTask(selectedEvent.id, taskId)}
          onTogglePriorityEvent={() => handleTogglePriorityEvent(selectedEvent.id)}
          onToggleHiddenEvent={() => handleToggleHiddenEvent(selectedEvent.id, selectedEvent.title)}
          highlightTaskId={highlightTaskId}
        />
      );
    }
    return (
      <DashboardHome
        onSelectEvent={handleSelectEvent}
        onNavigate={handleSelectPage}
        completedTasks={completedTasks}
        userUrgentTasks={userUrgentTasks}
        priorityEvents={priorityEvents}
        hiddenEvents={hiddenEvents}
      />
    );
  };

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full bg-[#f5f8ef] dark:bg-slate-950 transition-colors duration-300">
        <AppSidebar
          activeEvent={activeEvent}
          onSelectEvent={handleSelectEvent}
          onSelectPage={handleSelectPage}
          activePage={activePage || undefined}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-[#f5f8ef] dark:bg-slate-950 text-[#101410] dark:text-slate-100">
          {/* Top Header - Soft Mint Studio (Slim) */}
          <header className="fixed md:sticky top-0 left-0 right-0 z-50 h-14 shrink-0 border-b border-[#d7e2c7] dark:border-slate-800 bg-[#f5f8ef]/92 dark:bg-slate-950/92 backdrop-blur-md transition-colors duration-300">
            <div className="h-full px-3 md:px-5 flex items-center justify-between gap-2">
              {/* Left: Site Name (Mobile) / Sidebar Trigger + Greeting (Desktop) */}
              <div className="flex items-center gap-2 flex-1">
                {/* Mobile: Site Name */}
                <button
                  className="md:hidden flex items-center gap-2 hover:opacity-80 transition-opacity"
                  onClick={() => handleSelectEvent(null)}
                >
                  <LifeBridgeLogo className="w-8 h-8" />
                  <span className="font-bold text-lg tracking-[-0.02em] text-[#08482d] dark:text-emerald-300">
                    LifeBridge
                  </span>
                </button>

                {/* Desktop: Sidebar Trigger + Greeting */}
                <div className="hidden md:flex items-center gap-3 flex-1">
                  <SidebarTrigger className="-ml-2 bg-white dark:bg-zinc-800 hover:bg-[#edf3e3] dark:hover:bg-zinc-700 border border-[#d7e2c7] dark:border-zinc-700 rounded-xl w-9 h-9 [&_svg]:w-6 [&_svg]:h-6 [&_svg]:text-[#08482d] dark:[&_svg]:text-slate-300" />
                  <Separator orientation="vertical" className="h-4 bg-[#d7e2c7] dark:bg-slate-800" />
                  {activeEvent === null && activePage === null && (
                    <div className="flex items-center gap-3 animate-fade-in select-none">
                      <div className="flex flex-col">
                        <h1 className="whitespace-nowrap text-[15px] font-bold text-[#101410] dark:text-slate-100 leading-tight tracking-[-0.015em]">
                          こんにちは、{userName}さん
                        </h1>
                        <p className="text-xs text-[#5e5e61] dark:text-slate-400 hidden lg:block leading-none mt-0.5">
                          人生の転機に必要な手続きと給付金を、ひと目で整理します。
                        </p>
                      </div>
                      {(!profile || !profile.name || profile.name === 'ゲスト') && (
                        <button
                          onClick={() => handleSelectPage('settings')}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f6ecd8] dark:bg-amber-950/50 border border-[#e7d5b0] dark:border-amber-900/40 text-xs font-semibold text-[#9a631d] dark:text-amber-300 hover:bg-[#efe1c2] transition-colors shrink-0 cursor-pointer"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#b87a2b] dark:bg-amber-400" />
                          プロフィールを完成させましょう
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Hamburger Menu + Icons (Mobile) / Action Buttons + Search (Desktop) */}
              <div className="flex items-center gap-2">
                {/* Mobile: Notification + Account + Hamburger Menu */}
                <div className="md:hidden flex items-center gap-1.5">
                  <NotificationInbox onNavigate={handleSelectPage} variant="mobile" />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="hover:bg-[#dae7c7]/70 hover:text-[#08482d] transition-colors rounded-full w-10 h-10 [&_svg]:w-6 [&_svg]:h-6 text-[#101410] dark:text-slate-300"
                    onClick={() => handleSelectPage('settings')}
                  >
                    <UserCog />
                  </Button>
                  <SidebarTrigger className="w-10 h-10 p-0 flex items-center justify-center text-[#08482d] hover:bg-[#dae7c7]/60 rounded-xl transition-colors [&_svg]:w-6 [&_svg]:h-6" />
                </div>

                {/* Desktop: Action Buttons & Search */}
                <div className="hidden md:flex items-center gap-2.5">
                  {/* Search Bar */}
                  <div className="relative w-72 group md:max-lg:w-44">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5e5e61] group-focus-within:text-[#08482d] transition-colors" />
                    <Input
                      placeholder="手続き・給付金・ページを検索..."
                      className="pl-10 h-9 w-full rounded-full bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800 focus:border-[#08482d] focus:ring-[#08482d]/15 transition-all duration-200 text-sm text-[#101410] dark:text-slate-100 placeholder:text-[#5e5e61]"
                      onChange={(e) => {
                        const query = e.target.value;
                        if (query.length > 0) {
                          const results = SearchService.getInstance().search(query);
                          setSearchResults(results);
                          setIsSearchOpen(true);
                        } else {
                          setSearchResults([]);
                          setIsSearchOpen(false);
                        }
                      }}
                      onFocus={() => {
                        if (searchResults.length > 0) setIsSearchOpen(true);
                      }}
                      onBlur={() => {
                        setTimeout(() => setIsSearchOpen(false), 200);
                      }}
                    />

                    {/* Search Results Dropdown */}
                    {isSearchOpen && searchResults.length > 0 && (
                      <div className="absolute top-11 right-0 w-80 bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 rounded-2xl shadow-lg overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-200">
                        <div className="max-h-[60vh] overflow-y-auto py-2">
                          {searchResults.map((result) => (
                            <button
                              key={`${result.type}-${result.id}`}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#f5f8ef] dark:hover:bg-slate-800 transition-colors flex items-start gap-3 group/item"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                
                                if (result.type === 'page' && result.path) {
                                  handleSelectPage(result.path);
                                } else if (result.type === 'event' && result.eventId) {
                                  handleSelectEvent(result.eventId);
                                } else if (result.type === 'task' && result.eventId) {
                                  handleSelectEvent(result.eventId);
                                }
                                setIsSearchOpen(false);
                              }}
                            >
                              <div className="mt-0.5 shrink-0 w-7 h-7 rounded-full bg-[#edf3e3] text-[#08482d] flex items-center justify-center">
                                <Search className="w-3.5 h-3.5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-semibold text-[#101410] dark:text-slate-100 group-hover/item:text-[#08482d] transition-colors truncate">
                                  {result.title}
                                </div>
                                <div className="text-[10px] text-[#5e5e61] dark:text-slate-400 truncate">
                                  {result.description}
                                </div>
                                <div className="mt-1 flex items-center gap-1.5">
                                  <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold bg-[#edf3e3] text-[#08482d] dark:bg-slate-800 dark:text-emerald-300">
                                    {result.type === 'event' ? 'ライフイベント' :
                                      result.type === 'task' ? 'タスク' : 'ページ'}
                                  </span>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <NotificationInbox onNavigate={handleSelectPage} variant="desktop" />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 hover:bg-[#edf3e3] text-[#08482d] dark:text-slate-200 transition-colors rounded-full w-9 h-9 [&_svg]:w-5 [&_svg]:h-5"
                    onClick={() => handleSelectPage('settings')}
                  >
                    <UserCog />
                  </Button>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content (Mobile-tight & slim) */}
          <main className="px-2.5 pt-16 pb-6 md:p-4 md:pt-4 max-w-[1440px] mx-auto w-full">
            {renderContent()}
          </main>

          {/* Global Magic Scan FAB - Temporarily Disabled */}
          {false && (
            <div className={cn(
              "fixed z-40 animate-fade-in transition-all duration-300",
              isScannerMinimized ? "bottom-24 right-4 md:right-6" : "bottom-24 right-4 md:right-6"
            )}>
              <div className="relative">
                {!isScannerMinimized && (
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsScannerMinimized(true);
                    }}
                    size="icon"
                    className="absolute -top-1 -left-1 z-50 h-6 w-6 rounded-full bg-slate-500 hover:bg-slate-600 text-white shadow-md border border-white"
                  >
                    <Minus className="w-3 h-3" />
                  </Button>
                )}

                <Button
                  onClick={() => setShowGlobalScanner(true)}
                  className={cn(
                    "rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center group border border-white/10",
                    isScannerMinimized
                      ? "h-10 w-10 hover:scale-110"
                      : "h-14 w-14 hover:scale-105"
                  )}
                >
                  <ScanLine className={cn("transition-all", isScannerMinimized ? "w-5 h-5" : "w-6 h-6")} />
                  {!isScannerMinimized && (
                    <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-xs font-medium text-muted-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity bg-background/90 px-2 py-1 rounded-md shadow-sm pointer-events-none border border-border/50">
                      Magic Scan
                    </span>
                  )}
                </Button>
              </div>
            </div>
          )}

          {false && (
            <DocumentScanner
              isOpen={showGlobalScanner}
              onClose={() => setShowGlobalScanner(false)}
              onScanComplete={handleGlobalScanComplete}
            />
          )}
        </div>
      </div>

      <ChatWidget
        currentContext={
          activeEvent ||
          (activePage === 'memo' ? 'memo' :
            activePage === 'reminders' ? 'subscription' :
              activePage === 'simulator' ? 'simulator' :
                activePage === 'settings' ? 'settings' :
                  'general') as UserContext
        }
        onSelectEvent={handleSelectEvent}
      />
    </SidebarProvider>
  );
}

