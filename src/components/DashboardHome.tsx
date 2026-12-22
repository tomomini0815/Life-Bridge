import { lifeEvents } from '@/data/lifeEvents';
import { LifeEventType } from '@/types/lifeEvent';
import { ProgressRing } from './ProgressRing';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Scale,
  StickyNote,
  Wrench,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { LifeTimeline } from './LifeTimeline';
import { recommendationService, RecommendationItem } from '@/services/RecommendationService';
import { openProcedureTask } from '@/services/procedureDeepLink';
import { profileService } from '@/services/ProfileService';
import { useAuth } from '@/contexts/AuthContext';
import { NotificationPrompt } from './NotificationPrompt';
import { HeadingBar, WeeklyProcedureDeadlines } from './ProcedureDeadlines';

interface DashboardHomeProps {
  onSelectEvent: (eventId: LifeEventType) => void;
  onNavigate: (page: string) => void;
  completedTasks: Record<string, string[]>;
  userUrgentTasks: Record<string, string[]>;
  priorityEvents: string[];
  /** Events hidden from home via the detail-header eye button. */
  hiddenEvents?: string[];
}

// 起業イベントの補助金・助成金タスク。benefitAmount は上限額や
// 例示額で、審査・採択が前提のため、ホームのチェック済み給付金には
// 含めない（チェック1つで上限額がそのまま加算されてしまう）。
const SUBSIDY_TASK_IDS = new Set([
  'startup-13', // 小規模事業者持続化補助金
  'startup-14', // デジタル化・AI導入補助金
  'startup-15', // ものづくり補助金
  'startup-16', // 小規模事業者持続化補助金(創業型)
  'startup-17', // 中小企業新事業進出補助金
  'startup-18', // キャリアアップ助成金
  'startup-19', // 創業助成金(東京都)
  'startup-20', // 人材開発支援助成金
]);

const eventImageMap: Record<string, string> = {
  marriage: '/assets/images/marriage.png',
  birth: '/assets/images/birth.png',
  moving: '/assets/images/moving.png',
  job: '/assets/images/job.png',
  startup: '/assets/images/startup.png',
  homePurchase: '/assets/images/home_purchase_v2.png',
  care: '/assets/images/care_jp.png',
  divorce: '/assets/images/divorce_v2.png',
  inheritance: '/assets/images/inheritance_v2.png',
  exam: '/assets/images/exam.jpg',
  finance: '/assets/images/finance.jpg',
};

// The expanded card already shows rec.description in full, so
// the 概要 block must not repeat it (subsidy recommendations
// historically carried the same text in both places). Returns
// the overview text to show, or null when it adds nothing.
function detailOverview(rec: RecommendationItem): string | null {
  const detail = rec.details?.description?.trim();
  if (!detail) return null;
  const body = rec.description.trim();
  if (!body) return detail;
  if (detail === body || body.includes(detail)) return null;
  if (detail.includes(body)) {
    const rest = detail.replace(body, '').trim();
    return rest || null;
  }
  return detail;
}

