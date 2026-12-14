import { useState, useEffect, useRef, useCallback } from 'react';
import { Settings as SettingsIcon, EyeOff, Check, Heart, Baby, Briefcase, Rocket, Home, HandHeart, StickyNote, Calculator, Bell, Calendar, HeartCrack, GraduationCap, Truck, PiggyBank, Building2, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/ui/numeric-input';
import { User, Moon, Sun, Trash2, RefreshCw, CreditCard, Users, Briefcase as BriefcaseIcon } from 'lucide-react';
import { profileService } from '@/services/ProfileService';
import { useAuth } from '@/contexts/AuthContext';
import { UserProfile } from '@/types/benefit';

interface MenuVisibilitySettings {
    marriage: boolean;
    birth: boolean;
    divorce: boolean;
    exam: boolean;
    job: boolean;
    startup: boolean;
    moving: boolean;
    finance: boolean;
    care: boolean;
    inheritance: boolean;
    scheduler: boolean;
    decision: boolean;
    memos: boolean;
    benefits: boolean;
    reminders: boolean;
    homePurchase: boolean;
}

const MENU_ITEMS = [
    { id: 'marriage', label: '結婚', icon: <Heart className="w-4 h-4" />, category: 'events' },
    { id: 'birth', label: '出産', icon: <Baby className="w-4 h-4" />, category: 'events' },
    { id: 'divorce', label: '離婚', icon: <HeartCrack className="w-4 h-4" />, category: 'events' },
    { id: 'exam', label: '受験', icon: <GraduationCap className="w-4 h-4" />, category: 'events' },
    { id: 'job', label: '転職', icon: <Briefcase className="w-4 h-4" />, category: 'events' },
    { id: 'startup', label: '起業', icon: <Rocket className="w-4 h-4" />, category: 'events' },
    { id: 'moving', label: '引越し', icon: <Truck className="w-4 h-4" />, category: 'events' },
    { id: 'homePurchase', label: 'マイホーム売買', icon: <Home className="w-4 h-4" />, category: 'events' },
    { id: 'finance', label: '財務', icon: <PiggyBank className="w-4 h-4" />, category: 'events' },
    { id: 'care', label: '介護', icon: <HandHeart className="w-4 h-4" />, category: 'events' },
    { id: 'inheritance', label: '相続', icon: <Building2 className="w-4 h-4" />, category: 'events' },
    { id: 'scheduler', label: '目標の逆算プラン', icon: <Calendar className="w-4 h-4" />, category: 'tools' },
    { id: 'decision', label: '迷った時のA/B比較分析', icon: <Scale className="w-4 h-4" />, category: 'tools' },
    { id: 'memos', label: 'メモ帳', icon: <StickyNote className="w-4 h-4" />, category: 'tools' },
    { id: 'benefits', label: '給付金試算', icon: <Calculator className="w-4 h-4" />, category: 'tools' },
    { id: 'reminders', label: 'サブスク管理', icon: <Bell className="w-4 h-4" />, category: 'tools' },
] as const;

const DEFAULT_SETTINGS: MenuVisibilitySettings = {
    marriage: true,
    birth: true,
    divorce: true,
    exam: true,
    job: true,
    startup: true,
    moving: true,
    finance: true,
    care: true,
    inheritance: true,
    scheduler: true,
    decision: true,
    memos: true,
    benefits: true,
    reminders: true,
    homePurchase: true,
};

const THEME_KEY = 'lifebridge_theme';



export function Settings() {
    const { user } = useAuth();
    const [settings, setSettings] = useState<MenuVisibilitySettings>(DEFAULT_SETTINGS);
    const [profile, setProfile] = useState<UserProfile>(profileService.getProfile());
    // Auto-save status shown in place of the old save buttons.
    const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
    const profileRef = useRef(profile);
    const pendingRef = useRef<Partial<UserProfile>>({});
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [theme, setTheme] = useState<'light' | 'dark'>('light');

    // Initialize settings and theme from profile or defaults
    useEffect(() => {
        if (profile.settings) {
            setSettings(prev => ({ ...prev, ...profile.settings }));
        }
        if (profile.theme) {
            setTheme(profile.theme);
            if (profile.theme === 'dark') {
                document.documentElement.classList.add('dark');
            } else {
                document.documentElement.classList.remove('dark');
            }
        }
    }, [profile]);

    // Subscribe to profile updates
    useEffect(() => {
        const unsubscribe = profileService.subscribe((updatedProfile) => {
            const merged = { ...updatedProfile, ...pendingRef.current };
            profileRef.current = merged;
            setProfile(merged);
        });
        return unsubscribe;
    }, []);

    // Load initial theme from localStorage as fallback (system preference handled in index.html usually or here)
    // But we prioritize profile if available.
    useEffect(() => {
        // Only if profile theme is not yet set (e.g. initial load or guest)
        if (!profile.theme) {
            const storedTheme = localStorage.getItem(THEME_KEY);
            if (storedTheme) {
                setTheme(storedTheme as 'light' | 'dark');
                if (storedTheme === 'dark') {
                    document.documentElement.classList.add('dark');
                } else {
                    document.documentElement.classList.remove('dark');
                }
            } else {
                // Check system preference
                if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                    setTheme('dark');
                    document.documentElement.classList.add('dark');
                }
            }
        }
    }, [profile.theme]);

    const persist = useCallback(async (data: Partial<UserProfile>) => {
        setSaveState('saving');
        await profileService.updateProfile(data);
        setSaveState('saved');
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        savedTimerRef.current = setTimeout(() => setSaveState('idle'), 2500);
    }, []);

    const flushPending = useCallback(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        const pending = pendingRef.current;
        if (Object.keys(pending).length > 0) {
            pendingRef.current = {};
            void persist(pending);
        }
    }, [persist]);

    // Flush any debounced text edit when leaving the page.
    useEffect(() => () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
        const pending = pendingRef.current;
        if (Object.keys(pending).length > 0) {
            pendingRef.current = {};
            void profileService.updateProfile(pending);
        }
    }, []);

    // Immediate fields (switches, choices, dates) save at once;
    // text/number fields debounce ~800ms and flush on blur.
    const applyProfile = (partial: Partial<UserProfile>, mode: 'immediate' | 'debounced' = 'immediate') => {
        const next = { ...profileRef.current, ...partial };
        profileRef.current = next;
        setProfile(next);
        if (mode === 'immediate') {
            const data = { ...pendingRef.current, ...partial };
            pendingRef.current = {};
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
                debounceRef.current = null;
            }
            void persist(data);
        } else {
            pendingRef.current = { ...pendingRef.current, ...partial };
            setSaveState('saving');
            if (debounceRef.current) clearTimeout(debounceRef.current);
            debounceRef.current = setTimeout(flushPending, 800);
        }
    };

    const handleToggle = (id: keyof MenuVisibilitySettings) => {
        const next = { ...settings, [id]: !settings[id] };
        setSettings(next);
        void persist({ settings: next, theme });
    };

    const handleReset = () => {
        setSettings(DEFAULT_SETTINGS);
        void persist({ settings: DEFAULT_SETTINGS, theme });
        toast.info('デフォルト設定に戻しました');
    };

    const saveIndicator = saveState === 'idle' ? (
        <span className="inline-flex items-center gap-1 text-xs text-[#8a9186] dark:text-slate-500">
            <Check className="w-3.5 h-3.5" /> 保存済み
        </span>
    ) : (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#08482d] dark:text-emerald-300" aria-live="polite">
            <Check className="w-3.5 h-3.5" /> {saveState === 'saving' ? '保存中…' : '保存しました'}
        </span>
    );

    const toggleTheme = () => {
        const newTheme = theme === 'light' ? 'dark' : 'light';
        setTheme(newTheme);

        // Update profile immediately for theme
        void persist({ theme: newTheme });

        // Also keep localStorage as backup/cache for immediate load on refresh
        localStorage.setItem(THEME_KEY, newTheme);

        if (newTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    };

    const handleResetData = () => {
        if (confirm('本当にすべてのデータをリセットしますか？この操作は取り消せません。')) {
            localStorage.clear();
            toast.success('データをリセットしました');
            window.location.reload();
        }
    };

    const visibleCount = Object.values(settings).filter(Boolean).length;
    const totalCount = Object.keys(settings).length;

    const eventItems = MENU_ITEMS.filter(item => item.category === 'events');
    const toolItems = MENU_ITEMS.filter(item => item.category === 'tools');

    return (
        <div className="w-full space-y-4 animate-fade-in pb-8">
            {/* Studio Header */}
            <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
                    Workspace Settings
                </p>
                <h1 className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em]">
                    設定
                </h1>
                <p className="text-sm sm:text-[15px] text-[#5e5e61] dark:text-slate-400 mt-1">
                    プロフィール、サイドメニュー表示、データの管理を行います
                </p>
            </div>

            <Tabs defaultValue="general" className="w-full">
                <TabsList className="flex w-full h-auto gap-0 p-0 rounded-none bg-transparent border-0 border-b border-[#d7e2c7] dark:border-slate-800 mb-4">
                    <TabsTrigger value="general" className="relative flex-1 sm:flex-none sm:px-6 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px border-transparent bg-transparent text-[15px] font-bold tracking-[-0.01em] text-[#8a9186] hover:bg-transparent hover:text-[#101410] dark:hover:text-slate-100 data-[state=active]:bg-transparent data-[state=active]:border-[#08482d] dark:data-[state=active]:border-emerald-400 data-[state=active]:text-[#08482d] dark:data-[state=active]:text-emerald-300 min-w-0 truncate">一般設定</TabsTrigger>
                    <TabsTrigger value="menu" className="relative flex-1 sm:flex-none sm:px-6 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px border-transparent bg-transparent text-[15px] font-bold tracking-[-0.01em] text-[#8a9186] hover:bg-transparent hover:text-[#101410] dark:hover:text-slate-100 data-[state=active]:bg-transparent data-[state=active]:border-[#08482d] dark:data-[state=active]:border-emerald-400 data-[state=active]:text-[#08482d] dark:data-[state=active]:text-emerald-300 min-w-0 truncate">メニュー表示</TabsTrigger>
                    <TabsTrigger value="data" className="relative flex-1 sm:flex-none sm:px-6 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px border-transparent bg-transparent text-[15px] font-bold tracking-[-0.01em] text-[#8a9186] hover:bg-transparent hover:text-[#101410] dark:hover:text-slate-100 data-[state=active]:bg-transparent data-[state=active]:border-[#08482d] dark:data-[state=active]:border-emerald-400 data-[state=active]:text-[#08482d] dark:data-[state=active]:text-emerald-300 min-w-0 truncate">データ管理</TabsTrigger>
                </TabsList>

                {/* General Settings */}
                <TabsContent value="general" className="space-y-6">
                    {/* Profile */}
                    <div className="rounded-[22px] bg-white dark:bg-slate-900 p-4 sm:p-6 border border-[#d7e2c7] dark:border-slate-800 min-w-0 overflow-hidden">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-[#101410] dark:text-slate-100">プロフィール設定</h2>
                            {saveIndicator}
                        </div>
                        <Separator className="mb-6 bg-[#edf3e3]" />

                        <div className="grid gap-6 min-w-0">
                            <div className="grid gap-2 min-w-0">
                                <Label htmlFor="name">表示名</Label>
                                <Input
                                    id="name"
                                    value={profile.name || ''}
                                    onChange={(e) => applyProfile({ name: e.target.value }, 'debounced')}
                                    onBlur={flushPending}
                                    placeholder="あなたの名前"
                                    className="h-11 sm:h-10 text-base sm:text-sm bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                />
                                <p className="text-xs sm:text-sm text-muted-foreground">
                                    この名前はダッシュボードの挨拶などで使用されます。
                                </p>
                            </div>

                            <div className="grid gap-2 min-w-0">
                                <Label htmlFor="birthDate">生年月日（任意）</Label>
                                <Input
                                    id="birthDate"
                                    type="date"
                                    value={profile.birthDate || ''}
                                    onChange={(e) => applyProfile({ birthDate: e.target.value })}
                                    className="h-11 sm:h-10 text-base sm:text-sm bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                />
                                <p className="text-xs sm:text-sm text-muted-foreground">
                                    人生のタイムラインで年齢（例：2030年・35歳）を表示するために使います。
                                </p>
                            </div>

                            <div className="grid md:grid-cols-2 gap-6 min-w-0">
                                <div className="grid gap-2 min-w-0">
                                    <Label htmlFor="income" className="flex items-center gap-2">
                                        <CreditCard className="w-4 h-4" /> 年収（税込）
                                    </Label>
                                    <div className="relative">
                                        <NumericInput
                                            id="income"
                                            value={profile.annualIncome}
                                            emptyWhenZero
                                            min={0}
                                            onValueChange={(val) => applyProfile({ annualIncome: val }, 'debounced')}
                                            onBlur={flushPending}
                                            placeholder="5000000"
                                            className="pr-10 h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                        />
                                        <div className="absolute right-3 top-0 h-11 sm:h-10 flex items-center pointer-events-none">
                                            <span className="text-muted-foreground text-sm">円</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="grid gap-2 min-w-0">
                                    <Label htmlFor="employment" className="flex items-center gap-2">
                                        <BriefcaseIcon className="w-4 h-4" /> 雇用形態（複数選択可）
                                    </Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'employed', label: '会社員・パート' },
                                            { id: 'sole_proprietor', label: '個人事業主（副業含む）' },
                                            { id: 'corporation', label: '法人代表' },
                                            { id: 'unemployed', label: '就労していない' },
                                        ].map((type) => (
                                            <button
                                                key={type.id}
                                                type="button"
                                                onClick={() => {
                                                    let newStatus: string[];
                                                    if (type.id === 'unemployed') {
                                                        // If selecting unemployed, clear others
                                                        newStatus = ['unemployed'];
                                                    } else {
                                                        // If selecting others, remove unemployed first
                                                        let current = profile.employmentStatus.filter(s => s !== 'unemployed');
                                                        if (current.includes(type.id)) {
                                                            newStatus = current.filter(s => s !== type.id);
                                                        } else {
                                                            newStatus = [...current, type.id];
                                                        }
                                                    }
                                                    applyProfile({ employmentStatus: newStatus });
                                                }}
                                                aria-pressed={profile.employmentStatus.includes(type.id)}
                                                className={cn(
                                                    "btn-toggle w-full",
                                                    profile.employmentStatus.includes(type.id) && "btn-toggle-active"
                                                )}
                                            >
                                                {type.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Entrepreneur Specific Settings */}
                            {(profile.employmentStatus.includes('sole_proprietor') || profile.employmentStatus.includes('corporation')) && (
                                <div className="grid gap-4 p-4 rounded-2xl bg-[#edf3e3]/80 dark:bg-emerald-950/25 border border-[#c8d8b4] dark:border-emerald-900/40 animate-fade-in min-w-0 overflow-hidden">
                                    <div className="flex items-center gap-2 text-[#08482d] dark:text-emerald-300 font-bold mb-1">
                                        <BriefcaseIcon className="w-4 h-4" /> 事業詳細設定
                                    </div>

                                    <div className="grid md:grid-cols-1 gap-4 min-w-0">
                                        <div className="grid gap-2 min-w-0 overflow-hidden">
                                            <Label htmlFor="businessStartDate" className="text-[#101410] dark:text-slate-100 font-semibold">開業日 / 設立日</Label>
                                            <Input
                                                id="businessStartDate"
                                                type="date"
                                                value={profile.businessStartDate || ''}
                                                onChange={(e) => applyProfile({ businessStartDate: e.target.value })}
                                                className="w-full max-w-full min-w-0 h-11 sm:h-10 text-base sm:text-sm bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-700 text-[#101410] dark:text-slate-100 rounded-xl"
                                            />
                                        </div>
                                    </div>

                                    {profile.employmentStatus.includes('sole_proprietor') && (
                                        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800">
                                            <Label htmlFor="blueTax" className="cursor-pointer flex-1 text-[#101410] dark:text-slate-100 font-medium">
                                                青色申告を行っていますか？
                                            </Label>
                                            <Switch
                                                id="blueTax"
                                                checked={profile.hasBlueTaxReturn || false}
                                                onCheckedChange={(checked) => applyProfile({ hasBlueTaxReturn: checked })}
                                            />
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800">
                                        <Label htmlFor="mutualAid" className="cursor-pointer flex-1 text-[#101410] dark:text-slate-100 font-medium">
                                            小規模企業共済に加入していますか？
                                        </Label>
                                        <Switch
                                            id="mutualAid"
                                            checked={profile.isSmallBusinessMutualAidJoined || false}
                                            onCheckedChange={(checked) => applyProfile({ isSmallBusinessMutualAidJoined: checked })}
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="grid gap-4 p-4 rounded-xl bg-muted/30">
                                <Label className="flex items-center gap-2">
                                    <Users className="w-4 h-4" /> 家族構成
                                </Label>

                                <label className="flex items-center gap-2 cursor-pointer">
                                    <Switch
                                        checked={profile.hasSpouse}
                                        onCheckedChange={(checked) => applyProfile({ hasSpouse: checked })}
                                    />
                                    <span>配偶者あり</span>
                                </label>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm">お子様の人数: {profile.numberOfChildren}人</span>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="outline" size="icon" className="h-8 w-8"
                                                onClick={() => {
                                                    const newCount = Math.max(0, profile.numberOfChildren - 1);
                                                    applyProfile({
                                                        numberOfChildren: newCount,
                                                        childrenAges: profile.childrenAges.slice(0, newCount)
                                                    });
                                                }}
                                            >
                                                -
                                            </Button>
                                            <Button
                                                variant="outline" size="icon" className="h-8 w-8"
                                                onClick={() => {
                                                    const newCount = Math.min(10, profile.numberOfChildren + 1);
                                                    applyProfile({
                                                        numberOfChildren: newCount,
                                                        childrenAges: [...profile.childrenAges, 0]
                                                    });
                                                }}
                                            >
                                                +
                                            </Button>
                                        </div>
                                    </div>

                                    {profile.numberOfChildren > 0 && (
                                        <div className="grid grid-cols-2 gap-2.5 mt-2">
                                            {profile.childrenAges.map((age, idx) => (
                                                <div key={idx} className="flex items-center gap-2 min-w-0">
                                                    <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">{idx + 1}人目</span>
                                                    <NumericInput
                                                        value={age}
                                                        min={0}
                                                        max={25}
                                                        onValueChange={(val) => {
                                                            const newAges = [...profile.childrenAges];
                                                            newAges[idx] = val;
                                                            applyProfile({ childrenAges: newAges }, 'debounced');
                                                        }}
                                                        onBlur={flushPending}
                                                        placeholder="0"
                                                        className="h-10 sm:h-9 min-w-0"
                                                    />
                                                    <span className="text-xs shrink-0">歳</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Theme */}
                    <div className="glass-medium rounded-2xl p-6 border border-border/50">
                        <div className="flex items-center gap-2 mb-4">
                            {theme === 'light' ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-500" />}
                            <h2 className="text-xl font-bold text-foreground">外観設定</h2>
                        </div>
                        <Separator className="mb-6" />
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-medium">ダークモード</h3>
                                <p className="text-sm text-muted-foreground">
                                    画面の配色を暗くして、目の負担を軽減します。
                                </p>
                            </div>
                            <Switch
                                checked={theme === 'dark'}
                                onCheckedChange={toggleTheme}
                            />
                        </div>
                    </div>
                </TabsContent>

                {/* Menu Visibility Settings */}
                <TabsContent value="menu" className="space-y-6">
                    <div className="glass-medium rounded-2xl p-6 border border-border/50">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                            <div>
                                <h2 className="text-xl font-bold text-foreground">サイドメニュー表示設定</h2>
                                <p className="text-sm text-muted-foreground">表示中の項目: {visibleCount} / {totalCount}</p>
                            </div>
                            <div className="flex gap-2 justify-end">
                                <Button variant="outline" onClick={handleReset} className="gap-2 h-8">
                                    <EyeOff className="w-4 h-4" /> リセット
                                </Button>
                                <span className="inline-flex items-center h-8">{saveIndicator}</span>
                            </div>
                        </div>

                        <Separator className="mb-6" />

                        <div className="grid gap-8 md:grid-cols-2">
                            <div>
                                <h3 className="font-bold text-foreground mb-4 pl-2 border-l-4 border-primary">ライフイベント</h3>
                                <div className="space-y-3">
                                    {eventItems.map((item) => (
                                        <div
                                            key={item.id}
                                            className={cn(
                                                "flex items-center justify-between p-3 rounded-xl transition-all duration-200 border",
                                                settings[item.id as keyof MenuVisibilitySettings]
                                                    ? "bg-primary/5 border-primary/10"
                                                    : "bg-muted/30 border-transparent opacity-60"
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="text-xl">{item.icon}</span>
                                                <Label htmlFor={item.id} className="cursor-pointer whitespace-nowrap text-base">{item.label}</Label>
                                            </div>
                                            <Switch
                                                id={item.id}
                                                checked={settings[item.id as keyof MenuVisibilitySettings]}
                                                onCheckedChange={() => handleToggle(item.id as keyof MenuVisibilitySettings)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <h3 className="font-bold text-foreground mb-4 pl-2 border-l-4 border-amber-500">ツール</h3>
                                <div className="space-y-3">
                                    {toolItems.map((item) => (
                                        <div
                                            key={item.id}
                                            className={cn(
                                                "flex items-center justify-between p-3 rounded-xl transition-all duration-200 border",
                                                settings[item.id as keyof MenuVisibilitySettings]
                                                    ? "bg-primary/5 border-primary/10"
                                                    : "bg-muted/30 border-transparent opacity-60"
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className="text-xl">{item.icon}</span>
                                                <Label htmlFor={item.id} className="cursor-pointer whitespace-nowrap text-base">{item.label}</Label>
                                            </div>
                                            <Switch
                                                id={item.id}
                                                checked={settings[item.id as keyof MenuVisibilitySettings]}
                                                onCheckedChange={() => handleToggle(item.id as keyof MenuVisibilitySettings)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </TabsContent>

                {/* Data Management */}
                <TabsContent value="data" className="space-y-6">
                    <div className="glass-medium rounded-2xl p-6 border border-border/50 border-red-200/20 bg-red-50/30 dark:bg-red-900/10">
                        <div className="flex items-center gap-2 mb-4 text-red-600 dark:text-red-400">
                            <Trash2 className="w-5 h-5" />
                            <h2 className="text-xl font-bold">データ管理</h2>
                        </div>
                        <Separator className="mb-6 bg-red-200/50" />

                        <div className="space-y-4">
                            <div>
                                <h3 className="font-bold text-foreground">データの初期化</h3>
                                <p className="text-sm text-muted-foreground mt-1">
                                    保存されているすべてのデータ（設定、メモ、入力内容など）を削除し、アプリを初期状態に戻します。
                                    <br />
                                    <span className="font-bold text-red-500">この操作は取り消せません。</span>
                                </p>
                            </div>
                            <Button
                                variant="destructive"
                                onClick={handleResetData}
                                className="w-full sm:w-auto"
                            >
                                <RefreshCw className="w-4 h-4 mr-2" />
                                すべてのデータをリセットして再読み込み
                            </Button>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>

        </div >
    );
}
