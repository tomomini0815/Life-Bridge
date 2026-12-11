import { useState, useMemo, useEffect, useRef } from 'react';
import { Subscription, SUBSCRIPTION_CATEGORIES, SubscriptionCategory } from '@/types/subscription';
import { Plus, Trash2, Edit2, AlertTriangle, TrendingUp, PieChart, ExternalLink, Calendar as CalendarIcon, Wallet, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { subscriptionService } from '@/services/SubscriptionService';
import { notificationService } from '@/services/NotificationService';
import { useAuth } from '@/contexts/AuthContext';

const BRAND_DOMAINS: Record<string, string> = {
    'amazon': 'amazon.co.jp',
    'prime': 'amazon.co.jp',
    'aws': 'aws.amazon.com',
    'netflix': 'netflix.com',
    'hulu': 'hulu.jp',
    'disney': 'disneyplus.com',
    'youtube': 'youtube.com',
    'google': 'google.com',
    'apple': 'apple.com',
    'icloud': 'apple.com',
    'spotify': 'spotify.com',
    'adobe': 'adobe.com',
    'creative': 'adobe.com',
    'microsoft': 'microsoft.com',
    'office': 'office.com',
    'chatgpt': 'openai.com',
    'openai': 'openai.com',
    'claude': 'anthropic.com',
    'github': 'github.com',
    'notion': 'notion.so',
    'slack': 'slack.com',
    'zoom': 'zoom.us',
    'nintendo': 'nintendo.co.jp',
    'playstation': 'playstation.com',
    'xbox': 'xbox.com',
    'dropbox': 'dropbox.com',
    'evernote': 'evernote.com',
    'deepl': 'deepl.com',
    'canva': 'canva.com',
    'cookpad': 'cookpad.com',
    'udemy': 'udemy.com',
};

const getBrandIconUrl = (name: string): string | null => {
    const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, '');
    const searchName = normalize(name);

    // Direct match check first
    for (const [key, domain] of Object.entries(BRAND_DOMAINS)) {
        if (searchName.includes(key)) {
            return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
        }
    }
    return null;
};

