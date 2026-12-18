import { useState, useEffect, useRef } from 'react';
import { notificationService, ScheduledReminder } from '@/services/NotificationService';
import { subscribePush, unsubscribePush, getPushStatus, PushStatus } from '@/services/PushService';
import {
    addNotificationLog,
    getNotificationLog,
    clearNotificationLog,
    subscribeNotificationLog,
    NotificationLogEntry,
} from '@/services/NotificationLog';
import { subscriptionService } from '@/services/SubscriptionService';
import { enableNotificationsOneTap } from '@/services/NotificationSetup';
import {
    procedureReminderService,
    PROCEDURE_EVENTS,
    computableTasks,
    PROCEDURE_CHANGED_EVENT,
} from '@/services/ProcedureReminderService';
import { lifeEvents } from '@/data/lifeEvents';
import { cn } from '@/lib/utils';
import { Bell, BellOff, Clock, Check, ChevronDown, X, History, Trash2, Monitor, Smartphone, RefreshCw, Send, Share, ListChecks, CalendarPlus, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SubscriptionManager } from './SubscriptionManager';
import { ProcedureDeadlineList } from './ProcedureDeadlines';
import { eventIdForTask, openProcedureTask } from '@/services/procedureDeepLink';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

// Where the user is, so recovery steps and the "where do
// notifications appear?" note match their actual device instead
// of generic instructions. Era's case: Mac + Chrome (permission
// never granted, empty notification center) and iPhone.
interface NotificationEnv {
    isIOS: boolean;
    isStandalone: boolean; // installed PWA (home-screen app)
    isMac: boolean;
    isWindows: boolean;
    isAndroid: boolean;
    isChrome: boolean;
    isSafari: boolean;
}

function detectEnv(): NotificationEnv {
    const ua = navigator.userAgent;
    const isIOS = /iPhone|iPad|iPod/.test(ua)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return {
        isIOS,
        isStandalone: window.matchMedia('(display-mode: standalone)').matches
            || (navigator as any).standalone === true,
        isMac: !isIOS && /Macintosh|MacIntel/.test(ua + navigator.platform),
        isWindows: /Windows/.test(ua),
        isAndroid: /Android/.test(ua),
        isChrome: /Chrome|Chromium|Edg\//.test(ua) && !/OPR\//.test(ua),
        isSafari: /Safari/.test(ua) && !/Chrome|Chromium|Edg\/|OPR\//.test(ua),
    };
}