export function DashboardHome({
  onSelectEvent,
  onNavigate,
  completedTasks,
  userUrgentTasks,
  priorityEvents,
  hiddenEvents = [],
}: DashboardHomeProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline'>('overview');
  const [profile, setProfile] = useState<any>(null);
  // Each recommendation card expands independently (like the
  // event-page task cards): opening one never closes another.
  const [expandedRecIds, setExpandedRecIds] = useState<Set<string>>(new Set());
  const toggleRecExpanded = (id: string) =>
    setExpandedRecIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const [showAllRecommendations, setShowAllRecommendations] = useState(false);
  const [showAllUrgentTasks, setShowAllUrgentTasks] = useState(false);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [menuVisibility, setMenuVisibility] = useState<Record<string, boolean>>({});
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toolsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [toolsOpen]);

  // Tool destinations (same set as the sidebar's tool menu),
  // memo first per Era's direction.
  const toolItems = [
    { title: 'メモ帳', icon: StickyNote, id: 'memo', settingsKey: 'memos' },
    { title: 'サブスク管理', icon: Bell, id: 'reminders', settingsKey: 'reminders' },
    { title: '給付金試算', icon: Calculator, id: 'simulator', settingsKey: 'benefits' },
    { title: '逆算スケジュール', icon: Calendar, id: 'scheduler', settingsKey: 'scheduler' },
    { title: '迷った時のA/B比較分析', icon: Scale, id: 'decision', settingsKey: 'decision' },
  ].filter((item) => menuVisibility[item.settingsKey] !== false);

  useEffect(() => {
    const fetchRecommendations = (currentProfile: any) => {
      const recs = recommendationService.getRecommendations(currentProfile);
      setRecommendations(recs);
    };

    const initialProfile = profileService.getProfile();
    setProfile(initialProfile);
    fetchRecommendations(initialProfile);

    const unsubscribe = profileService.subscribe((updatedProfile) => {
      setProfile(updatedProfile);
      fetchRecommendations(updatedProfile);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const current = profileService.getProfile();
    setMenuVisibility(current.settings || {});

    const unsubscribe = profileService.subscribe((updatedProfile) => {
      if (updatedProfile.settings) {
        setMenuVisibility(updatedProfile.settings);
      }
    });

    return unsubscribe;
  }, [user]);

  const visibleLifeEvents = lifeEvents.filter((event) => menuVisibility[event.id] !== false);

  // Tapping a recommendation goes to the actual checklist task
  // (scroll + highlight) whenever one is mapped; the simulator
  // and external official sites are only fallbacks for items
  // with no in-app task.
  const openRecommendation = (rec: RecommendationItem) => {
    if (rec.eventId && rec.taskId) {
      openProcedureTask(rec.eventId, rec.taskId);
    } else if (rec.eventId) {
      onSelectEvent(rec.eventId as LifeEventType);
    } else if (rec.link === '/settings') {
      onNavigate('settings');
    } else if (rec.link?.includes('benefits')) {
      onNavigate('simulator');
    } else if (rec.link?.includes('startup')) {
      onSelectEvent('startup' as LifeEventType);
    } else if (rec.link) {
      window.open(rec.link, '_blank');
    }
  };

  const visibleRecommendations = recommendations.filter((rec) => {
    if (rec.category && menuVisibility[rec.category] === false) return false;
    // Hidden events stay off the home screen entirely.
    if (rec.eventId && hiddenEvents.includes(rec.eventId)) return false;
    if (rec.category && hiddenEvents.includes(rec.category)) return false;
    // A recommendation whose checklist task is already done
    // should not stay on the home screen.
    if (
      rec.eventId &&
      rec.taskId &&
      (completedTasks[rec.eventId] || []).includes(rec.taskId)
    ) {
      return false;
    }
    return true;
  });

  const allEvents = visibleLifeEvents.map((event) => {
    const completed = completedTasks[event.id] || [];
    const total = event.tasks.length;
    // Count only ids that still exist in the catalog, so stale
    // ids can never push an event past 100%.
    const completedCount = event.tasks.filter((t) =>
      completed.includes(t.id)
    ).length;
    const progress = total > 0 ? (completedCount / total) * 100 : 0;
    // benefitAmount は制度ごとの例示額（年額・月額・一時金が混在）
    // で実受給額ではない。補助金・助成金の上限額は合算から外す。
    const totalBenefits = event.tasks
      .filter((t) => t.benefitAmount && !SUBSIDY_TASK_IDS.has(t.id))
      .reduce((sum, t) => sum + (t.benefitAmount || 0), 0);
    const claimedBenefitTasks = event.tasks.filter(
      (t) =>
        completed.includes(t.id) &&
        t.benefitAmount &&
        !SUBSIDY_TASK_IDS.has(t.id)
    );
    const claimedBenefits = claimedBenefitTasks.reduce(
      (sum, t) => sum + (t.benefitAmount || 0),
      0
    );

    let urgentTasks = event.tasks.filter(
      (t) =>
        !completed.includes(t.id) &&
        (t.priority === 'high' || (userUrgentTasks[event.id] || []).includes(t.id))
    );

    if (!priorityEvents.includes(event.id)) {
      urgentTasks = [];
    }

    return {
      ...event,
      completed: completedCount,
      total,
      progress,
      isComplete: total > 0 && completedCount === total,
      totalBenefits,
      claimedBenefits,
      claimedBenefitCount: claimedBenefitTasks.length,
      urgentTasks,
    };
  });

  // The progress grid shows every event, including fully completed ones
  // (Era: すべて完了したイベントもライフイベント別進捗には表示する),
  // except events the user hid with the detail-header eye button.
  const progressEvents = allEvents.filter((e) => !hiddenEvents.includes(e.id));
  // 次の一手, however, only ever points at an incomplete,
  // non-hidden event.
  const incompleteEvents = allEvents.filter(
    (e) => !e.isComplete && !hiddenEvents.includes(e.id)
  );

  const totalCompleted = allEvents.reduce((sum, e) => sum + e.completed, 0);
  const totalTasks = allEvents.reduce((sum, e) => sum + e.total, 0);
  const overallProgress = totalTasks > 0 ? (totalCompleted / totalTasks) * 100 : 0;
  const totalClaimedBenefits = allEvents.reduce((sum, e) => sum + e.claimedBenefits, 0);
  const totalUncheckedBenefits = allEvents.reduce(
    (sum, e) => sum + (e.totalBenefits - e.claimedBenefits),
    0
  );
  const allUrgentTasks = allEvents
    .filter((e) => !hiddenEvents.includes(e.id))
    .flatMap((e) =>
      e.urgentTasks.map((t) => ({ ...t, eventId: e.id, eventTitle: e.title }))
    );

  // Next Best Action recommendation for frictionless UX
  const nextRecommendedEvent =
    incompleteEvents.find((e) => e.completed > 0) ||
    incompleteEvents.find((e) => priorityEvents.includes(e.id)) ||
    incompleteEvents[0];

  return (
    <div className="space-y-4 animate-fade-in max-w-none mx-auto pb-6">
      {/*
        Top controls hierarchy (same system as the event pages):
        content switch = underline tabs, quick actions = sub pills.
      */}
      <div className="flex flex-row items-end justify-between gap-2">
        <div
          role="tablist"
          aria-label="表示切替"
          className="flex items-stretch border-b border-[#d7e2c7] dark:border-slate-800 flex-1 min-w-0 sm:flex-none"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={cn(
              'relative flex-1 sm:flex-none sm:px-6 h-11 text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap transition-colors',
              activeTab === 'overview'
                ? 'text-[#08482d] dark:text-emerald-300'
                : 'text-[#8a9186] hover:text-[#101410] dark:hover:text-slate-100'
            )}
          >
            ダッシュボード
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0 right-0 -bottom-px h-[2.5px] rounded-full bg-[#08482d] dark:bg-emerald-400 transition-opacity',
                activeTab === 'overview' ? 'opacity-100' : 'opacity-0'
              )}
            />
          </button>

          {menuVisibility['timeline'] !== false && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'timeline'}
              onClick={() => setActiveTab('timeline')}
              className={cn(
                'relative flex-1 sm:flex-none sm:px-6 h-11 text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap transition-colors',
                activeTab === 'timeline'
                  ? 'text-[#08482d] dark:text-emerald-300'
                  : 'text-[#8a9186] hover:text-[#101410] dark:hover:text-slate-100'
              )}
            >
              人生のタイムライン
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-0 right-0 -bottom-px h-[2.5px] rounded-full bg-[#08482d] dark:bg-emerald-400 transition-opacity',
                  activeTab === 'timeline' ? 'opacity-100' : 'opacity-0'
                )}
              />
            </button>
          )}
        </div>

        <div ref={toolsRef} className="relative shrink-0 pb-1.5">
          <button
            type="button"
            aria-label="ツール"
            aria-haspopup="menu"
            aria-expanded={toolsOpen}
            onClick={() => setToolsOpen((v) => !v)}
            className={cn(
              'h-9 px-2.5 rounded-full border flex items-center gap-0.5 transition-colors',
              toolsOpen
                ? 'bg-[#08482d] border-[#08482d] text-[#f5f8ef]'
                : 'bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800 hover:border-[#08482d]/50 text-[#08482d] dark:text-slate-200'
            )}
          >
            <Wrench className="w-[18px] h-[18px]" />
            <ChevronDown
              className={cn('w-3.5 h-3.5 transition-transform duration-200', toolsOpen && 'rotate-180')}
            />
          </button>

          {toolsOpen && (
            <div
              role="menu"
              aria-label="ツール一覧"
              className="absolute right-0 top-full mt-1.5 w-60 max-w-[calc(100vw-20px)] z-[60] rounded-[14px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 shadow-[0_16px_40px_rgba(8,72,45,0.16)] overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-150"
            >
              {toolItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setToolsOpen(false);
                    onNavigate(item.id);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold text-[#101410] dark:text-slate-100 hover:bg-[#edf3e3] dark:hover:bg-slate-800 transition-colors"
                >
                  <item.icon className="w-[18px] h-[18px] shrink-0 text-[#08482d] dark:text-emerald-300" />
                  <span className="whitespace-nowrap">{item.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeTab === 'overview' ? (
        <>
          {/* Tinted Soft-Mint & Warm-Ochre KPI Strip (Slim & High-Legibility) */}
          <section className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#c8d8b4] dark:border-slate-800 overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#c8d8b4] dark:divide-slate-800">
              {/* 1. 全体進捗 */}
              <div className="p-3.5 sm:p-4 flex flex-col justify-between gap-2 bg-[#dce9cc] dark:bg-emerald-950/35">
                <span className="text-xs sm:text-[13px] font-semibold text-[#3f5236] dark:text-emerald-200/80">
                  全体進捗
                </span>
                <div>
                  <div className="flex items-baseline gap-1.5 mb-2">
                    <span className="text-2xl sm:text-[28px] font-bold text-[#08482d] dark:text-emerald-300 tracking-[-0.03em] leading-none">
                      {Math.round(overallProgress)}%
                    </span>
                    <span className="text-xs text-[#4a5744] dark:text-slate-400">完了</span>
                  </div>
                  <div className="h-1.5 bg-white/75 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#08482d] dark:bg-emerald-400 rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${overallProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 2. 完了タスク */}
              <div className="p-3.5 sm:p-4 flex flex-col justify-between gap-2 bg-[#e6efdb] dark:bg-slate-800/80">
                <span className="text-xs sm:text-[13px] font-semibold text-[#475343] dark:text-slate-300">
                  完了タスク
                </span>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.03em] leading-none">
                      {totalCompleted}
                    </span>
                    <span className="text-sm font-medium text-[#4a5744] dark:text-slate-400">
                      / {totalTasks} 件
                    </span>
                  </div>
                  <p className="text-xs text-[#4a5744] dark:text-slate-400 mt-1">
                    全 {visibleLifeEvents.length} イベント
                  </p>
                </div>
              </div>

              {/* 3. チェック済み給付金: 大きな数字はチェック済み手続きの
                  例示額合計、サブ行は未チェック分の合計。実受給額では
                  なく、補助金・助成金の上限額は含めない。 */}
              <div className="p-3.5 sm:p-4 flex flex-col justify-between gap-2 bg-[#f3e3c3] dark:bg-amber-950/35">
                <span className="text-xs sm:text-[13px] font-semibold text-[#6e5023] dark:text-amber-200/80">
                  チェック済み給付金
                </span>
                <div>
                  <div className="text-xl sm:text-[26px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.03em] leading-none truncate">
                    ¥{totalClaimedBenefits.toLocaleString()}
                  </div>
                  <p className="text-xs text-[#6e5023] dark:text-amber-200/70 mt-1">
                    未チェック額 ¥{totalUncheckedBenefits.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* 4. 要対応タスク */}
              <button
                type="button"
                disabled={allUrgentTasks.length === 0}
                onClick={() => {
                  setShowAllUrgentTasks(true);
                  document.getElementById('urgent-tasks-section')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
                className={cn(
                  'p-3.5 sm:p-4 flex flex-col justify-between gap-2 bg-[#f5ead4] dark:bg-amber-950/25 text-left transition-colors',
                  allUrgentTasks.length > 0 && 'hover:bg-[#eedec0] dark:hover:bg-amber-950/40 cursor-pointer group'
                )}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span className="text-xs sm:text-[13px] font-semibold text-[#6e5734] dark:text-amber-200/80">
                    要対応タスク
                  </span>
                  {allUrgentTasks.length > 0 && (
                    <ArrowRight className="w-3.5 h-3.5 text-[#8a5514] dark:text-amber-300 opacity-70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  )}
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.03em] leading-none">
                      {allUrgentTasks.length}
                    </span>
                    <span className="text-sm font-medium text-[#6e5734] dark:text-slate-400">
                      件
                    </span>
                  </div>
                  <p className="text-xs text-[#6e5734] dark:text-slate-400 mt-1">
                    {allUrgentTasks.length > 0 ? 'タップして一覧を見る' : '切迫した期限なし'}
                  </p>
                </div>
              </button>
            </div>
          </section>

          <p
            className="text-[11px] leading-snug text-[#5e5e61] dark:text-slate-400 px-1"
            style={{ marginTop: 6, marginBottom: -6 }}
          >
            ※給付金は目安で、状況や条件によって異なります。
          </p>

          {/* One-tap notification enable, shown only when there
              is something to notify about and permission has
              never been asked. */}
          <NotificationPrompt />

          {/* 期限一覧: overdue + next 7 days, only when any. */}
          <WeeklyProcedureDeadlines />

          {/* Recommendations Section */}
          {visibleRecommendations.length > 0 && profile?.name && profile.name !== 'ゲスト' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <HeadingBar />
                  <h2 className="text-base sm:text-lg font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em] truncate">
                    あなたへのおすすめ
                  </h2>
                  <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-[#dce9cc] text-[#08482d] dark:bg-emerald-950/50 dark:text-emerald-300 shrink-0">
                    {visibleRecommendations.length} 件
                  </span>
                </div>

                {visibleRecommendations.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllRecommendations((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#08482d] dark:text-emerald-300 hover:underline shrink-0"
                  >
                    {showAllRecommendations ? (
                      <>
                        折りたたむ
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        すべて見る（全{visibleRecommendations.length}件）
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-xs text-[#5e5e61] dark:text-slate-400 shrink-0">
                    プロフィール情報に基づく提案
                  </span>
                )}
              </div>

              {/* Mobile collapsed: compact rows (same rhythm as 期限一覧)
                  instead of tall cards; full cards return on expand. */}
              {!showAllRecommendations && visibleRecommendations.length > 2 && (
                <div className="md:hidden rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 divide-y divide-[#edf3e3] dark:divide-slate-800 overflow-hidden">
                  {visibleRecommendations.slice(0, 3).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => openRecommendation(rec)}
                      className="w-full flex items-center gap-2.5 px-3.5 py-3 text-left hover:bg-[#fafcf7] dark:hover:bg-slate-800/60"
                    >
                      <span
                        className={cn(
                          'text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap',
                          rec.type === 'benefit'
                            ? 'bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/50 dark:text-amber-300'
                            : 'bg-[#edf3e3] text-[#08482d] dark:bg-slate-800 dark:text-emerald-300'
                        )}
                      >
                        {rec.type === 'benefit' ? '給付金' : rec.type === 'procedure' ? '手続き' : 'タスク'}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span className="text-sm font-bold text-[#101410] dark:text-slate-100 truncate">
                            {rec.title}
                          </span>
                          {rec.urgency === 'high' && (
                            <span className="text-[11px] font-semibold text-[#9f2c2c] dark:text-rose-400 shrink-0 whitespace-nowrap">
                              要確認
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-[#5e5e61] dark:text-slate-400 truncate mt-0.5">
                          {rec.description}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#5e5e61] dark:text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              <div
                className={cn(
                  'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 items-start',
                  !showAllRecommendations && visibleRecommendations.length > 2
                    ? 'hidden md:grid'
                    : 'grid'
                )}
              >
                {(showAllRecommendations ? visibleRecommendations : visibleRecommendations.slice(0, 3)).map((rec, recIndex) => (
                  <div
                    key={rec.id}
                    className={cn(
                      'rounded-[20px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-5 flex-col justify-between transition-colors hover:border-[#08482d]/45',
                      !showAllRecommendations && recIndex >= 2 ? 'hidden md:flex' : 'flex'
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={cn(
                            'text-[11px] font-semibold px-2.5 py-0.5 rounded-full',
                            rec.type === 'benefit'
                              ? 'bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/50 dark:text-amber-300'
                              : 'bg-[#edf3e3] text-[#08482d] dark:bg-slate-800 dark:text-emerald-300'
                          )}
                        >
                          {rec.type === 'benefit' ? '給付金' : rec.type === 'procedure' ? '手続き' : 'タスク'}
                        </span>
                        {rec.urgency === 'high' && (
                          <span className="text-[11px] font-semibold text-[#9f2c2c] dark:text-rose-400">
                            要確認
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-[#101410] dark:text-slate-100 text-[15px] mb-1.5 leading-snug">
                        {rec.title}
                      </h3>
                      <p
                        className={cn(
                          'text-xs sm:text-[13px] text-[#5e5e61] dark:text-slate-400 mb-4 leading-relaxed',
                          !expandedRecIds.has(rec.id) && 'line-clamp-2'
                        )}
                      >
                        {rec.description}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between pt-3 border-t border-[#edf3e3] dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => openRecommendation(rec)}
                          className="inline-flex items-center text-xs font-semibold text-[#08482d] dark:text-emerald-300 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                        >
                          {rec.actionLabel || '詳細を見る'}
                          <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </button>

                        {!rec.details && rec.eventId && rec.link?.startsWith('http') && (
                          <a
                            href={rec.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center text-xs font-medium text-[#5e5e61] hover:text-[#101410] dark:text-slate-400"
                          >
                            公式サイト
                            <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                          </a>
                        )}

                        {rec.details && (
                          <button
                            type="button"
                            onClick={() => toggleRecExpanded(rec.id)}
                            className="inline-flex items-center text-xs font-medium text-[#5e5e61] hover:text-[#101410] bg-transparent border-0 p-0 cursor-pointer"
                          >
                            {expandedRecIds.has(rec.id) ? '閉じる' : '要件'}
                            {expandedRecIds.has(rec.id) ? (
                              <ChevronUp className="w-3.5 h-3.5 ml-0.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 ml-0.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {rec.details && expandedRecIds.has(rec.id) && (
                        <div className="mt-4 pt-4 border-t border-[#edf3e3] dark:border-slate-800 space-y-3">
                          {detailOverview(rec) && (
                            <div>
                              <p className="text-[11px] font-bold text-[#101410] dark:text-slate-100 mb-1">
                                概要
                              </p>
                              <p className="text-xs text-[#5e5e61] dark:text-slate-400 leading-relaxed">
                                {detailOverview(rec)}
                              </p>
                            </div>
                          )}
                          <div>
                            <p className="text-[11px] font-bold text-[#101410] dark:text-slate-100 mb-1">
                              計算式
                            </p>
                            <p className="text-xs text-[#101410] dark:text-slate-200 bg-[#f5f8ef] dark:bg-slate-800 p-2.5 rounded-xl font-mono whitespace-pre-line">
                              {rec.details.calculation}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-bold text-[#101410] dark:text-slate-100 mb-1">
                              給付要件
                            </p>
                            <p className="text-xs text-[#5e5e61] dark:text-slate-400 whitespace-pre-line">
                              {rec.details.requirements}
                            </p>
                          </div>

                          <details className="group rounded-xl border border-[#d7e2c7] dark:border-slate-800 bg-[#f5f8ef] dark:bg-slate-800/50">
                            <summary className="flex cursor-pointer items-center justify-between p-3 text-xs font-bold text-[#08482d] dark:text-emerald-300">
                              <span>申請手続きガイド（必要書類・手順）</span>
                              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                            </summary>
                            <div className="px-3 pb-3 pt-0 space-y-3">
                              {rec.requiredDocuments && rec.requiredDocuments.length > 0 && (
                                <div>
                                  <p className="mb-1.5 text-[11px] font-bold text-[#101410] dark:text-slate-200">
                                    必要書類
                                  </p>
                                  <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                                    {rec.requiredDocuments.map((doc, idx) => (
                                      <li
                                        key={idx}
                                        className="flex items-center gap-2 rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#5e5e61] dark:text-slate-300"
                                      >
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#08482d]" />
                                        {doc}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {rec.details.applicationSteps && (
                                <div>
                                  <p className="mb-1 text-[11px] font-bold text-[#101410] dark:text-slate-200">
                                    手続きの流れ
                                  </p>
                                  <p className="text-xs leading-relaxed whitespace-pre-line text-[#5e5e61] dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg">
                                    {rec.details.applicationSteps}
                                  </p>
                                </div>
                              )}
                            </div>
                          </details>

                          {(rec.details.officialLink || (rec.eventId && rec.link?.startsWith('http'))) && (
                            <a
                              href={rec.details.officialLink || rec.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-xs font-semibold text-[#08482d] dark:text-emerald-300 hover:underline"
                            >
                              公式サイトで詳しく見る
                              <ArrowRight className="w-3.5 h-3.5 ml-1" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Urgent Tasks */}
          {allUrgentTasks.length > 0 && (
            <section
              id="urgent-tasks-section"
              className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 scroll-mt-20"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <HeadingBar />
                  <h2 className="text-base font-bold text-[#101410] dark:text-slate-100 truncate">
                    優先度の高いタスク
                  </h2>
                  <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-[#f3e3c3] text-[#8a5514] dark:bg-amber-950/50 dark:text-amber-300 shrink-0">
                    {allUrgentTasks.length} 件
                  </span>
                </div>

                {allUrgentTasks.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllUrgentTasks((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#08482d] dark:text-emerald-300 hover:underline shrink-0"
                  >
                    {showAllUrgentTasks ? (
                      <>
                        折りたたむ
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        すべて見る（全{allUrgentTasks.length}件）
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {(showAllUrgentTasks ? allUrgentTasks : allUrgentTasks.slice(0, 4)).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectEvent(task.eventId as LifeEventType)}
                    className="studio-card-interactive group w-full text-left p-2.5 sm:p-3 rounded-xl bg-[#fafcf7] dark:bg-slate-800/60 border border-[#e4ecd8] dark:border-slate-700 hover:border-[#08482d] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-[15px] font-semibold text-[#101410] dark:text-slate-100 truncate">
                        {task.title}
                      </div>
                      <div className="text-[11px] sm:text-[13px] text-[#5e5e61] dark:text-slate-400 mt-0.5 truncate">
                        {task.eventTitle}
                        {task.deadline ? ` ・ ${task.deadline}` : ''}
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5e5e61] group-hover:text-[#08482d] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Next Best Action Bar (Mobile inline button) */}
          {nextRecommendedEvent && (
            <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 shadow-[0_8px_24px_-16px_rgba(8,72,45,0.12)]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-[#f6ecd8] text-[#9a631d] text-[11px] sm:text-xs font-bold shrink-0">
                  次の一手
                </span>
                <p className="text-xs sm:text-sm text-[#101410] dark:text-slate-100 truncate">
                  <strong className="font-bold">{nextRecommendedEvent.title}</strong>
                  <span className="hidden sm:inline text-[#5e5e61] dark:text-slate-400 ml-2">
                    {nextRecommendedEvent.completed > 0
                      ? `残り ${nextRecommendedEvent.total - nextRecommendedEvent.completed} 件の手続きを続けましょう`
                      : `全 ${nextRecommendedEvent.total} 件のロードマップを確認しましょう`}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectEvent(nextRecommendedEvent.id)}
                className="h-8 px-3 sm:px-4 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer active:scale-95"
              >
                開く
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Life Events Progress Grid (Mobile: 2-col compact cards / Tablet: 3-col / Desktop: 3-col horizontal) */}
          <section>
            <div className="flex items-center justify-between gap-4 mb-2.5 sm:mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <HeadingBar />
                <h2 className="text-base sm:text-lg font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em]">
                  ライフイベント別進捗
                </h2>
              </div>
              {progressEvents.length > 0 && (
                <span className="text-xs text-[#5e5e61] dark:text-slate-400">
                  選択して詳細へ
                </span>
              )}
            </div>

            {progressEvents.length === 0 && (
              <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 bg-white dark:bg-slate-900 border border-dashed border-[#d7e2c7] dark:border-slate-800 rounded-[16px] px-4 py-3">
                表示中のライフイベントはありません。非表示にしたイベントはメニューから開いて、目のアイコンで表示に戻せます。
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-2.5 sm:gap-3">
              {progressEvents.map((event) => {
                const stats = event;
                const thumb = eventImageMap[event.id];

                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelectEvent(event.id)}
                    className="studio-card-interactive group text-left rounded-[16px] sm:rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 hover:border-[#08482d] dark:hover:border-emerald-500/60 p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center gap-2.5 md:gap-3.5"
                  >
                    {/* Top row on mobile (Thumb + Ring), Left item on md+ */}
                    <div className="flex items-center justify-between md:justify-start gap-2 w-full md:w-auto">
                      {thumb ? (
                        <div className="w-11 h-11 md:w-[52px] md:h-[52px] rounded-xl overflow-hidden bg-[#edf3e3] shrink-0">
                          <img
                            src={thumb}
                            alt={event.title}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                      ) : (
                        <div className="w-11 h-11 md:w-[52px] md:h-[52px] rounded-xl bg-[#edf3e3] dark:bg-slate-800 text-[#08482d] dark:text-emerald-300 flex items-center justify-center shrink-0 text-base font-bold">
                          {event.title.slice(0, 1)}
                        </div>
                      )}

                      <div className="md:hidden shrink-0">
                        <ProgressRing progress={stats.progress} size={42} strokeWidth={4.5} />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 w-full">
                      <div className="flex items-center gap-1">
                        <h3 className="text-sm sm:text-base font-bold text-[#101410] dark:text-slate-100 group-hover:text-[#08482d] dark:group-hover:text-emerald-300 transition-colors truncate">
                          {event.title}
                        </h3>
                        <ArrowUpRight className="hidden md:block w-4 h-4 text-[#5e5e61] opacity-0 group-hover:opacity-100 group-hover:text-[#08482d] transition-opacity shrink-0" />
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5e5e61] dark:text-slate-400">
                        <span>
                          {stats.completed}/{stats.total}完了
                        </span>
                        {stats.totalBenefits > 0 && (
                          <span className="font-semibold text-[#9a631d] dark:text-amber-300">
                            給付金 ¥{stats.totalBenefits.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="hidden md:block shrink-0">
                      <ProgressRing progress={stats.progress} size={54} strokeWidth={5} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Daily Tips (2-col on mobile as well) */}
          <section className="rounded-[18px] bg-[#edf3e3]/80 dark:bg-slate-900/70 border border-[#d7e2c7] dark:border-slate-800 p-3.5 sm:p-4">
            <h2 className="text-xs sm:text-sm font-bold text-[#08482d] dark:text-emerald-300 tracking-wide mb-2.5 sm:mb-3 flex items-center gap-2">
              <HeadingBar />
              手続きをスムーズに進めるヒント
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-3">
                <span className="text-xs sm:text-sm font-bold text-[#9a631d] dark:text-amber-300 tabular-nums">
                  01
                </span>
                <div>
                  <h3 className="text-xs sm:text-[15px] font-bold text-[#101410] dark:text-slate-100 mb-0.5 leading-snug">
                    書類の準備は前日までに
                  </h3>
                  <p className="text-[11px] sm:text-sm text-[#5e5e61] dark:text-slate-400 leading-relaxed">
                    本人確認書類やマイナンバーカードなど、窓口の持ち物を事前に確認しておきましょう。
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-3">
                <span className="text-xs sm:text-sm font-bold text-[#9a631d] dark:text-amber-300 tabular-nums">
                  02
                </span>
                <div>
                  <h3 className="text-xs sm:text-[15px] font-bold text-[#101410] dark:text-slate-100 mb-0.5 leading-snug">
                    オンライン申請を優先活用
                  </h3>
                  <p className="text-[11px] sm:text-sm text-[#5e5e61] dark:text-slate-400 leading-relaxed">
                    転出届はマイナポータルからオンライン申請できます（転入届は来庁が必要です）。児童手当の電子申請は自治体の対応状況によります。
                  </p>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <div className="min-h-[400px]">
          <LifeTimeline />
        </div>
      )}
    </div>
  );
}
