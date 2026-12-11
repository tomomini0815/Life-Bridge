import { useState, useEffect } from 'react';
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
import { cn } from '@/lib/utils';
import { Bell, BellOff, Clock, Check, X, AlertCircle, CreditCard, History, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SubscriptionManager } from './SubscriptionManager';
import { toast } from 'sonner';

export function ReminderSettings() {
    const [enabled, setEnabled] = useState(false);
    const [hasPermission, setHasPermission] = useState(false);
    const [daysBeforeDeadline, setDaysBeforeDeadline] = useState<number[]>([1, 3, 7]);
    const [notificationTime, setNotificationTime] = useState('09:00');
    const [upcomingReminders, setUpcomingReminders] = useState<ScheduledReminder[]>([]);
    const [showPermissionBanner, setShowPermissionBanner] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [notificationLog, setNotificationLog] = useState<NotificationLogEntry[]>([]);
    const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);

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
        window.addEventListener('focus', handleFocus);
        return () => {
            window.removeEventListener('subscriptionsChanged', handleSubsChange);
            unsubscribeLog();
            window.removeEventListener('focus', handleFocus);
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

    const handleRequestPermission = async () => {
        const granted = await notificationService.requestPermission();
        setHasPermission(granted);
        // Reflect a refusal right away: previously the banner
        // just vanished and the blocked state only appeared
        // after a reload, leaving a dead toggle with no reason.
        checkPermission();
        loadNotificationLog();
        if (granted) {
            handleToggleEnabled(true);
        }
    };

    const handleTestNotification = async () => {
        // sendTestNotification records every outcome (including
        // permission/OFF failures) in the notification log below.
        const shown = await notificationService.sendTestNotification();
        checkPermission();
        if (shown) {
            toast.success('テスト通知を送信しました。画面上部または通知センターを確認してください');
        } else if (!('Notification' in window)) {
            toast.error('このブラウザ・環境では通知が使えません（iPhoneはホーム画面に追加したアプリから開いてください）');
        } else if (Notification.permission !== 'granted') {
            toast.error('通知が許可されていません。下の通知ログにも記録しました');
        } else if (!enabled) {
            toast.error('リマインダーがOFFになっています');
        } else {
            toast.error('通知を表示できませんでした。端末の通知設定を確認してください');
        }
    };

    const handleToggleEnabled = async (value: boolean) => {
        setEnabled(value);
        notificationService.updateSettings({ enabled: value });
        // Keep the Web Push subscription in step with the toggle,
        // so background delivery starts/stops with it. Await the
        // result and surface failures: previously registration
        // could fail silently while the toggle looked ON.
        if (value) {
            const result = await subscribePush();
            if (!result.ok) {
                addNotificationLog({
                    kind: 'push',
                    title: 'プッシュ通知の登録',
                    body: 'アプリを閉じている間の通知を受け取るための登録です',
                    status: 'failed',
                    reason: result.reason,
                });
                toast.error('プッシュ通知を登録できませんでした。下の通知ログを確認してください');
            }
        } else {
            await unsubscribePush();
        }
        loadNotificationLog();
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
                    {/* Permission Banner */}
                    {showPermissionBanner && (
                        <div className="glass-medium rounded-2xl p-6 border-2 border-amber-200/50 bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-900/10 dark:to-orange-900/10">
                            <div className="flex items-start gap-4">
                                <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                    <AlertCircle className="w-5 h-5 text-amber-600" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-bold text-foreground mb-1">通知の許可が必要です</h3>
                                    <p className="text-sm text-muted-foreground mb-3">
                                        期限リマインダーを受け取るには、ブラウザの通知を許可してください。
                                    </p>
                                    <Button onClick={handleRequestPermission} size="sm">
                                        <Bell className="w-4 h-4 mr-2" />
                                        通知を許可する
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Denied Banner: permission was refused in the
                        browser, so the toggle alone can never work */}
                    {permissionDenied && (
                        <div className="glass-medium rounded-2xl p-6 border-2 border-red-200/60 bg-gradient-to-br from-red-50/60 to-orange-50/50 dark:from-red-900/10 dark:to-orange-900/10">
                            <div className="flex items-start gap-4">
                                <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center flex-shrink-0">
                                    <BellOff className="w-5 h-5 text-red-600" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-bold text-foreground mb-1">通知がブロックされています</h3>
                                    <p className="text-sm text-muted-foreground">
                                        ブラウザでこのサイトの通知が拒否されているため、リマインダーは届きません。アドレスバー左のサイト設定から「通知」を許可して、このページを再読み込みしてください。
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Settings */}
                    <div className="rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border border-[#d7e2c7] dark:border-slate-800 min-w-0 overflow-hidden">
                        <h2 className="text-lg sm:text-xl font-bold mb-5 text-[#101410] dark:text-slate-100">通知設定</h2>

                        <div className="space-y-6">
                            {/* Enable/Disable */}
                            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
                                <div className="min-w-0">
                                    <h3 className="font-bold text-[#101410] dark:text-slate-100">リマインダーを有効にする</h3>
                                    <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400">期限が近づいたら通知を受け取る</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleToggleEnabled(!enabled)}
                                    disabled={!hasPermission}
                                    className={cn(
                                        "relative w-14 h-8 rounded-full transition-colors shrink-0",
                                        enabled && hasPermission ? "bg-[#08482d]" : "bg-[#d7e2c7] dark:bg-slate-700",
                                        !hasPermission && "opacity-50 cursor-not-allowed"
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
                                    期限の何日前に通知するか選択してください
                                </p>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                                    {[1, 3, 7, 14].map((day) => (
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
                                            <span className="text-sm font-medium">{day}日前</span>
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

                            {/* Test Notification */}
                            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
                                <div className="min-w-0">
                                    <h3 className="font-bold text-[#101410] dark:text-slate-100">通知テスト</h3>
                                    <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400">実際に通知が届くか確認できます</p>
                                </div>
                                <Button onClick={handleTestNotification} size="sm" className="shrink-0 rounded-full">
                                    <Bell className="w-4 h-4 mr-2" />
                                    テスト通知を送信
                                </Button>
                            </div>
                        </div>
                    </div>


                    {/* Notification status + log: OS banners are easy
                        to miss, so what was sent (and what failed)
                        stays visible inside the app. */}
                    <div className="rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border border-[#d7e2c7] dark:border-slate-800 min-w-0 overflow-hidden">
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

                        {/* Connection status */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                            <div className="p-3.5 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
                                <p className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 mb-1">通知の許可</p>
                                <p className="text-sm font-bold text-[#101410] dark:text-slate-100">
                                    {pushStatus === null
                                        ? '確認中…'
                                        : pushStatus.permission === 'granted'
                                            ? '許可されています'
                                            : pushStatus.permission === 'denied'
                                                ? 'ブロックされています'
                                                : pushStatus.permission === 'unsupported'
                                                    ? 'この環境では使えません'
                                                    : 'まだ許可されていません'}
                                </p>
                            </div>
                            <div className="p-3.5 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
                                <p className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 mb-1">リマインダー</p>
                                <p className="text-sm font-bold text-[#101410] dark:text-slate-100">
                                    {enabled ? 'ON' : 'OFF'}
                                </p>
                            </div>
                            <div className="p-3.5 rounded-xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700 min-w-0">
                                <p className="text-[11px] font-semibold text-[#5e5e61] dark:text-slate-400 mb-1">
                                    <span className="whitespace-nowrap">閉じている間の通知</span>
                                    <span className="whitespace-nowrap">（プッシュ）</span>
                                </p>
                                <p className="text-sm font-bold text-[#101410] dark:text-slate-100">
                                    {pushStatus === null
                                        ? '確認中…'
                                        : !pushStatus.supported
                                            ? 'この環境では使えません'
                                            : !pushStatus.configured
                                                ? '未設定です'
                                                : pushStatus.subscribed
                                                    ? 'この端末に登録済み'
                                                    : 'この端末は未登録'}
                                </p>
                            </div>
                        </div>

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
                                                        : 'リマインダー'}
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
                                        <div className="flex items-start justify-between">
                                            <div className="flex-1">
                                                <h3 className="font-bold text-foreground mb-1">
                                                    {group.title}
                                                </h3>
                                                <p className="text-sm text-muted-foreground mb-2">
                                                    期限: {group.deadline}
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
