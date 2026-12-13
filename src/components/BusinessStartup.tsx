import { useState, useMemo, useEffect } from 'react';
import { LifeEvent } from '@/types/lifeEvent';
import { TaskItem } from './TaskItem';
import { ProgressRing } from './ProgressRing';
import { CompleteAllButton } from './CompleteAllButton';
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
    onBulkSetCompleted: (taskIds: string[], completed: boolean) => void;
    onToggleUrgentTask: (taskId: string) => void;
    onTogglePriorityEvent?: () => void;
    highlightTaskId?: string | null;
}

type FilterType = 'all' | 'government' | 'benefit' | 'private';
type ViewType = 'list' | 'timeline';
type BusinessType = 'individual' | 'corporate';

export function BusinessStartup({ event, completedTaskIds, userUrgentTaskIds, isPriorityEvent, onToggleTask, onBulkSetCompleted, onToggleUrgentTask, onTogglePriorityEvent, highlightTaskId }: BusinessStartupProps) {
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

    // Deep link from a procedure notification: switch to the
    // tab containing the task, clear the filter, scroll to it.
    useEffect(() => {
        if (!highlightTaskId) return;
        const taskNum = parseInt(highlightTaskId.split('-')[1]);
        if (!isNaN(taskNum)) {
            setBusinessType(
                (taskNum >= 1 && taskNum <= 5) || (taskNum >= 13 && taskNum <= 15)
                    ? 'individual'
                    : 'corporate'
            );
        }
        setFilter('all');
        const timer = window.setTimeout(() => {
            document
                .getElementById(`task-${highlightTaskId}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 200);
        return () => window.clearTimeout(timer);
    }, [highlightTaskId]);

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

    const filters: { value: FilterType; label: string; count: number }[] = [
        { value: 'all', label: 'すべて', count: currentTasks.length },
        { value: 'government', label: '行政', count: currentTasks.filter(t => t.category === 'government').length },
        { value: 'benefit', label: '給付金', count: currentTasks.filter(t => t.category === 'benefit').length },
        { value: 'private', label: '民間', count: currentTasks.filter(t => t.category === 'private').length },
    ];

    // Same control system as the other event pages (EventDashboard):
    // content switch = underline tabs, category filter = dark-filled chips
    // (full-width quarters on mobile), view switch = soft-mint segmented.
    const businessTypeTabs = (
        <div role="tablist" aria-label="事業形態切替" className="flex items-stretch border-b border-[#d7e2c7] dark:border-slate-800">
            {([
                { value: 'individual', label: '個人事業主' },
                { value: 'corporate', label: '法人' },
            ] as { value: BusinessType; label: string }[]).map(tab => (
                <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={businessType === tab.value}
                    onClick={() => setBusinessType(tab.value)}
                    className={cn(
                        'relative flex-1 h-11 text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap transition-colors',
                        businessType === tab.value
                            ? 'text-[#08482d] dark:text-emerald-300'
                            : 'text-[#8a9186] hover:text-[#101410] dark:hover:text-slate-100'
                    )}
                >
                    {tab.label}
                    <span
                        aria-hidden="true"
                        className={cn(
                            'absolute left-0 right-0 -bottom-px h-[2.5px] rounded-full bg-[#08482d] dark:bg-emerald-400 transition-opacity',
                            businessType === tab.value ? 'opacity-100' : 'opacity-0'
                        )}
                    />
                </button>
            ))}
        </div>
    );

    const filterViewControls = (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto" role="group" aria-label="カテゴリで絞り込み">
                {filters.map(f => (
                    <button
                        key={f.value}
                        type="button"
                        aria-pressed={filter === f.value}
                        onClick={() => setFilter(f.value)}
                        className={cn(
                            'h-9 px-2 sm:px-3 rounded-full border text-[12.5px] font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors',
                            filter === f.value
                                ? 'bg-[#08482d] border-[#08482d] text-[#f5f8ef]'
                                : 'bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-700 text-[#5e5e61] dark:text-slate-300 hover:border-[#08482d]/50 hover:text-[#101410]',
                            f.count === 0 && filter !== f.value && 'opacity-50'
                        )}
                    >
                        {f.label}
                        <span className={cn(
                            'text-[11px] font-semibold tabular-nums',
                            filter === f.value ? 'text-[#f5f8ef]/60' : 'text-[#9aa393]'
                        )}>
                            {f.count}
                        </span>
                    </button>
                ))}
            </div>

            <div className="ml-auto flex items-center gap-0.5 p-0.5 rounded-full bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800" role="group" aria-label="表示方法">
                <button
                    type="button"
                    aria-pressed={view === 'list'}
                    onClick={() => setView('list')}
                    className={cn(
                        'h-8 px-3 rounded-full border text-[12.5px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors',
                        view === 'list'
                            ? 'bg-[#dae7c7] border-[#b9d19b] text-[#08482d]'
                            : 'border-transparent text-[#8a9186] hover:text-[#101410] dark:hover:text-slate-100'
                    )}
                >
                    <ListTodo className="w-3.5 h-3.5" />
                    一覧
                </button>
                <button
                    type="button"
                    aria-pressed={view === 'timeline'}
                    onClick={() => setView('timeline')}
                    className={cn(
                        'h-8 px-3 rounded-full border text-[12.5px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors',
                        view === 'timeline'
                            ? 'bg-[#dae7c7] border-[#b9d19b] text-[#08482d]'
                            : 'border-transparent text-[#8a9186] hover:text-[#101410] dark:hover:text-slate-100'
                    )}
                >
                    <Clock className="w-3.5 h-3.5" />
                    時系列
                </button>
            </div>
        </div>
    );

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
                    <div className="px-2.5 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3 bg-[#dce9cc] dark:bg-emerald-950/35">
                        <div className="shrink-0 sm:hidden">
                            <ProgressRing progress={progress} size={44} strokeWidth={4.5} />
                        </div>
                        <div className="hidden sm:block shrink-0">
                            <ProgressRing progress={progress} size={52} strokeWidth={5} />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] sm:text-xs font-semibold text-[#3f5236] dark:text-emerald-200/80 truncate">進捗</p>
                            <div className="flex items-baseline gap-1 mt-0.5">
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

                {/* Complete-all, right of/below the progress display */}
                <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 border-t border-[#d7e2c7] dark:border-slate-800">
                    <p className="text-xs text-[#5e5e61] dark:text-slate-400 min-w-0">
                        {businessType === 'individual' ? '個人事業主' : '法人'}の手続き
                    </p>
                    <CompleteAllButton
                        scopeLabel={businessType === 'individual' ? '個人事業主' : '法人'}
                        tasks={currentTasks}
                        onBulkSetCompleted={onBulkSetCompleted}
                    />
                </div>
            </div>

            {/* Business Type Tabs */}
            <Tabs value={businessType} onValueChange={(v) => setBusinessType(v as BusinessType)} className="w-full">

                <TabsContent value="individual" className="mt-4 space-y-5">

                    {businessTypeTabs}

                    {filterViewControls}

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
                                    highlighted={task.id === highlightTaskId}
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

                    {businessTypeTabs}

                    {filterViewControls}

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
                                    highlighted={task.id === highlightTaskId}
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