// Anchor dates read as Japanese dates, not raw yyyy-mm-dd, so a
// set row is recognisable at a glance （出生日：2026年12月1日）.
function formatAnchorDate(dateStr: string): string {
    const d = new Date(`${dateStr}T00:00:00`);
    if (isNaN(d.getTime())) return dateStr;
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatDeadlineDate(d: Date): string {
    return `${d.getMonth() + 1}月${d.getDate()}日`;
}

// Shorter anchor labels for the hint sentence; the full label
// stays in the aria-label. 「収入があった年（その年の日付）を
// 入れると」does not read as an instruction.
const ANCHOR_SHORT_LABELS: Record<string, string> = {
    finance: '収入があった年の日付',
};

export function ReminderSettings() {
    const { isGuest } = useAuth();
    const [enabled, setEnabled] = useState(false);
    const [hasPermission, setHasPermission] = useState(false);
    const [daysBeforeDeadline, setDaysBeforeDeadline] = useState<number[]>([1, 3, 7]);
    const [notificationTime, setNotificationTime] = useState('09:00');
    const [upcomingReminders, setUpcomingReminders] = useState<ScheduledReminder[]>([]);
    const [showPermissionBanner, setShowPermissionBanner] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [notificationLog, setNotificationLog] = useState<NotificationLogEntry[]>([]);
    const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);
    const [env] = useState<NotificationEnv>(detectEnv);
    const [busy, setBusy] = useState<'' | 'setup' | 'test'>('');
    const [highlightLog, setHighlightLog] = useState(false);
    const logSectionRef = useRef<HTMLDivElement>(null);
    const [procedureEnabled, setProcedureEnabled] = useState(true);
    const [anchors, setAnchors] = useState<Record<string, string>>({});
    const [procedureCount, setProcedureCount] = useState(0);
    const [showAllProcedureEvents, setShowAllProcedureEvents] = useState(false);
    const [anchorSuggestions, setAnchorSuggestions] = useState<
        { eventId: string; dateStr: string; sourceLabel: string }[]
    >([]);

    useEffect(() => {
        loadSettings();
        checkPermission();
        loadReminders();
        loadNotificationLog();

        const handleSubsChange = () => loadReminders();
        window.addEventListener('subscriptionsChanged', handleSubsChange);
        // Refresh the log/status when a notification is recorded
        // (test, local reminder, or a push received by the
        // service worker) and when returning to the tab.
        const unsubscribeLog = subscribeNotificationLog(loadNotificationLog);
        const handleFocus = () => { checkPermission(); loadNotificationLog(); };
        const loadProcedure = () => {
            setAnchors(procedureReminderService.getAnchors());
            setAnchorSuggestions(procedureReminderService.getAnchorSuggestions());
            setProcedureCount(procedureReminderService.getTargets().length);
            loadReminders();
        };
        loadProcedure();
        window.addEventListener(PROCEDURE_CHANGED_EVENT, loadProcedure);
        window.addEventListener('focus', handleFocus);
        return () => {
            window.removeEventListener('subscriptionsChanged', handleSubsChange);
            unsubscribeLog();
            window.removeEventListener('focus', handleFocus);
            window.removeEventListener(PROCEDURE_CHANGED_EVENT, loadProcedure);
        };
    }, []);

    const loadNotificationLog = () => {
        getNotificationLog().then(setNotificationLog).catch(() => setNotificationLog([]));
        getPushStatus().then(setPushStatus).catch(() => setPushStatus(null));
    };

    const handleClearLog = async () => {
        await clearNotificationLog();
        setNotificationLog([]);
        toast.success('通知ログを消去しました');
    };

    // ... existing functions ...

    const handleToggleReminder = async (reminder: ScheduledReminder) => {
        if (reminder.type === 'subscription') {
            // Toggle OFF (since it's in the list, it's ON)
            // If we supported ON, we'd need to know the original subscription state, but here we assume we are removing it.
            // Actually, let's just clear it.
            // The user asked for "ON/OFF". If it's in the list, it's ON. Toggle -> OFF.
            // When OFF, it will be removed from the list. 
            // So we just set reminderDays to empty.
            await subscriptionService.updateSubscription(reminder.targetId, { reminderDays: [] });
            toast.success('リマインダーをOFFにしました');
            loadReminders(); // Refresh immediately
        } else {
            // For tasks, we clear reminders
            notificationService.clearTaskReminders(reminder.targetId);
            toast.success('リマインダーをOFFにしました');
            loadReminders();
        }
    };

    const loadSettings = () => {
        const settings = notificationService.getSettings();
        setEnabled(settings.enabled);
        setProcedureEnabled(settings.procedureEnabled !== false);
        setDaysBeforeDeadline(settings.daysBeforeDeadline);
        setNotificationTime(settings.notificationTime);
    };

    const checkPermission = () => {
        if ('Notification' in window) {
            setHasPermission(Notification.permission === 'granted');
            setShowPermissionBanner(Notification.permission === 'default');
            setPermissionDenied(Notification.permission === 'denied');
        }
    };

    const loadReminders = () => {
        // Show all scheduled reminders, not just upcoming ones
        const reminders = notificationService.getScheduledReminders();
        // Filter out sent reminders that are too old (optional, but good for cleanup)
        // For now, let's show all valid scheduled reminders
        setUpcomingReminders(reminders.filter(r => !r.sent || new Date().getTime() - new Date(r.reminderDate).getTime() < 86400000));
    };

    // Turn reminders on and register this device for background
    // push as one step, reporting registration failure instead of
    // leaving an ON-looking toggle that never delivers.
    const enableAndRegister = async (): Promise<boolean> => {
        setEnabled(true);
        notificationService.updateSettings({ enabled: true });
        notificationService.syncSettingsToServer();
        const result = await subscribePush();
        if (!result.ok) {
            addNotificationLog({
                kind: 'push',
                title: 'プッシュ通知の登録',
                body: 'アプリを閉じている間の通知を受け取るための登録です',
                status: 'failed',
                reason: result.reason,
            });
        }
        loadNotificationLog();
        return result.ok;
    };

    const scrollToLog = () => {
        // Show the result where it is recorded, so "did it work?"
        // never depends on catching the OS banner.
        setTimeout(() => {
            logSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setHighlightLog(true);
            setTimeout(() => setHighlightLog(false), 2400);
        }, 350);
    };

    const sendTestWithFeedback = async (): Promise<boolean> => {
        // sendTestNotification records every outcome (including
        // permission/OFF failures) in the notification log below.
        const shown = await notificationService.sendTestNotification();
        checkPermission();
        loadNotificationLog();
        if (shown) {
            toast.success('テスト通知を表示しました。端末の通知欄と、下の通知ログを確認してください');
        } else if (!('Notification' in window)) {
            toast.error('この環境では通知が使えません。下の案内を確認してください');
        } else if (Notification.permission !== 'granted') {
            toast.error('通知が許可されていません。下の通知ログにも記録しました');
        } else {
            toast.error('通知を表示できませんでした。端末の通知設定を確認してください');
        }
        scrollToLog();
        return shown;
    };

    // The one-tap setup chain behind the guide card's main
    // button: permission → reminders ON → device registration →
    // settings sync → test notification, so the user never has
    // to discover the order (or that a toggle was dead) herself.
    const handleSetupChain = async () => {
        if (busy) return;
        setBusy('setup');
        try {
            const result = await enableNotificationsOneTap();
            checkPermission();
            loadNotificationLog();
            if (result.permission !== 'granted') {
                toast.error('通知が許可されませんでした。下の手順で許可できます');
                return;
            }
            if (result.testShown && result.registered) {
                toast.success('設定が完了しました。アプリを閉じていても通知が届きます');
            } else if (result.testShown && !result.registered) {
                toast.error('テスト通知は表示できましたが、閉じている間の通知の登録に失敗しました。通知ログを確認してください');
            } else {
                toast.error('通知を表示できませんでした。下の通知ログを確認してください');
            }
            scrollToLog();
        } finally {
            setBusy('');
            checkPermission();
            loadNotificationLog();
        }
    };

    const handleTestNotification = async () => {
        if (busy) return;
        setBusy('test');
        try {
            await sendTestWithFeedback();
        } finally {
            setBusy('');
        }
    };

    const handleToggleEnabled = async (value: boolean) => {
        if (value) {
            const registered = await enableAndRegister();
            if (!registered) {
                toast.error('閉じている間の通知を登録できませんでした。下の通知ログを確認してください');
            }
        } else {
            setEnabled(false);
            notificationService.updateSettings({ enabled: false });
            await unsubscribePush();
            loadNotificationLog();
        }
    };

    const handleDaysChange = (day: number, checked: boolean) => {
        const newDays = checked
            ? [...daysBeforeDeadline, day].sort((a, b) => a - b)
            : daysBeforeDeadline.filter((d) => d !== day);

        setDaysBeforeDeadline(newDays);
        notificationService.updateSettings({ daysBeforeDeadline: newDays });
    };

    const handleTimeChange = (time: string) => {
        setNotificationTime(time);
        notificationService.updateSettings({ notificationTime: time });
    };

    const handleToggleProcedure = (value: boolean) => {
        setProcedureEnabled(value);
        notificationService.updateSettings({ procedureEnabled: value });
        toast.success(value ? '手続きリマインダーをONにしました' : '手続きリマインダーをOFFにしました');
    };

    const handleAnchorChange = (eventId: string, dateStr: string) => {
        procedureReminderService.setAnchor(eventId as any, dateStr);
        setAnchors(procedureReminderService.getAnchors());
        setProcedureCount(procedureReminderService.getTargets().length);
        loadReminders();
        if (dateStr) {
            const count = procedureReminderService.getTargets()
                .filter((t) => t.eventId === eventId).length;
            toast.success(count > 0
                ? `未完了の手続き${count}件の期限を計算して、リマインダーを予約しました`
                : '基準日を設定しました。期限のある未完了の手続きはありません');
        } else {
            toast.success('基準日を消去しました');
        }
    };

    // --- Notification setup flow state ---
    // One state, one next action. The guide card below renders
    // exactly one primary button (or recovery steps) per state.
    const permission = pushStatus?.permission
        ?? (hasPermission ? 'granted' : permissionDenied ? 'denied' : showPermissionBanner ? 'default' : 'unsupported');
    const pushUsable = !!pushStatus?.supported && !!pushStatus?.configured;
    const registered = !!pushStatus?.subscribed;
    const testConfirmed = notificationLog.some((e) => e.kind === 'test' && e.status === 'shown');

    type FlowState = 'loading' | 'unsupported' | 'default' | 'denied' | 'off' | 'unregistered' | 'done';
    const flowState: FlowState = pushStatus === null
        ? 'loading'
        : permission === 'unsupported'
            ? 'unsupported'
            : permission === 'denied'
                ? 'denied'
                : permission === 'default'
                    ? 'default'
                    : !enabled
                        ? 'off'
                        : pushUsable && !registered
                            ? 'unregistered'
                            : 'done';

    const steps = [
        { label: '通知を許可', done: permission === 'granted' },
        { label: 'この端末を登録', done: enabled && (!pushUsable || registered) },
        { label: 'テストで確認', done: testConfirmed },
    ];

    // --- Procedure anchor rows ---
    // Set events first (they are the ones doing something); unset
    // events collapse behind one toggle once anything is set, so
    // the card stays short. With nothing set, every event shows —
    // hiding all of them behind a toggle would hide the feature.
    const procedureTargets = procedureReminderService.getTargets();
    const procedureRows = PROCEDURE_EVENTS.map(({ eventId, anchorLabel }) => {
        const event = lifeEvents.find((e) => e.id === eventId);
        const tasks = computableTasks(eventId);
        const targets = procedureTargets.filter((t) => t.eventId === eventId);
        return {
            eventId,
            anchorLabel,
            shortLabel: ANCHOR_SHORT_LABELS[eventId] ?? anchorLabel,
            event,
            count: tasks.length,
            firstTitle: tasks[0]?.title ?? '',
            anchor: anchors[eventId] ?? '',
            targets,
            // "Next" means the earliest deadline still ahead; past
            // ones are reported as overdue, not as upcoming.
            nextTarget: targets.find(
                (t) => t.deadlineDate.getTime() >= new Date().setHours(0, 0, 0, 0)
            ) ?? null,
        };
    });
    const setProcedureRows = procedureRows.filter((r) => r.anchor);
    const unsetProcedureRows = procedureRows.filter((r) => !r.anchor);
    const visibleProcedureRows = setProcedureRows.length === 0
        ? procedureRows
        : showAllProcedureEvents
            ? [...setProcedureRows, ...unsetProcedureRows]
            : setProcedureRows;

    // Where OS notifications actually appear on this device —
    // the question Era asked when she only heard a sound.
    // Chunked at phrase units so no single nowrap span can
    // overflow the box on narrow phones.
    const whereChunks = env.isIOS || env.isAndroid
        ? ['画面の上から下に', 'スワイプした通知欄に']
        : env.isMac
            ? ['画面の右上に']
            : env.isWindows
                ? ['画面の右下に']
                : ['端末の通知欄に'];
    const whereHintChunks = env.isMac
        ? ['見逃したら', '右上の日時をクリック。']
        : env.isWindows
            ? ['見逃したら', '時計の横のベルをクリック。']
            : [];

    // Plain-language recovery steps for the blocked state,
    // specific to the detected browser/OS.
    const deniedSteps: string[] = env.isIOS
        ? [
            'iPhoneの「設定」アプリを開く',
            '「通知」→「LifeBridge」を開く',
            '「通知を許可」をオンにする',
            'このページに戻って再読み込みする',
        ]
        : env.isChrome
            ? [
                'アドレスバーの左端のアイコンをクリックし、「サイトの設定」を開く',
                '「通知」を「許可」に変更する',
                ...(env.isMac
                    ? ['Macの「システム設定」→「通知」→「Google Chrome」で、通知を許可し、スタイルを「バナー」にする']
                    : []),
                'このページを再読み込みする',
            ]
            : env.isSafari && env.isMac
                ? [
                    'Safariの「設定」→「Webサイト」→「通知」を開く',
                    'lifebridgeapp.jp を「許可」に変更する',
                    'Macの「システム設定」→「通知」→「Safari」で、通知を許可し、スタイルを「バナー」にする',
                    'このページを再読み込みする',
                ]
                : [
                    'ブラウザのサイト設定で、このサイトの通知を「許可」に変更する',
                    '端末の通知設定で、ブラウザの通知が許可されているか確認する',
                    'このページを再読み込みする',
                ];

    return (
        <div className="space-y-4 animate-fade-in pb-6">
            {/* Studio Header */}
            <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
                    Subscriptions &amp; Reminders
                </p>
                <h1 className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em]">
                    サブスク・リマインダー管理
                </h1>
                <p className="text-sm sm:text-[15px] text-[#5e5e61] dark:text-slate-400 mt-1">
                    定期支払いの見直しと、手続き期限の通知をまとめて管理します
                </p>
            </div>

            <Tabs defaultValue="subscriptions" className="space-y-4">
                <TabsList className="flex w-full h-auto gap-0 p-0 rounded-none bg-transparent border-0 border-b border-[#d7e2c7] dark:border-slate-800">
                    <TabsTrigger value="subscriptions" className="relative flex-1 sm:flex-none sm:px-6 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px border-transparent bg-transparent text-[15px] font-bold tracking-[-0.01em] text-[#8a9186] hover:bg-transparent hover:text-[#101410] dark:hover:text-slate-100 data-[state=active]:bg-transparent data-[state=active]:border-[#08482d] dark:data-[state=active]:border-emerald-400 data-[state=active]:text-[#08482d] dark:data-[state=active]:text-emerald-300 min-w-0 truncate">
                        サブスク管理
                    </TabsTrigger>
                    <TabsTrigger value="reminders" className="relative flex-1 sm:flex-none sm:px-6 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px border-transparent bg-transparent text-[15px] font-bold tracking-[-0.01em] text-[#8a9186] hover:bg-transparent hover:text-[#101410] dark:hover:text-slate-100 data-[state=active]:bg-transparent data-[state=active]:border-[#08482d] dark:data-[state=active]:border-emerald-400 data-[state=active]:text-[#08482d] dark:data-[state=active]:text-emerald-300 min-w-0 truncate">
                        リマインダー設定
                    </TabsTrigger>
                </TabsList>

                {/* Subscriptions Tab */}
                <TabsContent value="subscriptions" className="space-y-6 animate-fade-in">
                    <SubscriptionManager />
                </TabsContent>

                {/* Reminders Tab */}
                <TabsContent value="reminders" className="space-y-6 animate-fade-in">
                    {/* Notification setup guide: one state, one
                        next action. Replaces the old permission
                        banners + dead toggle + separate test row,
                        which left the user to guess the order and
                        where notification text appears. */}
                    {/* Shown only while setup is incomplete; once
                        done it disappears and the test button moves
                        to the 通知設定 card header. */}
                    {/* Demo (guest) cannot register for push, so the
                        setup guide is not shown there. */}
                    {!isGuest && flowState !== 'done' && (
                    <div className="rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border border-[#d7e2c7] dark:border-slate-800 min-w-0 overflow-hidden">
                        <div className="flex items-center gap-2 mb-1.5">
                            <Bell className="w-5 h-5 text-[#08482d] dark:text-emerald-300 shrink-0" />
                            <h2 className="text-lg sm:text-xl font-bold text-[#101410] dark:text-slate-100 whitespace-nowrap">通知のセットアップ</h2>
                        </div>
                        <p className="text-sm text-[#5e5e61] dark:text-slate-400 mb-4">
                            {flowState === 'denied' ? (
                                <>
                                    <span className="whitespace-nowrap">通知がブロックされているため、</span>
                                    <span className="whitespace-nowrap">今は届きません。</span>
                                    <span className="whitespace-nowrap">下の手順で許可すると</span>
                                    <span className="whitespace-nowrap">使えるようになります。</span>
                                </>
                            ) : flowState === 'unsupported' ? (
                                env.isIOS && !env.isStandalone ? (
                                    <>
                                        <span className="whitespace-nowrap">iPhoneでは、</span>
                                        <span className="whitespace-nowrap">ホーム画面のアイコンから</span>
                                        <span className="whitespace-nowrap">開かないと</span>
                                        <span className="whitespace-nowrap">通知が届きません。</span>
                                        <span className="whitespace-nowrap">下の手順で</span>
                                        <span className="whitespace-nowrap">ホーム画面に</span>
                                        <span className="whitespace-nowrap">追加してください。</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="whitespace-nowrap">このブラウザでは</span>
                                        <span className="whitespace-nowrap">通知を</span>
                                        <span className="whitespace-nowrap">受け取れません。</span>
                                        <span className="whitespace-nowrap">下の案内で</span>
                                        <span className="whitespace-nowrap">開き直してください。</span>
                                    </>
                                )
                            ) : (
                                <>
                                    <span className="whitespace-nowrap">下のボタン1つで完了します。</span>
                                    <span className="whitespace-nowrap">許可の確認が出たら</span>
                                    <span className="whitespace-nowrap">「許可」を選んでください。</span>
                                </>
                            )}
                        </p>

                        {/* State-specific next action */}
                        {flowState === 'loading' && (
                            <p className="text-sm text-[#5e5e61] dark:text-slate-400 mb-5">通知の状態を確認しています…</p>
                        )}

                        {(flowState === 'default' || flowState === 'off' || flowState === 'unregistered') && (
                            <div className="mb-5">
                                <button
                                    type="button"
                                    onClick={handleSetupChain}
                                    disabled={busy !== ''}
                                    className="btn-main w-full sm:w-auto !h-12 !px-7 !text-[15px]"
                                >
                                    <Bell className="w-[18px] h-[18px]" />
                                    {busy === 'setup'
                                        ? '設定しています…'
                                        : flowState === 'default'
                                            ? '通知を許可して設定を完了する'
                                            : flowState === 'off'
                                                ? 'リマインダーをONにして設定を完了する'
                                                : 'この端末を登録して設定を完了する'}
                                </button>
                                <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mt-2.5">
                                    <span className="whitespace-nowrap">押すと、通知の許可・</span>
                                    <span className="whitespace-nowrap">この端末の登録・テスト通知まで</span>
                                    <span className="whitespace-nowrap">自動で進みます。</span>
                                    <span className="whitespace-nowrap">途中で許可の確認画面が出たら</span>
                                    <span className="whitespace-nowrap">「許可」を選んでください。</span>
                                </p>
                            </div>
                        )}

                        {flowState === 'denied' && (
                            <div className="mb-5 p-4 rounded-xl bg-[#f6ecd8]/60 dark:bg-amber-950/20 border border-[#e7d5b0] dark:border-amber-900/40">
                                <h3 className="font-bold text-[#101410] dark:text-slate-100 flex items-center gap-2 mb-2.5">
                                    <BellOff className="w-4 h-4 text-[#9a631d] shrink-0" />
                                    <span className="whitespace-nowrap">通知がブロックされています</span>
                                </h3>
                                <ol className="space-y-2 mb-4">
                                    {deniedSteps.map((text, i) => (
                                        <li key={i} className="flex gap-2.5 text-sm text-[#101410] dark:text-slate-100">
                                            <span className="w-5 h-5 rounded-full bg-[#08482d] text-[#f5f8ef] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                                            <span className="min-w-0 flex-1 break-words">{text}</span>
                                        </li>
                                    ))}
                                </ol>
                                <button
                                    type="button"
                                    onClick={() => window.location.reload()}
                                    className="btn-main w-full sm:w-auto !h-12 !px-7 !text-[15px]"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                    許可したら再読み込みして確認する
                                </button>
                            </div>
                        )}

                        {flowState === 'unsupported' && (
                            <div className="mb-5 p-4 rounded-xl bg-[#f6ecd8]/60 dark:bg-amber-950/20 border border-[#e7d5b0] dark:border-amber-900/40">
                                {env.isIOS && !env.isStandalone ? (
                                    <>
                                        <h3 className="font-bold text-[#101410] dark:text-slate-100 flex items-center gap-2 mb-2.5">
                                            <Smartphone className="w-4 h-4 text-[#9a631d] shrink-0" />
                                            <span className="whitespace-nowrap">ホーム画面に追加が必要です</span>
                                        </h3>
                                        <p className="text-sm text-[#5e5e61] dark:text-slate-400 mb-3">
                                            <span className="whitespace-nowrap">Safariのままでは</span>
                                            <span className="whitespace-nowrap">通知を</span>
                                            <span className="whitespace-nowrap">受け取れません。</span>
                                            <span className="whitespace-nowrap">ホーム画面に追加して、</span>
                                            <span className="whitespace-nowrap">そのアイコンから開くと</span>
                                            <span className="whitespace-nowrap">使えるようになります。</span>
                                        </p>
                                        <ol className="space-y-2">
                                            {[
                                                '共有ボタン（四角に上矢印のアイコン）をタップする',
                                                '「ホーム画面に追加」を選んで追加する',
                                                'ホーム画面のLifeBridgeアイコンから開く',
                                                'このページで「通知を許可して設定を完了する」を押す',
                                            ].map((text, i) => (
                                                <li key={i} className="flex gap-2.5 text-sm text-[#101410] dark:text-slate-100">
                                                    <span className="w-5 h-5 rounded-full bg-[#08482d] text-[#f5f8ef] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                                                    <span className="min-w-0 flex-1 break-words">
                                                        {i === 0 && <Share className="w-4 h-4 text-[#08482d] dark:text-emerald-300 inline-block align-[-2px] mr-1.5" />}
                                                        {text}
                                                    </span>
                                                </li>
                                            ))}
                                        </ol>
                                    </>
                                ) : (
                                    <p className="text-sm text-[#101410] dark:text-slate-100">
                                        <span className="whitespace-nowrap">このブラウザ・環境では</span>
                                        <span className="whitespace-nowrap">通知が使えません。</span>
                                        <span className="whitespace-nowrap">ChromeやSafariの最新版で</span>
                                        <span className="whitespace-nowrap">開き直してください。</span>
                                        <span className="whitespace-nowrap">通知の履歴は</span>
                                        <span className="whitespace-nowrap">下の通知ログで確認できます。</span>
                                    </p>
                                )}
                            </div>
                        )}

                        <details className="group mt-1">
                            <summary className="flex items-center gap-1.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm font-bold text-[#08482d] dark:text-emerald-300 py-2">
                                <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                                詳しい状態と、通知の出る場所
                            </summary>
                            <div className="pt-3">
                        {/* 3-step progress */}
                        <ol className="flex items-start mb-5" aria-label="通知設定の進み具合">
                            {steps.map((step, i) => (
                                <li key={step.label} className={cn("flex items-start", i < steps.length - 1 && "flex-1")}>
                                    <div className="flex flex-col items-center gap-1.5 shrink-0 w-[76px] sm:w-24">
                                        <span className={cn(
                                            "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2",
                                            step.done
                                                ? "bg-[#08482d] border-[#08482d] text-[#f5f8ef]"
                                                : "bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-700 text-[#8a9186]"
                                        )}>
                                            {step.done ? <Check className="w-4 h-4" /> : i + 1}
                                        </span>
                                        <span className={cn(
                                            "text-[11px] sm:text-xs font-semibold text-center whitespace-nowrap",
                                            step.done ? "text-[#08482d] dark:text-emerald-300" : "text-[#5e5e61] dark:text-slate-400"
                                        )}>
                                            {step.label}
                                        </span>
                                    </div>
                                    {i < steps.length - 1 && (
                                        <span className={cn(
                                            "flex-1 h-0.5 mt-4 rounded-full min-w-3",
                                            steps[i + 1].done || step.done ? "bg-[#b9d19b]" : "bg-[#d7e2c7] dark:bg-slate-700"
                                        )} />
                                    )}
                                </li>
                            ))}
                        </ol>

                        {/* Where notifications appear */}
                        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 mb-5">
                            {env.isIOS || env.isAndroid
                                ? <Smartphone className="w-5 h-5 text-[#08482d] dark:text-emerald-300 shrink-0 mt-0.5" />
                                : <Monitor className="w-5 h-5 text-[#08482d] dark:text-emerald-300 shrink-0 mt-0.5" />}
                            <p className="text-sm text-[#101410] dark:text-slate-100 min-w-0 flex-1">
                                <span className="font-bold whitespace-nowrap">通知はどこに出る？</span>
                                {' '}
                                <span className="whitespace-nowrap">アプリの中ではなく、</span>
                                {whereChunks.map((chunk) => (
                                    <span key={chunk} className="whitespace-nowrap">{chunk}</span>
                                ))}
                                <span className="whitespace-nowrap">表示されます。</span>
                                {whereHintChunks.map((chunk) => (
                                    <span key={chunk} className="whitespace-nowrap">{chunk}</span>
                                ))}
                                <span className="whitespace-nowrap">見逃しても、</span>
                                <span className="whitespace-nowrap">下の「通知ログ」に</span>
                                <span className="whitespace-nowrap">履歴が残るので</span>
                                <span className="whitespace-nowrap">確認できます。</span>
                            </p>
                        </div>

                        {/* Connection status */}
                        <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                            <div className="p-3 sm:p-3.5 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
                                <p className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 mb-1">通知の許可</p>
                                <p className="text-[13px] sm:text-sm font-bold text-[#101410] dark:text-slate-100 whitespace-nowrap">
                                    {pushStatus === null
                                        ? '確認中…'
                                        : pushStatus.permission === 'granted'
                                            ? '許可済み'
                                            : pushStatus.permission === 'denied'
                                                ? 'ブロック中'
                                                : pushStatus.permission === 'unsupported'
                                                    ? '使えません'
                                                    : '未許可'}
                                </p>
                            </div>
                            <div className="p-3 sm:p-3.5 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
                                <p className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 mb-1">リマインダー</p>
                                <p className="text-[13px] sm:text-sm font-bold text-[#101410] dark:text-slate-100 whitespace-nowrap">
                                    {enabled ? 'ON' : 'OFF'}
                                </p>
                            </div>
                            <div className="p-3 sm:p-3.5 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
                                <p className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 mb-1">
                                    <span className="whitespace-nowrap">閉じている間の</span>
                                    <span className="whitespace-nowrap">通知（プッシュ）</span>
                                </p>
                                <p className="text-[13px] sm:text-sm font-bold text-[#101410] dark:text-slate-100 whitespace-nowrap">
                                    {pushStatus === null
                                        ? '確認中…'
                                        : !pushStatus.supported
                                            ? '使えません'
                                            : !pushStatus.configured
                                                ? '未設定です'
                                                : pushStatus.subscribed
                                                    ? '登録済み'
                                                    : '未登録'}
                                </p>
                            </div>
                        </div>
                            </div>
                        </details>
                    </div>
                    )}

                    {/* Settings */}
                    <div className="rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border border-[#d7e2c7] dark:border-slate-800 min-w-0 overflow-hidden">
                        <div className="flex items-center justify-between gap-3 mb-5">
                            <h2 className="text-lg sm:text-xl font-bold text-[#101410] dark:text-slate-100 whitespace-nowrap">通知設定</h2>
                            {!isGuest && flowState === 'done' && (
                                <button
                                    type="button"
                                    onClick={handleTestNotification}
                                    disabled={busy !== ''}
                                    className="btn-sub shrink-0 !h-9 !px-3.5 !text-xs"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    {busy === 'test' ? '送信しています…' : 'テスト通知を送る'}
                                </button>
                            )}
                        </div>

                        <div className="space-y-6">
                            {/* Enable/Disable */}
                            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
                                <div className="min-w-0">
                                    <h3 className="font-bold text-[#101410] dark:text-slate-100">リマインダーを有効にする</h3>
                                    <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400">期限が近づいたら通知を受け取る</p>
                                    {isGuest && (
                                        <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mt-1"><span className="whitespace-nowrap">デモモードでは通知は使えません。</span><span className="whitespace-nowrap">ログインすると設定できます。</span></p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleToggleEnabled(!enabled)}
                                    disabled={isGuest || !hasPermission}
                                    className={cn(
                                        "relative w-14 h-8 rounded-full transition-colors shrink-0",
                                        enabled && hasPermission && !isGuest ? "bg-[#08482d]" : "bg-[#d7e2c7] dark:bg-slate-700",
                                        (isGuest || !hasPermission) && "opacity-50 cursor-not-allowed"
                                    )}
                                >
                                    <div
                                        className={cn(
                                            "absolute top-1 w-6 h-6 bg-white rounded-full shadow-md transition-transform",
                                            enabled ? "translate-x-7" : "translate-x-1"
                                        )}
                                    />
                                </button>
                            </div>

                            {/* Days Before Deadline */}
                            <div>
                                <h3 className="font-bold text-[#101410] dark:text-slate-100 mb-1.5">通知タイミング</h3>
                                <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mb-3">
                                    手続きの期限の何日前に通知するか選択してください（サブスクは各項目の設定を使います）
                                </p>
                                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 sm:gap-3">
                                    {[0, 1, 3, 7, 14].map((day) => (
                                        <label
                                            key={day}
                                            className={cn(
                                                "flex items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all min-w-0",
                                                daysBeforeDeadline.includes(day)
                                                    ? "border-[#08482d] bg-[#edf3e3] text-[#08482d] dark:bg-emerald-950/30 dark:text-emerald-300"
                                                    : "border-[#d7e2c7] dark:border-slate-700 hover:border-[#08482d]"
                                            )}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={daysBeforeDeadline.includes(day)}
                                                onChange={(e) => handleDaysChange(day, e.target.checked)}
                                                className="w-4 h-4 rounded border-[#d7e2c7] text-[#08482d] focus:ring-[#08482d]/30"
                                            />
                                            <span className="text-sm font-medium">{day === 0 ? '当日' : `${day}日前`}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Notification Time */}
                            <div className="min-w-0">
                                <h3 className="font-bold text-[#101410] dark:text-slate-100 mb-1.5">通知時刻</h3>
                                <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mb-3">
                                    通知を受け取る時刻を設定してください
                                </p>
                                <div className="flex items-center gap-2.5 w-full sm:max-w-xs min-w-0">
                                    <Clock className="w-5 h-5 text-[#5e5e61] shrink-0" />
                                    <input
                                        type="time"
                                        value={notificationTime}
                                        onChange={(e) => handleTimeChange(e.target.value)}
                                        className="flex-1 w-full max-w-full min-w-0 h-11 sm:h-10 px-3.5 rounded-xl bg-[#fafcf7] dark:bg-slate-950 border border-[#d7e2c7] dark:border-slate-700 text-base sm:text-sm text-[#101410] dark:text-slate-100 focus:outline-none focus:border-[#08482d] focus:ring-2 focus:ring-[#08482d]/20"
                                    />
                                </div>
                            </div>

                        </div>
                    </div>




                    {/* Procedure reminders: deadlines in the catalog are
                        relative text （出生から14日以内…), so one anchor
                        date per event is all we ask for; concrete
                        deadlines and reminders are computed from it. */}
                    <div className="rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border border-[#d7e2c7] dark:border-slate-800 min-w-0 overflow-hidden">
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                            <h2 className="text-lg sm:text-xl font-bold text-[#101410] dark:text-slate-100 flex items-center gap-2 min-w-0">
                                <ListChecks className="w-5 h-5 text-[#08482d] dark:text-emerald-300 shrink-0" />
                                <span className="whitespace-nowrap">手続きリマインダー</span>
                            </h2>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={procedureEnabled}
                                aria-label="手続きリマインダー"
                                onClick={() => handleToggleProcedure(!procedureEnabled)}
                                className={cn(
                                    "relative w-14 h-8 rounded-full transition-colors shrink-0",
                                    procedureEnabled ? "bg-[#08482d]" : "bg-[#d7e2c7] dark:bg-slate-700"
                                )}
                            >
                                <div
                                    className={cn(
                                        "absolute top-1 w-6 h-6 bg-white rounded-full shadow-md transition-transform",
                                        procedureEnabled ? "translate-x-7" : "translate-x-1"
                                    )}
                                />
                            </button>
                        </div>
                        <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mb-3">
                            <span className="whitespace-nowrap">行事の日付を1つ入れるだけで、</span>
                            <span className="whitespace-nowrap">手続きの期限を計算して、</span>
                            <span className="whitespace-nowrap">上の通知タイミングでお知らせします。</span>
                            <span className="whitespace-nowrap">完了した手続きは自動で止まります。</span>
                            <span className="whitespace-nowrap">出産予定日・引越し予定日など、</span>
                            <span className="whitespace-nowrap">未来の予定日でも大丈夫です。</span>
                        </p>
                        {procedureEnabled && procedureCount > 0 && (
                            <p className="mb-3">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#dae7c7] dark:bg-emerald-900/50 text-xs font-bold text-[#08482d] dark:text-emerald-200">
                                    <Check className="w-3.5 h-3.5 shrink-0" />
                                    <span className="whitespace-nowrap">未完了の手続き{procedureCount}件を予約中</span>
                                </span>
                            </p>
                        )}
                        {procedureEnabled && anchorSuggestions.map((suggestion) => (
                            <div
                                key={suggestion.eventId}
                                className="mb-2.5 flex flex-wrap items-center gap-2.5 p-3.5 rounded-2xl bg-[#f6ecd8] dark:bg-amber-950/30 border border-[#e7d5b0] dark:border-amber-900/50 min-w-0"
                            >
                                <p className="flex-1 min-w-[180px] text-left text-xs sm:text-sm text-[#101410] dark:text-slate-100">
                                    <span className="whitespace-nowrap">{suggestion.sourceLabel}</span>
                                    <span className="whitespace-nowrap">（{formatAnchorDate(suggestion.dateStr)}）を</span>
                                    <span className="whitespace-nowrap">そのまま使えます。</span>
                                </p>
                                <button
                                    type="button"
                                    onClick={() => handleAnchorChange(suggestion.eventId, suggestion.dateStr)}
                                    className="btn-main !h-9 !px-4 !text-xs shrink-0"
                                >
                                    この日付を使う
                                </button>
                            </div>
                        ))}
                        <div className={cn("space-y-2.5", !procedureEnabled && "opacity-50 pointer-events-none")}>
                            {visibleProcedureRows.map((row) => {
                                const isSet = !!row.anchor;
                                return (
                                    <div
                                        key={row.eventId}
                                        className={cn(
                                            "relative p-3.5 rounded-2xl border min-w-0 cursor-pointer transition-colors text-left focus-within:ring-2 focus-within:ring-[#08482d]/25",
                                            isSet
                                                ? "bg-[#f2f7e8] dark:bg-emerald-950/30 border-[#b9d19b] dark:border-emerald-800 hover:border-[#08482d]/60"
                                                : "bg-[#fafcf7] dark:bg-slate-800/40 border-dashed border-[#c4d6ab] dark:border-slate-600 hover:border-[#08482d]/60"
                                        )}
                                    >
                                        {/* Whole row is the tap target: the native
                                            date input covers it invisibly, so iOS
                                            opens its date wheel and desktop
                                            Chrome opens its calendar via
                                            showPicker. */}
                                        <input
                                            type="date"
                                            aria-label={`${row.event?.title}の${row.anchorLabel}`}
                                            value={row.anchor}
                                            onChange={(e) => handleAnchorChange(row.eventId, e.target.value)}
                                            onClick={(e) => {
                                                try { e.currentTarget.showPicker(); } catch { /* already open */ }
                                            }}
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        />
                                        <div className="flex items-center gap-2.5 min-w-0 pointer-events-none">
                                            <p className="flex-1 min-w-0 text-left text-sm font-bold text-[#101410] dark:text-slate-100">
                                                {(row.event?.title ?? '').split('・').map((chunk, i, arr) => (
                                                    <span key={i} className="whitespace-nowrap">
                                                        {chunk}{i < arr.length - 1 ? '・' : ''}
                                                    </span>
                                                ))}
                                            </p>
                                            {isSet ? (
                                                <>
                                                    <span className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-600 text-xs font-bold text-[#5e5e61] dark:text-slate-300 shrink-0">
                                                        <Pencil className="w-3 h-3 shrink-0" />
                                                        変更
                                                    </span>
                                                    <button
                                                        type="button"
                                                        aria-label={`${row.event?.title}の${row.anchorLabel}を消去`}
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            handleAnchorChange(row.eventId, '');
                                                        }}
                                                        className="relative z-10 pointer-events-auto w-8 h-8 rounded-full flex items-center justify-center text-[#5e5e61] dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 shrink-0"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white dark:bg-slate-900 border border-[#08482d]/40 dark:border-emerald-700 text-xs font-bold text-[#08482d] dark:text-emerald-300 shrink-0">
                                                    <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                                                    日付を設定
                                                </span>
                                            )}
                                        </div>
                                        <div className="mt-1.5 min-w-0 pointer-events-none text-left">
                                            {isSet ? (
                                                <>
                                                    <p className="text-sm font-semibold text-[#08482d] dark:text-emerald-300">
                                                        <span className="whitespace-nowrap">{row.shortLabel}：</span>
                                                        <span className="whitespace-nowrap">{formatAnchorDate(row.anchor)}</span>
                                                    </p>
                                                    {procedureEnabled && (
                                                        row.targets.length > 0 ? (
                                                            <p className="text-xs text-[#5e5e61] dark:text-slate-400 mt-0.5">
                                                                <span className="whitespace-nowrap">未完了{row.targets.length}件を予約済み・</span>
                                                                {row.nextTarget ? (
                                                                    <>
                                                                        <span className="whitespace-nowrap">次の期限は{formatDeadlineDate(row.nextTarget.deadlineDate)}</span>
                                                                        <span className="whitespace-nowrap">「{row.nextTarget.task.title}」</span>
                                                                    </>
                                                                ) : (
                                                                    <span className="whitespace-nowrap">期限を過ぎた手続きがあります</span>
                                                                )}
                                                            </p>
                                                        ) : (
                                                            <p className="text-xs text-[#5e5e61] dark:text-slate-400 mt-0.5">
                                                                <span className="whitespace-nowrap">期限のある未完了の手続きは</span>
                                                                <span className="whitespace-nowrap">ありません</span>
                                                            </p>
                                                        )
                                                    )}
                                                </>
                                            ) : (
                                                <p className="text-xs text-[#5e5e61] dark:text-slate-400">
                                                    <span className="whitespace-nowrap">{row.shortLabel}を入れると、</span>
                                                    {/* Long task titles （確定申告（医療費控除・
                                                        ふるさと納税）) break at ・/（ boundaries,
                                                        never mid-phrase or past the frame. */}
                                                    {row.firstTitle.split(/(?<=・)|(?=（)/).map((chunk, i) => (
                                                        <span key={i} className="whitespace-nowrap">
                                                            {i === 0 ? `「${chunk}` : chunk}
                                                        </span>
                                                    ))}
                                                    {row.count > 1 ? (
                                                        <>
                                                            <span className="whitespace-nowrap">」など</span>
                                                            <span className="whitespace-nowrap">{row.count}件の期限を計算します</span>
                                                        </>
                                                    ) : (
                                                        <span className="whitespace-nowrap">」の期限を計算します</span>
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                            {setProcedureRows.length > 0 && unsetProcedureRows.length > 0 && (
                                <button
                                    type="button"
                                    aria-expanded={showAllProcedureEvents}
                                    onClick={() => setShowAllProcedureEvents(!showAllProcedureEvents)}
                                    className="btn-sub w-full !h-11 text-sm"
                                >
                                    {showAllProcedureEvents
                                        ? '他の行事を閉じる'
                                        : `他の行事も設定する（あと${unsetProcedureRows.length}件）`}
                                    <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", showAllProcedureEvents && "rotate-180")} />
                                </button>
                            )}
                        </div>
                        {procedureEnabled && <ProcedureDeadlineList />}
                        <p className="text-[11px] text-[#5e5e61] dark:text-slate-400 mt-3">
                            <span className="whitespace-nowrap">受験・マイホーム売買は</span>
                            <span className="whitespace-nowrap">期限が日付で決まらないため対象外です。</span>
                        </p>
                    </div>

                    {/* Notification status + log: OS banners are easy
                        to miss, so what was sent (and what failed)
                        stays visible inside the app. */}
                    <div
                        ref={logSectionRef}
                        className={cn(
                            "rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border min-w-0 overflow-hidden scroll-mt-20 transition-shadow duration-500",
                            highlightLog
                                ? "border-[#08482d] ring-4 ring-[#dae7c7] dark:ring-emerald-900"
                                : "border-[#d7e2c7] dark:border-slate-800"
                        )}
                    >
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                            <h2 className="text-lg sm:text-xl font-bold text-[#101410] dark:text-slate-100 flex items-center gap-2 min-w-0">
                                <History className="w-5 h-5 text-[#08482d] dark:text-emerald-300 shrink-0" />
                                <span className="whitespace-nowrap">通知ログ</span>
                            </h2>
                            {notificationLog.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleClearLog}
                                    className="btn-sub shrink-0 !h-9 !px-3.5 !text-xs"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    ログを消去
                                </button>
                            )}
                        </div>
                        <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mb-4">
                            <span className="whitespace-nowrap">この端末で送信・受信した通知と、</span>
                            <span className="whitespace-nowrap">失敗した理由が残ります。</span>
                            <span className="whitespace-nowrap">端末の通知を見逃しても、</span>
                            <span className="whitespace-nowrap">ここで確認できます。</span>
                        </p>

                        {notificationLog.length > 0 ? (
                            <div className="space-y-2.5">
                                {notificationLog.map((entry) => (
                                    <div
                                        key={entry.id}
                                        className="p-3.5 sm:p-4 rounded-xl bg-[#fafcf7] dark:bg-slate-800/40 border border-[#d7e2c7] dark:border-slate-700 min-w-0"
                                    >
                                        <div className="flex items-center gap-2 flex-wrap mb-1.5">
                                            <span
                                                className={cn(
                                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap",
                                                    entry.status === 'shown'
                                                        ? "bg-[#dae7c7] text-[#08482d] dark:bg-emerald-950/50 dark:text-emerald-300"
                                                        : "bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950/40 dark:text-amber-300"
                                                )}
                                            >
                                                {entry.status === 'shown'
                                                    ? <Check className="w-3 h-3" />
                                                    : <X className="w-3 h-3" />}
                                                {entry.status === 'shown' ? '表示済み' : '失敗'}
                                            </span>
                                            <span className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 whitespace-nowrap">
                                                {entry.kind === 'test'
                                                    ? 'テスト通知'
                                                    : entry.kind === 'push'
                                                        ? 'プッシュ通知'
                                                        : entry.kind === 'procedure'
                                                            ? '手続き'
                                                            : 'サブスク'}
                                            </span>
                                            <span className="text-[11px] text-[#5e5e61] dark:text-slate-400 whitespace-nowrap ml-auto">
                                                {new Date(entry.at).toLocaleString('ja-JP', {
                                                    month: 'long',
                                                    day: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}
                                            </span>
                                        </div>
                                        <p className="text-sm font-bold text-[#101410] dark:text-slate-100 break-words">
                                            {entry.title}
                                        </p>
                                        {entry.body && (
                                            <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 whitespace-pre-line break-words mt-0.5">
                                                {entry.body}
                                            </p>
                                        )}
                                        {entry.status === 'failed' && entry.reason && (
                                            <p className="text-xs sm:text-sm text-[#9a631d] dark:text-amber-300 break-words mt-1">
                                                理由：{entry.reason}
                                            </p>
                                        )}
                                        {entry.taskId && (entry.eventId ?? eventIdForTask(entry.taskId)) && (
                                            <button
                                                type="button"
                                                onClick={() => openProcedureTask(
                                                    entry.eventId ?? eventIdForTask(entry.taskId!)!,
                                                    entry.taskId!
                                                )}
                                                className="btn-sub !h-8 !px-3 !text-xs mt-2"
                                            >
                                                この手続きを開く
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8">
                                <div className="w-12 h-12 rounded-full bg-[#edf3e3] dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                                    <History className="w-6 h-6 text-[#08482d]/50 dark:text-emerald-300/50" />
                                </div>
                                <p className="text-sm text-[#5e5e61] dark:text-slate-400">
                                    <span className="whitespace-nowrap">まだ通知の記録はありません。</span>
                                    <span className="whitespace-nowrap">テスト通知を送ると、</span>
                                    <span className="whitespace-nowrap">ここに残ります。</span>
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Upcoming Reminders */}
                    <div className="glass-medium rounded-3xl p-6 border border-border/50 shadow-soft">
                        <h2 className="text-xl font-bold mb-6">予定されているリマインダー</h2>

                        {upcomingReminders.length > 0 ? (
                            <div className="space-y-3">
                                {Array.from(
                                    upcomingReminders.reduce((acc, reminder) => {
                                        const key = `${reminder.type}-${reminder.targetId}`;
                                        if (!acc.has(key)) {
                                            acc.set(key, { ...reminder, allReminders: [] });
                                        }
                                        acc.get(key).allReminders.push(reminder);
                                        return acc;
                                    }, new Map())
                                        .values()
                                ).map((group: any) => (
                                    <div
                                        key={group.id}
                                        className="p-4 rounded-xl bg-muted/30 border border-border/50"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-bold text-foreground mb-1 break-words">
                                                    {group.title}
                                                </h3>
                                                <p className="text-sm text-muted-foreground mb-2 break-words">
                                                    {group.type === 'task' && group.deadlineDate
                                                        ? `手続きの期限: ${new Date(`${group.deadlineDate}T00:00:00`).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' })}（${group.deadline}）`
                                                        : `期限: ${group.deadline}`}
                                                </p>
                                                <div className="flex flex-col gap-1">
                                                    {group.allReminders.sort((a: any, b: any) => new Date(a.reminderDate).getTime() - new Date(b.reminderDate).getTime()).map((r: any) => (
                                                        <div key={r.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                                                            <Clock className="w-3 h-3" />
                                                            <span>
                                                                {new Date(r.reminderDate).toLocaleString('ja-JP', {
                                                                    month: 'long',
                                                                    day: 'numeric',
                                                                    hour: '2-digit',
                                                                    minute: '2-digit',
                                                                })}
                                                                に通知
                                                                {r.sent && <span className="ml-2 text-green-600">(送信済み)</span>}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-2">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-8 px-3 text-muted-foreground hover:bg-destructive/10 hover:text-destructive gap-1 rounded-full border border-border hover:border-destructive/30"
                                                    onClick={() => handleToggleReminder(group)}
                                                >
                                                    <BellOff className="w-3 h-3 fill-current" />
                                                    <span className="text-xs font-bold">通知OFF</span>
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-8">
                                <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-3">
                                    <BellOff className="w-6 h-6 text-muted-foreground/50" />
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    予定されているリマインダーはありません
                                </p>
                            </div>
                        )}
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
