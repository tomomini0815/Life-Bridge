import { useEffect, useMemo, useRef, useState } from 'react';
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
import { profileService } from '@/services/ProfileService';

const yearOf = (event: TimelineEvent) => {
    const m = String(event.year).match(/\d{4}/);
    return m ? parseInt(m[0], 10) : NaN;
};

export function LifeTimeline() {
    const { user } = useAuth();
    const [events, setEvents] = useState<TimelineEvent[]>([]);
    const [scenario, setScenario] = useState<TimelineScenario>('current');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);
    const [formData, setFormData] = useState<Partial<TimelineEvent>>({});

    // State for task details expansion
    const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
    const [otherEvents, setOtherEvents] = useState<TimelineEvent[]>([]);
    const [birthDate, setBirthDate] = useState<string | undefined>(() => profileService.getProfile().birthDate);
    const [pastExpanded, setPastExpanded] = useState<boolean | null>(null);
    const nowRef = useRef<HTMLDivElement | null>(null);
    const scrolledForScenario = useRef<string | null>(null);
    const pendingJumpId = useRef<string | null>(null);
    const currentYear = new Date().getFullYear();
    const birthYear = birthDate ? parseInt(birthDate.slice(0, 4), 10) : NaN;

    useEffect(() => profileService.subscribe((profile) => setBirthDate(profile.birthDate)), []);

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
        setOtherEvents(timelineService.getEvents(scenario === 'current' ? 'ideal' : 'current'));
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

    const pastEvents = events.filter((e) => yearOf(e) < currentYear && e.status === 'completed');
    const restEvents = events.filter((e) => !pastEvents.includes(e));
    const showPast = pastExpanded ?? pastEvents.length <= 3;
    const bothScenarios = events.length > 0 && otherEvents.length > 0;
    const currentEvents = scenario === 'current' ? events : otherEvents;
    const idealEvents = scenario === 'ideal' ? events : otherEvents;
    const idealOnly = idealEvents.filter(
        (e) => !currentEvents.some((c) => c.title.trim() === e.title.trim())
    );
    const currentOnly = currentEvents.filter(
        (e) => !idealEvents.some((c) => c.title.trim() === e.title.trim())
    );

    // Decade jump chips: age decades when a birthdate is known,
    // calendar decades otherwise.
    const decades = useMemo(() => {
        const map = new Map<string, { label: string; firstId: string }>();
        for (const e of events) {
            const y = yearOf(e);
            if (Number.isNaN(y)) continue;
            let key: string; let label: string;
            if (!Number.isNaN(birthYear) && y >= birthYear) {
                const d = Math.floor((y - birthYear) / 10) * 10;
                key = `age${d}`; label = `${d}代`;
            } else {
                const d = Math.floor(y / 10) * 10;
                key = `year${d}`; label = `${d}年代`;
            }
            if (!map.has(key)) map.set(key, { label, firstId: e.id });
        }
        return [...map.values()];
    }, [events, birthYear]);

    const jumpToEvent = (id: string) => {
        if (pastEvents.some((e) => e.id === id)) setPastExpanded(true);
        requestAnimationFrame(() => {
            setTimeout(() => {
                document.getElementById(`tl-event-${id}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
        });
    };

    const goToDiffEvent = (target: TimelineScenario, id: string) => {
        if (target === scenario) {
            jumpToEvent(id);
            return;
        }
        pendingJumpId.current = id;
        // Don't let the auto-scroll-to-now effect override this jump.
        scrolledForScenario.current = target;
        setScenario(target);
    };

    useEffect(() => {
        if (!pendingJumpId.current || events.length === 0) return;
        const id = pendingJumpId.current;
        if (!events.some((e) => e.id === id)) return;
        pendingJumpId.current = null;
        const t = setTimeout(() => jumpToEvent(id), 120);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [events, scenario]);

    // On open (and on scenario switch) scroll to the 今ここ line once.
    useEffect(() => {
        if (events.length === 0 || scrolledForScenario.current === scenario) return;
        const t = setTimeout(() => {
            if (nowRef.current) {
                nowRef.current.scrollIntoView({ block: 'start' });
                scrolledForScenario.current = scenario;
            }
        }, 80);
        return () => clearTimeout(t);
    }, [events, scenario]);


    const renderEvent = (event: TimelineEvent) => {
                const IconComponent = ICON_MAP[event.iconName] || Star;
                const totalTasks = event.tasks?.length ?? 0;
                const doneTasks = event.tasks?.filter((t) => t.completed).length ?? 0;
                const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
            const eventYear = yearOf(event);
            const age = !Number.isNaN(birthYear) && !Number.isNaN(eventYear) ? eventYear - birthYear : NaN;

                return (
                    <div key={event.id} id={`tl-event-${event.id}`} className="flex scroll-mt-28 gap-2 sm:gap-3">
                        {/* Year + rail column: the year sits on
                            top, the dot and the line run under it */}
                        <div className="flex w-11 shrink-0 flex-col items-center pt-1.5 sm:w-[52px]">
                            <p className="font-display text-[13px] font-bold leading-none tabular-nums text-[#101410] dark:text-slate-100 sm:text-[15px]">
                                {event.year}
                            </p>
                            {age >= 0 && age <= 120 && (
                                <p className="mt-1 text-[11px] font-semibold tabular-nums text-[#5e5e61] dark:text-slate-400">{age}歳</p>
                            )}
                            <span className={cn(
                                "mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full ring-4",
                                event.status === 'completed' && "bg-[#08482d] ring-[#dae7c7] dark:ring-emerald-950",
                                event.status === 'active' && "bg-[#b87a2b] ring-[#f6ecd8] dark:ring-amber-950",
                                event.status === 'future' && "bg-[#dae7c7] ring-[#edf3e3] dark:bg-slate-600 dark:ring-slate-800"
                            )} />
                            <span className="mt-1.5 w-px flex-1 bg-[#d7e2c7] dark:bg-slate-700" />
                        </div>

                        {/* Card */}
                        <div
                            className={cn(
                            "mb-4 min-w-0 flex-1 rounded-[18px] border bg-white p-4 shadow-[0_4px_12px_-4px_rgba(8,72,45,0.08)] dark:bg-slate-900",
                            event.status === 'active'
                                ? "border-[#e7d5b0] ring-1 ring-[#f6ecd8] dark:border-amber-900/60 dark:ring-amber-950"
                                : "border-[#d7e2c7] dark:border-slate-800",
                            event.status === 'completed' && "bg-[#fafcf7] dark:bg-slate-900/60"
                        )}>
                            <div className="flex items-center gap-2">
                                <IconComponent className={cn(
                                    "h-5 w-5 shrink-0",
                                    event.status === 'completed' && "text-[#08482d] dark:text-emerald-300",
                                    event.status === 'active' && "text-[#9a631d] dark:text-amber-300",
                                    event.status === 'future' && "text-[#5e5e61] dark:text-slate-400"
                                )} />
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
                            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                                {event.description}
                            </p>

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
                                                onClick={(e) => { e.stopPropagation(); onToggleTask(event.id, task.id); }}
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
                                                            onClick={(e) => { e.stopPropagation(); setExpandedTaskId(expandedTaskId === task.id ? null : task.id); }}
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
                                                            {(task.workTime || task.estimatedTime) && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#edf3e3] dark:bg-slate-800 text-[10px] text-[#4a5744] dark:text-slate-300">
                                                                    <Clock className="w-3 h-3" /> 作業: {task.workTime || task.estimatedTime}
                                                                    {task.leadTime && <> ／ 完了まで: {task.leadTime}</>}
                                                                </span>
                                                            )}
                                                            {task.methods && task.methods.length > 0 ? (
                                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#dae7c7]/70 dark:bg-green-900/20 text-[10px] text-[#08482d] dark:text-green-400">
                                                                    <Globe className="w-3 h-3" /> {task.methods.join('・')}
                                                                </span>
                                                            ) : task.isOnline && (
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
                                                                                onClick={(e) => e.stopPropagation()}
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
    };

    const nowIndex = restEvents.findIndex((e) => yearOf(e) >= currentYear);

    const nowLine = (
        <div ref={nowRef} className="flex scroll-mt-28 items-center gap-2 pb-4" aria-label={`今ここ ${currentYear}年`}>
            <span className="flex w-11 shrink-0 justify-center sm:w-[52px]">
                <span className="rounded-full bg-[#b87a2b] px-2 py-0.5 text-[10px] font-bold text-white">今ここ</span>
            </span>
            <span className="h-0.5 flex-1 rounded bg-[#b87a2b]/60" />
            <span className="font-display text-[13px] font-bold tabular-nums text-[#9a631d] dark:text-amber-300">{currentYear}年</span>
        </div>
    );

    return (
        <div className="relative py-2 sm:py-3 px-1 sm:px-2 max-w-2xl mx-auto w-full">
            {/* Header: everything in one row — underline tabs on the
                left (sharing the row's baseline), add (filled main
                button) and the AI icon button at the right end. */}
            <div className="mb-6 flex items-end gap-2 border-b border-[#d7e2c7] dark:border-slate-800">
                <div className="flex min-w-0 flex-1" role="tablist" aria-label="シナリオ切替">
                    {([
                        { value: 'current', label: '現状の未来' },
                        { value: 'ideal', label: '理想の未来' },
                    ] as const).map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            onClick={() => setScenario(option.value)}
                            aria-selected={scenario === option.value}
                            className={cn(
                                "-mb-px flex-1 whitespace-nowrap border-b-2 px-2 py-2.5 text-sm font-semibold transition-colors",
                                scenario === option.value
                                    ? "border-[#08482d] text-[#08482d] dark:border-emerald-400 dark:text-emerald-300"
                                    : "border-transparent text-[#5e5e61] dark:text-slate-400 hover:text-[#101410] dark:hover:text-slate-100"
                            )}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2 pb-1.5">
                    <button type="button" onClick={handleOpenAdd} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-[#0b5436] to-[#08482d] px-4 text-[13px] font-bold text-[#f5f8ef] shadow-sm transition-all hover:brightness-110 active:scale-[0.98]">
                        <Plus className="w-4 h-4" />
                        追加
                    </button>
                    <TimelineGenerator onGenerate={loadEvents} />
                </div>
            </div>

            {bothScenarios && (
                <section aria-label="2つの未来の違い" className="mb-4 rounded-[18px] border border-[#d7e2c7] bg-[#fafcf7] p-4 dark:border-slate-800 dark:bg-slate-900/60">
                    <h2 className="text-[13px] font-bold text-[#08482d] dark:text-emerald-300">
                        {scenario === 'ideal' ? '現状の未来との違い' : '理想の未来との違い'}
                    </h2>
                    {idealOnly.length === 0 && currentOnly.length === 0 ? (
                        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                            2つの未来は同じ内容です。
                        </p>
                    ) : (
                        <div className="mt-2 space-y-2 text-[13px] leading-relaxed">
                            {idealOnly.length > 0 && (
                                <p className="text-[#101410] dark:text-slate-100">
                                    <span className="font-semibold text-[#9a631d] dark:text-amber-300">理想にあって、現状にはない：</span>{' '}
                                    {idealOnly.map((e, i) => (
                                        <span key={e.id}>
                                            {i > 0 && '、'}
                                            <button
                                                type="button"
                                                onClick={() => goToDiffEvent('ideal', e.id)}
                                                className="font-semibold text-[#08482d] underline decoration-[#b9d19b] underline-offset-2 dark:text-emerald-300"
                                            >
                                                {e.title}（{e.year}年）
                                            </button>
                                        </span>
                                    ))}
                                </p>
                            )}
                            {currentOnly.length > 0 && (
                                <p className="text-[#101410] dark:text-slate-100">
                                    <span className="font-semibold text-[#5e5e61] dark:text-slate-400">現状にあって、理想にはない：</span>{' '}
                                    {currentOnly.map((e, i) => (
                                        <span key={e.id}>
                                            {i > 0 && '、'}
                                            <button
                                                type="button"
                                                onClick={() => goToDiffEvent('current', e.id)}
                                                className="font-semibold text-[#08482d] underline decoration-[#b9d19b] underline-offset-2 dark:text-emerald-300"
                                            >
                                                {e.title}（{e.year}年）
                                            </button>
                                        </span>
                                    ))}
                                </p>
                            )}
                            <p className="text-[11px] text-muted-foreground">名前を押すと、その未来に切り替わってイベントまで移動します。</p>
                        </div>
                    )}
                </section>
            )}

            {decades.length >= 2 && (
                <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" aria-label="年代ジャンプ">
                    {decades.map((d) => (
                        <button
                            key={d.label}
                            type="button"
                            onClick={() => jumpToEvent(d.firstId)}
                            className="shrink-0 rounded-full border border-[#d7e2c7] bg-white px-3 py-1.5 text-xs font-bold text-[#08482d] transition-colors hover:bg-[#edf3e3] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300"
                        >
                            {d.label}
                        </button>
                    ))}
                </div>
            )}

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
                            右上のAIボタンから、あなたの未来をシミュレーションしてみましょう。
                        </p>
                    </div>
                ) : (
                    <>
                        {pastEvents.length > 0 && (showPast ? (
                            <>
                                {pastEvents.map(renderEvent)}
                                {pastEvents.length > 3 && (
                                    <button
                                        type="button"
                                        onClick={() => setPastExpanded(false)}
                                        className="mb-4 flex w-full items-center justify-center gap-1 rounded-full border border-[#d7e2c7] bg-white py-2 text-xs font-bold text-[#08482d] dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-300"
                                    >
                                        過去のイベントを折りたたむ
                                        <ChevronUp className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setPastExpanded(true)}
                                className="mb-4 flex w-full items-center justify-center gap-1 rounded-full border border-[#d7e2c7] bg-[#edf3e3] py-2.5 text-xs font-bold text-[#08482d] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300"
                            >
                                過去のイベント {pastEvents.length}件を表示
                                <ChevronDown className="h-3.5 w-3.5" />
                            </button>
                        ))}
                        {restEvents.map((event, i) => (
                            <div key={event.id}>
                                {i === nowIndex && nowLine}
                                {renderEvent(event)}
                            </div>
                        ))}
                        {nowIndex === -1 && nowLine}
                    </>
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
