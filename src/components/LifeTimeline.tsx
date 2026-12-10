import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Star, Plus, Pencil, Trash2, Calendar, FileText, Type, Clock, CheckCircle2, Circle, ChevronDown, ChevronUp, ChevronRight, Globe, Coins, Building2 } from 'lucide-react';
import { TimelineEvent, TimelineStatus, TimelineScenario, timelineService, ICON_MAP } from '@/services/TimelineService';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { TimelineGenerator } from './TimelineGenerator';

import { useAuth } from '@/contexts/AuthContext';

export function LifeTimeline() {
    const { user } = useAuth();
    const [events, setEvents] = useState<TimelineEvent[]>([]);
    const [scenario, setScenario] = useState<TimelineScenario>('current');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);
    const [formData, setFormData] = useState<Partial<TimelineEvent>>({});

    // State for task details expansion
    const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

    useEffect(() => {
        if (user) {
            timelineService.setUser(user.id).then(() => {
                loadEvents();
            });
        }
    }, [user]);

    useEffect(() => {
        loadEvents();
    }, [scenario]);

    const loadEvents = () => {
        // Since loadEvents in service is async but getEvents is sync (from cache),
        // we can still use getEvents nicely, assuming data is loaded.
        // But to be safe, we could re-fetch?
        // Actually, helper setUser calls loadEvents inside service.
        setEvents(timelineService.getEvents(scenario));
    };

    const handleOpenAdd = () => {
        setEditingEvent(null);
        setFormData({
            year: new Date().getFullYear().toString(),
            status: 'future',
            iconName: 'star',
            scenario: scenario
        });
        setIsDialogOpen(true);
    };

    const handleOpenEdit = (event: TimelineEvent) => {
        setEditingEvent(event);
        setFormData({ ...event });
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!formData.year || !formData.title || !formData.description || !formData.status || !formData.iconName) {
            // Basic validation
            alert('年、タイトル、詳細、ステータス、アイコンは必須です。');
            return;
        }

        const eventData = { ...formData, scenario } as Omit<TimelineEvent, 'id'>;

        if (editingEvent) {
            await timelineService.updateEvent(editingEvent.id, eventData);
        } else {
            await timelineService.addEvent(eventData);
        }
        loadEvents();
        setIsDialogOpen(false);
    };

    const handleDelete = async (id: string) => {
        if (confirm('このイベントを削除してもよろしいですか？')) {
            await timelineService.deleteEvent(id);
            loadEvents();
        }
    };

    // Mock handler for toggling task completion
    const onToggleTask = (_eventId: string, taskId: string) => {
        // In a real application, this would update the task's 'completed' status in the service
        console.log('Toggled task:', taskId);
        // For now, we'll just log and not change state, as the service doesn't support task updates directly yet.
    };

    return (
        <div className="relative py-2 sm:py-3 px-1 sm:px-2 max-w-2xl mx-auto w-full">
            {/* Header: scenario switch (same button spec as the
                雇用形態 selector) + round add button. AI generation
                is the banner card below it. */}
            <div className="mb-3 flex items-center gap-2">
                {/* Scenario switch uses the exact same button spec as
                    the 雇用形態 (multi-select) buttons in
                    BenefitSimulator / Settings: border-2 rounded-xl,
                    selected = deep-green border + secondary tint. */}
                <div className="grid flex-1 min-w-0 grid-cols-2 gap-2">
                    {([
                        { value: 'current', label: '現状の未来' },
                        { value: 'ideal', label: '理想の未来' },
                    ] as const).map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => setScenario(option.value)}
                            aria-pressed={scenario === option.value}
                            className={cn(
                                "px-4 py-2.5 rounded-xl text-sm font-semibold transition-all border-2",
                                scenario === option.value
                                    ? "border-[#08482d] bg-[#edf3e3] text-[#08482d] dark:bg-emerald-950/40 dark:text-emerald-300"
                                    : "border-[#d7e2c7] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#5e5e61] dark:text-slate-300 hover:border-[#08482d] hover:text-[#101410] dark:hover:text-slate-100"
                            )}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
                <Button
                    onClick={handleOpenAdd}
                    variant="outline"
                    aria-label="イベントを追加"
                    className="h-11 w-11 shrink-0 rounded-full border-[#d7e2c7] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 text-[#08482d] dark:text-emerald-300 hover:bg-[#edf3e3] shadow-none"
                >
                    <Plus className="w-4 h-4" />
                </Button>
            </div>

            <div className="mb-6">
                <TimelineGenerator onGenerate={loadEvents} />
            </div>

            {/* Event feed: single left rail with a date column and
                full-width cards — the schedule-view pattern used by
                popular calendar / life-log apps. Replaces the old
                center-line zigzag, which was hard to scan. */}
            <div className="min-h-[300px]">
                {events.length === 0 ? (
                    <div className="text-center py-14 animate-fade-in">
                        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#dae7c7] dark:bg-slate-800">
                            <Calendar className="h-6 w-6 text-[#08482d] dark:text-emerald-300" />
                        </div>
                        <p className="text-sm font-semibold text-[#101410] dark:text-slate-100">まだイベントがありません</p>
                        <p className="mx-auto mt-1 max-w-[280px] text-xs leading-relaxed text-muted-foreground">
                            上の「AIで未来を描く」から、あなたの未来をシミュレーションしてみましょう。
                        </p>
                    </div>
                ) : (
                    events.map((event) => {
                        const IconComponent = ICON_MAP[event.iconName] || Star;
                        const totalTasks = event.tasks?.length ?? 0;
                        const doneTasks = event.tasks?.filter((t) => t.completed).length ?? 0;
                        const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

                        return (
                            <div key={event.id} className="flex gap-3">
                                {/* Date column */}
                                <div className="w-[52px] shrink-0 pt-4 text-right">
                                    <p className="font-display text-[15px] font-bold leading-none tabular-nums text-[#101410] dark:text-slate-100">
                                        {event.year}
                                    </p>
                                </div>

                                {/* Rail */}
                                <div className="flex w-4 shrink-0 flex-col items-center">
                                    <span className={cn(
                                        "mt-[17px] h-2.5 w-2.5 shrink-0 rounded-full ring-4",
                                        event.status === 'completed' && "bg-[#08482d] ring-[#dae7c7] dark:ring-emerald-950",
                                        event.status === 'active' && "bg-[#b87a2b] ring-[#f6ecd8] dark:ring-amber-950",
                                        event.status === 'future' && "bg-[#dae7c7] ring-[#edf3e3] dark:bg-slate-600 dark:ring-slate-800"
                                    )} />
                                    <span className="mt-1.5 w-px flex-1 bg-[#d7e2c7] dark:bg-slate-700" />
                                </div>

                                {/* Card */}
                                <div className={cn(
                                    "mb-4 min-w-0 flex-1 rounded-[18px] border bg-white p-4 shadow-[0_4px_12px_-4px_rgba(8,72,45,0.08)] dark:bg-slate-900",
                                    event.status === 'active'
                                        ? "border-[#e7d5b0] ring-1 ring-[#f6ecd8] dark:border-amber-900/60 dark:ring-amber-950"
                                        : "border-[#d7e2c7] dark:border-slate-800",
                                    event.status === 'completed' && "bg-[#fafcf7] dark:bg-slate-900/60"
                                )}>
                                    <div className="flex items-start gap-3">
                                        <span className={cn(
                                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                                            event.status === 'completed' && "bg-[#dae7c7] text-[#08482d] dark:bg-emerald-950 dark:text-emerald-300",
                                            event.status === 'active' && "bg-[#f6ecd8] text-[#9a631d] dark:bg-amber-950 dark:text-amber-300",
                                            event.status === 'future' && "bg-[#edf3e3] text-[#5e5e61] dark:bg-slate-800 dark:text-slate-300"
                                        )}>
                                            <IconComponent className="h-5 w-5" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <h3 className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-foreground">
                                                    {event.title}
                                                </h3>
                                                {event.status === 'completed' && (
                                                    <span className="shrink-0 rounded-full bg-[#dae7c7] px-2 py-0.5 text-[10px] font-bold text-[#08482d] dark:bg-emerald-950 dark:text-emerald-300">完了</span>
                                                )}
                                                {event.status === 'active' && (
                                                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#f6ecd8] px-2 py-0.5 text-[10px] font-bold text-[#9a631d] dark:bg-amber-950 dark:text-amber-300">
                                                        <span className="h-1.5 w-1.5 rounded-full bg-[#b87a2b] animate-pulse" />
                                                        現在
                                                    </span>
                                                )}
                                                {event.status === 'future' && (
                                                    <span className="shrink-0 rounded-full bg-[#edf3e3] px-2 py-0.5 text-[10px] font-bold text-[#5e5e61] dark:bg-slate-800 dark:text-slate-400">予定</span>
                                                )}
                                            </div>
                                            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                                                {event.description}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 gap-0.5">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleOpenEdit(event); }}
                                                aria-label="イベントを編集"
                                                className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-[#edf3e3] hover:text-[#08482d] dark:hover:bg-slate-800"
                                            >
                                                <Pencil className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDelete(event.id); }}
                                                aria-label="イベントを削除"
                                                className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Task progress */}
                                    {totalTasks > 0 && (
                                        <div className="mb-1 mt-3 flex items-center gap-2">
                                            <span className="text-[11px] font-semibold text-muted-foreground">タスク</span>
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#edf3e3] dark:bg-slate-800">
                                                <div className="h-full rounded-full bg-[#08482d] transition-all duration-500" style={{ width: `${taskPct}%` }} />
                                            </div>
                                            <span className="text-[11px] tabular-nums text-muted-foreground">{doneTasks}/{totalTasks}</span>
                                        </div>
                                    )}

                                    {/* Tasks List */}
                                    <div className="divide-y divide-[#edf3e3] dark:divide-slate-800">
                                        {event.tasks && event.tasks.length > 0 && event.tasks.map((task) => (
                                            <div key={task.id} className="py-2.5">
                                                <div className="flex items-start gap-3">
                                                    <button
                                                        onClick={() => onToggleTask(event.id, task.id)}
                                                        className="mt-0.5 text-slate-400 hover:text-[#0c5c3a] transition-colors shrink-0"
                                                    >
                                                        {task.completed ? (
                                                            <CheckCircle2 className="w-5 h-5 text-[#08482d]" />
                                                        ) : (
                                                            <Circle className="w-5 h-5" />
                                                        )}
                                                    </button>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className={cn(
                                                                "text-sm font-medium truncate",
                                                                task.completed && "text-slate-400 line-through"
                                                            )}>
                                                                {task.title}
                                                            </span>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                {task.deadline && (
                                                                    <span className="text-[10px] text-[#9a631d] bg-[#f6ecd8] dark:bg-amber-900/20 px-1.5 py-0.5 rounded border border-[#e7d5b0] dark:border-amber-900/30 hidden sm:inline-block">
                                                                        期限: {task.deadline}
                                                                    </span>
                                                                )}
                                                                <button
                                                                    onClick={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                                                                    className="text-slate-400 hover:text-primary transition-colors p-1 rounded-md hover:bg-[#edf3e3] dark:hover:bg-slate-800"
                                                                >
                                                                    {expandedTaskId === task.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* Details Accordion */}
                                                        {expandedTaskId === task.id && (
                                                            <div className="mt-3 pt-3 border-t border-[#d7e2c7] dark:border-slate-700 animate-in fade-in slide-in-from-top-1">
                                                                <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                                                                    {task.description}
                                                                </p>

                                                                <div className="flex flex-wrap gap-2 mb-4">
                                                                    {task.estimatedTime && (
                                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#edf3e3] dark:bg-slate-800 text-[10px] text-[#4a5744] dark:text-slate-300">
                                                                            <Clock className="w-3 h-3" /> 所要時間: {task.estimatedTime}
                                                                        </span>
                                                                    )}
                                                                    {task.isOnline && (
                                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#dae7c7]/70 dark:bg-green-900/20 text-[10px] text-[#08482d] dark:text-green-400">
                                                                            <Globe className="w-3 h-3" /> オンライン申請可
                                                                        </span>
                                                                    )}
                                                                    {task.benefitAmount && (
                                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#f6ecd8] dark:bg-yellow-900/20 text-[10px] text-[#9a631d] dark:text-yellow-400 font-bold">
                                                                            <Coins className="w-3 h-3" /> 給付額: {task.benefitAmount.toLocaleString()}円
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                                    {/* Required Documents */}
                                                                    {task.requiredDocs && task.requiredDocs.length > 0 && (
                                                                        <div>
                                                                            <p className="flex items-center gap-1 text-xs font-bold text-foreground mb-2">
                                                                                <FileText className="w-3 h-3" /> 必要書類
                                                                            </p>
                                                                            <ul className="space-y-1">
                                                                                {task.requiredDocs.map((doc, idx) => (
                                                                                    <li key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                                                                                        <span className="w-1 h-1 rounded-full bg-primary/50 shrink-0" />
                                                                                        {doc}
                                                                                    </li>
                                                                                ))}
                                                                            </ul>
                                                                        </div>
                                                                    )}

                                                                    {/* Submit To / Method */}
                                                                    {(task.submitTo || task.officialUrl) && (
                                                                        <div>
                                                                            <p className="flex items-center gap-1 text-xs font-bold text-foreground mb-2">
                                                                                <Building2 className="w-3 h-3" /> 提出先・方法
                                                                            </p>
                                                                            <div className="bg-[#fafcf7] dark:bg-slate-800/50 rounded p-2 border border-[#d7e2c7] dark:border-slate-700">
                                                                                {task.submitTo && (
                                                                                    <p className="text-xs text-muted-foreground">
                                                                                        {task.submitTo}
                                                                                    </p>
                                                                                )}
                                                                                {task.officialUrl && (
                                                                                    <a
                                                                                        href={task.officialUrl}
                                                                                        target="_blank"
                                                                                        rel="noopener noreferrer"
                                                                                        className="flex items-center gap-1 text-xs text-[#9a631d] hover:underline mt-2 font-medium"
                                                                                    >
                                                                                        公式サイトへ <ChevronRight className="w-3 h-3" />
                                                                                    </a>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Footer */}
            <div className="text-center mt-8 animate-fade-in">
                <p className="text-sm text-muted-foreground italic font-medium">
                    To be continued... and LifeBridge is always with you.
                </p>
            </div>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-[460px] bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-800">
                    <DialogHeader className="text-left pr-6">
                        <DialogTitle className="text-[#101410] dark:text-slate-100">
                            {editingEvent ? 'イベントを編集' : '新しいイベントを追加'}
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400">
                            あなたの人生のタイムラインに新しいページを追加しましょう。
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="grid gap-1.5 min-w-0">
                                <Label htmlFor="year" className="flex items-center gap-1.5 text-xs font-semibold text-[#5e5e61]">
                                    <Calendar className="w-3.5 h-3.5" /> 年
                                </Label>
                                <Input
                                    id="year"
                                    inputMode="numeric"
                                    value={formData.year || ''}
                                    onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                                    placeholder="例: 2026"
                                    className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                                />
                            </div>
                            <div className="grid gap-1.5 min-w-0">
                                <Label htmlFor="status" className="flex items-center gap-1.5 text-xs font-semibold text-[#5e5e61]">
                                    <Star className="w-3.5 h-3.5" /> ステータス
                                </Label>
                                <Select
                                    value={formData.status}
                                    onValueChange={(value: TimelineStatus) => setFormData({ ...formData, status: value })}
                                >
                                    <SelectTrigger className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl">
                                        <SelectValue placeholder="ステータスを選択" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="completed">完了 (Completed)</SelectItem>
                                        <SelectItem value="active">現在 (Active)</SelectItem>
                                        <SelectItem value="future">未来 (Future)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-1.5 min-w-0">
                            <Label htmlFor="title" className="flex items-center gap-1.5 text-xs font-semibold text-[#5e5e61]">
                                <Type className="w-3.5 h-3.5" /> タイトル
                            </Label>
                            <Input
                                id="title"
                                value={formData.title || ''}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                placeholder="例: 引越し、マイホーム購入"
                                className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                            />
                        </div>

                        <div className="grid gap-1.5 min-w-0">
                            <Label htmlFor="icon" className="flex items-center gap-1.5 text-xs font-semibold text-[#5e5e61]">
                                <Star className="w-3.5 h-3.5" /> アイコン
                            </Label>
                            <Select
                                value={formData.iconName}
                                onValueChange={(value) => setFormData({ ...formData, iconName: value })}
                            >
                                <SelectTrigger className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl">
                                    <SelectValue placeholder="アイコンを選択" />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.keys(ICON_MAP).map((key) => (
                                        <SelectItem key={key} value={key}>
                                            <div className="flex items-center gap-2">
                                                {(() => {
                                                    const Icon = ICON_MAP[key];
                                                    return <Icon className="w-4 h-4" />;
                                                })()}
                                                <span className="capitalize">{key}</span>
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-1.5 min-w-0">
                            <Label htmlFor="description" className="flex items-center gap-1.5 text-xs font-semibold text-[#5e5e61]">
                                <FileText className="w-3.5 h-3.5" /> 詳細
                            </Label>
                            <Textarea
                                id="description"
                                value={formData.description || ''}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="詳細やメモを入力してください..."
                                className="min-h-[88px] bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                            />
                        </div>
                    </div>
                    <DialogFooter className="gap-2 sm:gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsDialogOpen(false)}
                            className="w-full sm:w-auto h-11 sm:h-10 rounded-full border-[#d7e2c7] text-[#5e5e61]"
                        >
                            キャンセル
                        </Button>
                        <Button
                            type="submit"
                            onClick={handleSave}
                            className="w-full sm:flex-1 h-11 sm:h-10 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] font-semibold"
                        >
                            保存する
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