export function SubscriptionManager() {
    const { user } = useAuth();
    const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null);
    const [reminderSettings, setReminderSettings] = useState<number[]>([0, 1, 3]); // Default: Today, Yesterday, 3 days before
    const [filterReview, setFilterReview] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const submittingRef = useRef(false);

    // Reset reminders when modal opens/closes or editing changes
    useEffect(() => {
        if (isModalOpen) {
            if (editingSubscription && editingSubscription.reminderDays) {
                setReminderSettings(editingSubscription.reminderDays);
            } else if (editingSubscription) {
                // Default for existing subs without settings
                setReminderSettings([0, 1, 3]);
            } else {
                // Default for new subs
                setReminderSettings([0, 1, 3]);
            }
        }
    }, [isModalOpen, editingSubscription]);

    const toggleReminder = (day: number) => {
        setReminderSettings(prev =>
            prev.includes(day)
                ? prev.filter(d => d !== day)
                : [...prev, day]
        );
    };

    // Initial load and event listener
    useEffect(() => {
        if (user) {
            subscriptionService.setUser(user.id);
        }
        setSubscriptions(subscriptionService.getSubscriptions());

        const handleChange = (e: CustomEvent<Subscription[]>) => {
            setSubscriptions(e.detail);
        };

        const handleNavigate = (e: CustomEvent<{ subscriptionId: string }>) => {
            const sub = subscriptionService.getSubscriptions().find(s => s.id === e.detail.subscriptionId);
            if (sub) {
                setEditingSubscription(sub);
                setIsModalOpen(true);
            }
        };

        window.addEventListener('subscriptionsChanged', handleChange as EventListener);
        window.addEventListener('navigate-to-subscription', handleNavigate as EventListener);

        return () => {
            window.removeEventListener('subscriptionsChanged', handleChange as EventListener);
            window.removeEventListener('navigate-to-subscription', handleNavigate as EventListener);
        };
    }, []);



    // Stats Calculation
    const stats = useMemo(() => {
        let monthlyTotal = 0;
        let yearlyTotal = 0;
        const categoryTotals: Record<string, number> = {};

        subscriptions.forEach(sub => {
            let monthlyAmount = sub.amount;
            if (sub.currency === 'USD') {
                monthlyAmount = sub.amount * 150; // Simple USD to JPY conversion
            }

            if (sub.billingCycle === 'yearly') {
                monthlyAmount = monthlyAmount / 12;
            }

            monthlyTotal += monthlyAmount;
            yearlyTotal += (sub.billingCycle === 'yearly' ? (sub.currency === 'USD' ? sub.amount * 150 : sub.amount) : monthlyAmount * 12);

            categoryTotals[sub.category] = (categoryTotals[sub.category] || 0) + monthlyAmount;
        });

        return { monthlyTotal, yearlyTotal, categoryTotals };
    }, [subscriptions]);

    const handleDelete = async (id: string) => {
        await subscriptionService.deleteSubscription(id);
        toast.success('サブスクリプションを削除しました');
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        // The dialog stays open while the insert is in flight, so a
        // double-tap (or tap + Enter) submitted twice and created
        // two identical subscriptions. Ignore re-entry until done.
        if (submittingRef.current) return;
        submittingRef.current = true;
        setIsSubmitting(true);
        try {
        const formData = new FormData(e.currentTarget);

        const subData = {
            name: formData.get('name') as string,
            amount: Number(formData.get('amount')),
            currency: formData.get('currency') as 'JPY' | 'USD',
            billingCycle: formData.get('billingCycle') as 'monthly' | 'yearly',
            nextPaymentDate: formData.get('nextPaymentDate') as string,
            category: formData.get('category') as SubscriptionCategory,
            isEssential: formData.get('isEssential') === 'on',
            reminderDays: reminderSettings,
        };

        if (editingSubscription) {
            await subscriptionService.updateSubscription(editingSubscription.id, subData);
            toast.success('サブスクリプションを更新しました');
        } else {
            await subscriptionService.addSubscription(subData);
            toast.success('サブスクリプションを追加しました');
        }

        setIsModalOpen(false);
        setEditingSubscription(null);
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    const openAddModal = () => {
        setEditingSubscription(null);
        setIsModalOpen(true);
    };

    const openEditModal = (sub: Subscription) => {
        setEditingSubscription(sub);
        setIsModalOpen(true);
    };

    return (
        <div className="space-y-6">
            {/* Studio Dashboard Cards (Mobile: 2-col top + full-width bottom, Desktop: 3-col) */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                <div className="rounded-[18px] sm:rounded-[22px] bg-[#08482d] text-[#f5f8ef] p-4 sm:p-6 flex flex-col justify-between">
                    <span className="text-[11px] sm:text-xs font-semibold text-[#dae7c7] mb-1.5">月額固定費（概算）</span>
                    <div className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] tabular-nums">
                        ¥{Math.round(stats.monthlyTotal).toLocaleString()}
                    </div>
                    <p className="text-[11px] sm:text-xs mt-1.5 text-[#dae7c7]/90 tabular-nums">
                        年間: ¥{Math.round(stats.yearlyTotal).toLocaleString()}
                    </p>
                </div>

                <div className="rounded-[18px] sm:rounded-[22px] bg-[#e6efdb] dark:bg-slate-800/80 p-4 sm:p-6 border border-[#c8d8b4] dark:border-slate-700">
                    <span className="text-[11px] sm:text-xs font-semibold text-[#475343] dark:text-slate-300 block mb-2.5 sm:mb-4">
                        カテゴリー分析
                    </span>
                    <div className="space-y-2 sm:space-y-3">
                        {Object.entries(stats.categoryTotals)
                            .sort(([, a], [, b]) => b - a)
                            .slice(0, 3)
                            .map(([cat, amount]) => (
                                <div key={cat} className="flex items-center justify-between text-xs sm:text-sm gap-1">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#08482d] shrink-0" />
                                        <span className="text-[#101410] dark:text-slate-200 truncate">{SUBSCRIPTION_CATEGORIES[cat as SubscriptionCategory].label}</span>
                                    </div>
                                    <span className="font-semibold text-[#101410] dark:text-slate-100 tabular-nums shrink-0">¥{Math.round(amount).toLocaleString()}</span>
                                </div>
                            ))}
                    </div>
                </div>

                <div className="col-span-2 md:col-span-1 rounded-[18px] sm:rounded-[22px] bg-[#f3e3c3] dark:bg-amber-950/35 p-4 sm:p-6 border border-[#e2cb9c] dark:border-amber-900/40 flex flex-col justify-between">
                    <div>
                        <span className="text-xs font-bold text-[#9a631d] dark:text-amber-300 block mb-2">
                            コスト最適化の提案
                        </span>
                        <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-300 leading-relaxed mb-4">
                            エンタメ系の支出が全体の{stats.monthlyTotal > 0 ? Math.round((stats.categoryTotals['entertainment'] || 0) / stats.monthlyTotal * 100) : 0}%を占めています。
                        </p>
                    </div>
                    <button
                        type="button"
                        className={cn(
                            "w-full h-9 rounded-full text-xs font-semibold transition-colors border",
                            filterReview
                                ? "bg-[#b87a2b] border-[#b87a2b] text-white"
                                : "bg-white dark:bg-slate-800 border-[#e7d5b0] dark:border-amber-900/40 text-[#9a631d] dark:text-amber-300 hover:bg-[#f6ecd8]"
                        )}
                        onClick={() => setFilterReview(!filterReview)}
                    >
                        {filterReview ? '全て表示' : '見直しリストを確認'}
                    </button>
                </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#101410] dark:text-slate-100">登録済みサブスクリプション</h2>
                <div className="flex items-center gap-2">

                    <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                        <DialogTrigger asChild>
                            <Button
                                onClick={openAddModal}
                                className="rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] px-5 h-9 text-xs font-semibold shadow-none"
                            >
                                <Plus className="w-4 h-4 mr-2" /> 追加する
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[440px] bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800">
                            <DialogHeader className="text-left pr-6">
                                <DialogTitle className="text-[#101410] dark:text-slate-100">
                                    {editingSubscription ? 'サブスクリプションを編集' : 'サブスクリプションを追加'}
                                </DialogTitle>
                            </DialogHeader>
                            <form onSubmit={handleSubmit} className="space-y-4 py-2">
                                <div className="space-y-1.5 min-w-0">
                                    <Label htmlFor="name">サービス名</Label>
                                    <Input
                                        id="name"
                                        name="name"
                                        required
                                        placeholder="例: Netflix"
                                        className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                        defaultValue={editingSubscription?.name}
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1.5 min-w-0">
                                        <Label htmlFor="amount">金額</Label>
                                        <Input
                                            id="amount"
                                            name="amount"
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            required
                                            placeholder="1000"
                                            className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                            defaultValue={editingSubscription?.amount}
                                        />
                                    </div>
                                    <div className="space-y-1.5 min-w-0">
                                        <Label htmlFor="currency">通貨</Label>
                                        <Select name="currency" defaultValue={editingSubscription?.currency || "JPY"}>
                                            <SelectTrigger className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="JPY">JPY (¥)</SelectItem>
                                                <SelectItem value="USD">USD ($)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="space-y-1.5 min-w-0">
                                        <Label htmlFor="billingCycle">支払いサイクル</Label>
                                        <Select name="billingCycle" defaultValue={editingSubscription?.billingCycle || "monthly"}>
                                            <SelectTrigger className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="monthly">月払い</SelectItem>
                                                <SelectItem value="yearly">年払い</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5 min-w-0 overflow-hidden">
                                        <Label htmlFor="nextPaymentDate">次回更新日</Label>
                                        <Input
                                            id="nextPaymentDate"
                                            name="nextPaymentDate"
                                            type="date"
                                            required
                                            className="w-full max-w-full min-w-0 h-11 sm:h-10 text-base sm:text-sm bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                            defaultValue={editingSubscription?.nextPaymentDate}
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1.5 min-w-0">
                                    <Label htmlFor="category">カテゴリー</Label>
                                    <Select name="category" defaultValue={editingSubscription?.category || "entertainment"}>
                                        <SelectTrigger className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {Object.entries(SUBSCRIPTION_CATEGORIES).map(([key, info]) => (
                                                <SelectItem key={key} value={key}>{info.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2.5 pt-1">
                                    <Label>通知タイミング</Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { day: 0, label: '当日' },
                                            { day: 1, label: '1日前' },
                                            { day: 3, label: '3日前' },
                                            { day: 7, label: '1週間前' }
                                        ].map((option) => (
                                            <label key={option.day} htmlFor={`reminder-${option.day}`} className="flex items-center space-x-2 p-2.5 rounded-xl border border-[#d7e2c7] dark:border-slate-700 bg-[#fafcf7] dark:bg-slate-950 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    id={`reminder-${option.day}`}
                                                    checked={reminderSettings.includes(option.day)}
                                                    onChange={() => toggleReminder(option.day)}
                                                    className="w-4 h-4 rounded border-[#d7e2c7] text-[#08482d] focus:ring-[#08482d]"
                                                />
                                                <span className="text-sm font-normal">
                                                    {option.label}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                <label htmlFor="isEssential" className="flex items-center gap-2.5 pt-1 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        id="isEssential"
                                        name="isEssential"
                                        className="w-4 h-4 rounded border-[#d7e2c7] text-[#08482d] focus:ring-[#08482d]"
                                        defaultChecked={editingSubscription?.isEssential}
                                    />
                                    <span className="text-sm">必須サービスとしてマーク（生活に不可欠）</span>
                                </label>
                                <DialogFooter className="pt-2">
                                    <Button type="submit" disabled={isSubmitting} className="w-full h-11 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] font-semibold">
                                        {isSubmitting ? '保存しています…' : editingSubscription ? '更新する' : '登録する'}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Subscription List */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {subscriptions.filter(sub => !filterReview || !sub.isEssential).map((sub) => (
                    <div key={sub.id} className="group relative bg-white/60 dark:bg-card/40 backdrop-blur-sm border border-border/50 rounded-2xl p-3.5 sm:p-5 hover:border-primary/30 transition-all duration-300 hover:shadow-md">
                        <div className="flex items-start justify-between mb-3 sm:mb-4">
                            <div className={cn(
                                "w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-lg sm:text-xl font-bold shadow-sm overflow-hidden shrink-0",
                                SUBSCRIPTION_CATEGORIES[sub.category].color,
                                getBrandIconUrl(sub.name) ? "bg-white p-2" : ""
                            )}>
                                {getBrandIconUrl(sub.name) ? (
                                    <img
                                        src={getBrandIconUrl(sub.name)!}
                                        alt={sub.name}
                                        className="w-full h-full object-contain"
                                        onError={(e) => {
                                            // Fallback to text if image fails to load
                                            e.currentTarget.style.display = 'none';
                                            e.currentTarget.parentElement!.innerText = sub.name.charAt(0);
                                        }}
                                    />
                                ) : (
                                    sub.name.charAt(0)
                                )}
                            </div>
                            <div className="flex gap-0.5 sm:gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:text-primary"
                                    onClick={() => openEditModal(sub)}
                                >
                                    <Edit2 className="w-4 h-4" />
                                </Button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent className="glass-medium">
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>サブスクリプションの削除</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                「{sub.name}」を削除してもよろしいですか？<br />
                                                この操作は取り消せません。
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>キャンセル</AlertDialogCancel>
                                            <AlertDialogAction
                                                onClick={() => handleDelete(sub.id)}
                                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                            >
                                                削除する
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </div>

                        <div className="mb-3 sm:mb-4 min-w-0">
                            <h3 className="font-bold text-[15px] sm:text-lg mb-1 line-clamp-2 leading-tight break-words" title={sub.name}>{sub.name}</h3>
                            <div className="flex items-baseline gap-1">
                                <span className="text-lg sm:text-xl font-bold font-mono tabular-nums whitespace-nowrap">
                                    {sub.currency === 'JPY' ? '¥' : '$'}{sub.amount.toLocaleString()}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    / {sub.billingCycle === 'monthly' ? '月' : '年'}
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground pt-3 border-t border-border/30">
                            <div className="flex items-center gap-1.5">
                                <CalendarIcon className="w-3.5 h-3.5" />
                                <span className="whitespace-nowrap tabular-nums">次回: {sub.nextPaymentDate}</span>
                            </div>
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "h-7 px-3 text-xs font-medium transition-all gap-1.5 rounded-full",
                                        (sub.reminderDays === undefined || sub.reminderDays.length > 0)
                                            ? "bg-primary/15 text-primary hover:bg-primary/25 border border-primary/20"
                                            : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground hover:border-gray-300 border border-transparent"
                                    )}
                                    onClick={async () => {
                                        const newReminders = (sub.reminderDays === undefined || sub.reminderDays.length > 0) ? [] : [0, 1, 3];
                                        await subscriptionService.updateSubscription(sub.id, { reminderDays: newReminders });
                                        toast.success(newReminders.length > 0 ? 'リマインダーをONにしました' : 'リマインダーをOFFにしました');
                                    }}
                                >
                                    <Bell className={cn("w-3 h-3", (sub.reminderDays === undefined || sub.reminderDays.length > 0) && "fill-current")} />
                                    {(sub.reminderDays === undefined || sub.reminderDays.length > 0) ? "通知ON" : "通知OFF"}
                                </Button>
                                {!sub.isEssential && (
                                    <span className="flex items-center gap-1 text-[#08482d] bg-[#dae7c7] px-2 py-0.5 rounded-full dark:bg-emerald-950/60 dark:text-emerald-300">
                                        <AlertTriangle className="w-3 h-3" /> 見直し候補
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
