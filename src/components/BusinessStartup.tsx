import { useState, useMemo, useEffect } from 'react';
import { LifeEvent } from '@/types/lifeEvent';
import { TaskItem } from './TaskItem';
import { ProgressRing } from './ProgressRing';
import { cn } from '@/lib/utils';
import { profileService } from '@/services/ProfileService';
import {
    Filter,
    Trophy,
    Coins,
    CheckCircle2,
    Sparkles,
    FileText,
    ListTodo,
    Clock,
    Rocket,
    User,
    Building2,
    Landmark,
    Building,
    Star,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';

interface BusinessStartupProps {
    event: LifeEvent;
    completedTaskIds: string[];
    userUrgentTaskIds: string[];
    isPriorityEvent?: boolean;
    onToggleTask: (taskId: string) => void;
    onToggleUrgentTask: (taskId: string) => void;
    onTogglePriorityEvent?: () => void;
}

type FilterType = 'all' | 'government' | 'benefit' | 'private';
type ViewType = 'list' | 'timeline';
type BusinessType = 'individual' | 'corporate';

export function BusinessStartup({ event, completedTaskIds, userUrgentTaskIds, isPriorityEvent, onToggleTask, onToggleUrgentTask, onTogglePriorityEvent }: BusinessStartupProps) {
    const [filter, setFilter] = useState<FilterType>('all');
    const [view, setView] = useState<ViewType>('list');
    const [businessType, setBusinessType] = useState<BusinessType>(() => {
        // Initialize based on user profile
        const profile = profileService.getProfile();
        // If user is corporation, default to corporate tab. 
        // If user is sole proprietor, individual.
        // If neither (or both?), default to individual unless explicit corporation.
        return profile.employmentStatus.includes('corporation') ? 'corporate' : 'individual';
    });

    // Individual business tasks: startup-1 to startup-5 (basic tasks) + startup-13 to startup-15 (subsidies)
    // Corporate business tasks: startup-6 to startup-12 (basic tasks) + startup-16 to startup-20 (subsidies)
    const individualTasks = useMemo(() => {
        return event.tasks.filter(task => {
            const taskNum = parseInt(task.id.split('-')[1]);
            return (taskNum >= 1 && taskNum <= 5) || (taskNum >= 13 && taskNum <= 15);
        }).map(task => ({
            ...task,
            completed: completedTaskIds.includes(task.id)
        }));
    }, [event.tasks, completedTaskIds]);

    const corporateTasks = useMemo(() => {
        return event.tasks.filter(task => {
            const taskNum = parseInt(task.id.split('-')[1]);
            return (taskNum >= 6 && taskNum <= 12) || (taskNum >= 16 && taskNum <= 20);
        }).map(task => ({
            ...task,
            completed: completedTaskIds.includes(task.id)
        }));
    }, [event.tasks, completedTaskIds]);

    const currentTasks = businessType === 'individual' ? individualTasks : corporateTasks;

    const filteredTasks = useMemo(() => {
        if (filter === 'all') return currentTasks;
        return currentTasks.filter(task => task.category === filter);
    }, [currentTasks, filter]);

    const completedCount = currentTasks.filter(t => t.completed).length;
    const progress = (completedCount / currentTasks.length) * 100;

    const totalBenefits = currentTasks
        .filter(t => t.benefitAmount)
        .reduce((sum, t) => sum + (t.benefitAmount || 0), 0);

    const claimedBenefits = currentTasks
        .filter(t => t.completed && t.benefitAmount)
        .reduce((sum, t) => sum + (t.benefitAmount || 0), 0);

    const remainingBenefits = totalBenefits - claimedBenefits;

    const filters: { value: FilterType; label: React.ReactNode }[] = [
        { value: 'all', label: 'すべて' },
        { value: 'government', label: <span className="flex items-center gap-2"><Landmark className="w-4 h-4" /> 行政</span> },
        { value: 'benefit', label: <span className="flex items-center gap-2"><Coins className="w-4 h-4" /> 給付金</span> },
        { value: 'private', label: <span className="flex items-center gap-2"><Building className="w-4 h-4" /> 民間</span> },
    ];

    return (
        <div className="space-y-3.5 animate-fade-in max-w-none mx-auto pb-6">
            {/* Unified Header & Stats Strip (Slim & High-Legibility) */}
            <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 overflow-hidden">
                <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
                                Business Startup Roadmap
                            </p>
                            <h1 className="text-xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em] leading-tight">
                                {event.title}
                            </h1>
                        </div>

                        {onTogglePriorityEvent && (
                            <button
                                type="button"
                                onClick={onTogglePriorityEvent}
                                className={cn(
                                    "h-8 sm:h-9 px-2.5 sm:px-4 rounded-full text-[11px] sm:text-[13px] font-semibold inline-flex items-center gap-1 sm:gap-1.5 transition-colors border shrink-0 whitespace-nowrap",
                                    isPriorityEvent
                                        ? "bg-[#f6ecd8] border-[#e7d5b0] text-[#9a631d]"
                                        : "bg-[#f5f8ef] dark:bg-slate-800 border-[#d7e2c7] dark:border-slate-700 text-[#5e5e61] hover:text-[#101410]"
                                )}
                            >
                                <Star className={cn("w-3 h-3 sm:w-3.5 sm:h-3.5", isPriorityEvent ? "fill-current" : "")} />
                                {isPriorityEvent ? '優先イベント: ON' : '優先イベントに設定'}
                            </button>
                        )}
                    </div>
                    <p className="text-[#5e5e61] dark:text-slate-400 text-xs sm:text-[15px] leading-relaxed mt-1.5 sm:mt-1 max-w-3xl">
                        {event.description}
                    </p>
                </div>

                {/* Tinted Soft-Mint & Warm-Ochre Stats Strip (Always 3 columns even on mobile) */}
                <div className="grid grid-cols-3 divide-x divide-[#c8d8b4] dark:divide-slate-800 border-t border-[#c8d8b4] dark:border-slate-800">
                    <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex items-center gap-3 bg-[#dce9cc] dark:bg-emerald-950/35">
                        <div className="hidden sm:block shrink-0">
                            <ProgressRing progress={progress} size={52} strokeWidth={5} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] sm:text-xs font-semibold text-[#3f5236] dark:text-emerald-200/80 truncate">進捗</p>
                            <div className="flex items-baseline gap-1 mt-0.5">
                                <span className="text-lg sm:text-xl font-bold text-[#08482d] dark:text-emerald-300 tracking-[-0.02em] sm:hidden">{Math.round(progress)}%</span>
                                <span className="hidden sm:inline text-xl font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em]">{completedCount}</span>
                                <span className="hidden sm:inline text-sm text-[#4a5744] dark:text-slate-400">/ {currentTasks.length}件</span>
                            </div>
                            <p className="text-[11px] sm:hidden text-[#4a5744] dark:text-slate-400 mt-0.5">{completedCount}/{currentTasks.length}完了</p>
                        </div>
                    </div>

                    <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-center min-w-0 bg-[#e6efdb] dark:bg-slate-800/80">
                        <p className="text-[11px] sm:text-xs font-semibold text-[#475343] dark:text-slate-300 truncate">税制優遇</p>
                        <p className="text-base sm:text-xl font-bold text-[#101410] dark:text-slate-100 tracking-[-0.02em] mt-0.5 tabular-nums truncate">
                            ¥{totalBenefits.toLocaleString()}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#4a5744] dark:text-slate-400 mt-0.5 tabular-nums truncate">
                            済 ¥{claimedBenefits.toLocaleString()}
                        </p>
                    </div>

                    <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex flex-col justify-center min-w-0 bg-[#f3e3c3] dark:bg-amber-950/35">
                        <p className="text-[11px] sm:text-xs font-semibold text-[#6e5023] dark:text-amber-200/80 truncate">未申請見込み</p>
                        <p className="text-base sm:text-xl font-bold text-[#8a5514] dark:text-amber-300 tracking-[-0.02em] mt-0.5 tabular-nums truncate">
                            ¥{remainingBenefits.toLocaleString()}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#6e5023]/90 dark:text-amber-200/70 mt-0.5 truncate">
                            {remainingBenefits === 0
                                ? '対象なし'
                                : `あと${currentTasks.filter(t => !t.completed && t.benefitAmount).length}件`}
                        </p>
                    </div>
                </div>
            </div>

            {/* Business Type Tabs */}
            <Tabs value={businessType} onValueChange={(v) => setBusinessType(v as BusinessType)} className="w-full">

                <TabsContent value="individual" className="mt-4 space-y-5">

                    {/* Business Type Switcher */}
                    <div className="flex p-1 bg-secondary/30 rounded-2xl border border-border/50 max-w-sm">
                        <button
                            onClick={() => setBusinessType('individual')}
                            className={cn(
                                "flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-300",
                                businessType === 'individual'
                                    ? "bg-primary text-white shadow-md scale-[1.02]"
                                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                            )}
                        >
                            個人事業主
                        </button>
                        <button
                            onClick={() => setBusinessType('corporate')}
                            className={cn(
                                "flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-300",
                                businessType === 'corporate'
                                    ? "bg-primary text-white shadow-md scale-[1.02]"
                                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                            )}
                        >
                            法人
                        </button>
                    </div>

                    {/* View & Filter Controls */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 glass-light p-4 rounded-2xl border border-border/50">
                        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 scrollbar-hide">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-secondary text-muted-foreground flex-shrink-0">
                                <Filter className="w-4 h-4" />
                            </div>
                            {filters.map(f => (
                                <button
                                    key={f.value}
                                    onClick={() => setFilter(f.value)}
                                    className={cn(
                                        "px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 whitespace-nowrap",
                                        filter === f.value
                                            ? "gradient-warm text-primary-foreground shadow-glow scale-105"
                                            : "bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                                    )}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-1 p-1 bg-secondary/50 rounded-xl backdrop-blur-sm border border-border/50">
                            <button
                                onClick={() => setView('list')}
                                className={cn(
                                    "p-2.5 rounded-lg transition-all duration-300",
                                    view === 'list' ? "bg-background shadow-sm text-primary scale-105" : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                                )}
                                title="リスト表示"
                            >
                                <ListTodo className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setView('timeline')}
                                className={cn(
                                    "p-2.5 rounded-lg transition-all duration-300",
                                    view === 'timeline' ? "bg-background shadow-sm text-primary scale-105" : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                                )}
                                title="タイムライン表示"
                            >
                                <Clock className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Task List */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        {filteredTasks.map((task, index) => (
                            <div
                                key={task.id}
                                className="animate-slide-up opacity-0"
                                style={{ animationDelay: `${index * 0.05}s`, animationFillMode: 'forwards' }}
                            >
                                <TaskItem
                                    task={task}
                                    onToggle={onToggleTask}
                                    onToggleUrgent={onToggleUrgentTask}
                                    isUserUrgent={userUrgentTaskIds.includes(task.id)}
                                    eventColor={event.color}
                                />
                            </div>
                        ))}
                    </div>

                    {filteredTasks.length === 0 && (
                        <div className="text-center py-16 glass-light rounded-3xl border-2 border-dashed border-border/50">
                            <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                                <FileText className="w-8 h-8 text-muted-foreground/50" />
                            </div>
                            <h3 className="text-lg font-medium text-foreground mb-1">該当するタスクがありません</h3>
                            <p className="text-muted-foreground text-sm">条件を変更して再度お試しください</p>
                        </div>
                    )}
                </TabsContent>

                <TabsContent value="corporate" className="mt-4 space-y-5">

                    {/* Business Type Switcher */}
                    <div className="flex p-1 bg-secondary/30 rounded-2xl border border-border/50 max-w-sm">
                        <button
                            onClick={() => setBusinessType('individual')}
                            className={cn(
                                "flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-300",
                                businessType === 'individual'
                                    ? "bg-primary text-white shadow-md scale-[1.02]"
                                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                            )}
                        >
                            個人事業主
                        </button>
                        <button
                            onClick={() => setBusinessType('corporate')}
                            className={cn(
                                "flex-1 px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-300",
                                businessType === 'corporate'
                                    ? "bg-primary text-white shadow-md scale-[1.02]"
                                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                            )}
                        >
                            法人
                        </button>
                    </div>

                    {/* View & Filter Controls */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 glass-light p-4 rounded-2xl border border-border/50">
                        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 scrollbar-hide">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-secondary text-muted-foreground flex-shrink-0">
                                <Filter className="w-4 h-4" />
                            </div>
                            {filters.map(f => (
                                <button
                                    key={f.value}
                                    onClick={() => setFilter(f.value)}
                                    className={cn(
                                        "px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 whitespace-nowrap",
                                        filter === f.value
                                            ? "gradient-warm text-primary-foreground shadow-glow scale-105"
                                            : "bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                                    )}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-1 p-1 bg-secondary/50 rounded-xl backdrop-blur-sm border border-border/50">
                            <button
                                onClick={() => setView('list')}
                                className={cn(
                                    "p-2.5 rounded-lg transition-all duration-300",
                                    view === 'list' ? "bg-background shadow-sm text-primary scale-105" : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                                )}
                                title="リスト表示"
                            >
                                <ListTodo className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setView('timeline')}
                                className={cn(
                                    "p-2.5 rounded-lg transition-all duration-300",
                                    view === 'timeline' ? "bg-background shadow-sm text-primary scale-105" : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
                                )}
                                title="タイムライン表示"
                            >
                                <Clock className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Task List */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        {filteredTasks.map((task, index) => (
                            <div
                                key={task.id}
                                className="animate-slide-up opacity-0"
                                style={{ animationDelay: `${index * 0.05}s`, animationFillMode: 'forwards' }}
                            >
                                <TaskItem
                                    task={task}
                                    onToggle={onToggleTask}
                                    onToggleUrgent={onToggleUrgentTask}
                                    isUserUrgent={userUrgentTaskIds.includes(task.id)}
                                    eventColor={event.color}
                                />
                            </div>
                        ))}
                    </div>

                    {filteredTasks.length === 0 && (
                        <div className="text-center py-16 glass-light rounded-3xl border-2 border-dashed border-border/50">
                            <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                                <FileText className="w-8 h-8 text-muted-foreground/50" />
                            </div>
                            <h3 className="text-lg font-medium text-foreground mb-1">該当するタスクがありません</h3>
                            <p className="text-muted-foreground text-sm">条件を変更して再度お試しください</p>
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
