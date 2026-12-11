import { useState, useEffect } from 'react';
import { notificationService, ScheduledReminder } from '@/services/NotificationService';
import { subscribePush, unsubscribePush } from '@/services/PushService';
import { subscriptionService } from '@/services/SubscriptionService';
import { cn } from '@/lib/utils';
import { Bell, BellOff, Clock, Check, X, AlertCircle, CreditCard } from 'lucide-react';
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

    useEffect(() => {
        loadSettings();
        checkPermission();
        loadReminders();

        const handleSubsChange = () => loadReminders();
        window.addEventListener('subscriptionsChanged', handleSubsChange);
        return () => window.removeEventListener('subscriptionsChanged', handleSubsChange);
    }, []);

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
        setShowPermissionBanner(false);
        if (granted) {
            handleToggleEnabled(true);
        }
    };

    const handleTestNotification = async () => {
        if (!('Notification' in window)) {
            toast.error('このブラウザ・環境では通知が使えません（iPhoneはホーム画面に追加したアプリから開いてください）');
            return;
        }
        if (Notification.permission !== 'granted') {
            toast.error('通知が許可されていません');
            return;
        }
        if (!enabled) {
            toast.error('リマインダーがOFFになっています');
            return;
        }
        const shown = await notificationService.sendTestNotification();
        if (shown) {
            toast.success('テスト通知を送信しました。画面上部または通知センターを確認してください');
        } else {
            toast.error('通知を表示できませんでした。端末の通知設定を確認してください');
        }
    };

    const handleToggleEnabled = (value: boolean) => {
        setEnabled(value);
        notificationService.updateSettings({ enabled: value });
        // Keep the Web Push subscription in step with the toggle,
        // so background delivery starts/stops with it.
        if (value) {
            subscribePush();
        } else {
            unsubscribePush();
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
