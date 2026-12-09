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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
        <div className="relative py-4 sm:py-8 px-1 sm:px-6">
            {/* Header Actions */}
            <div className="mb-8 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                <Tabs value={scenario} onValueChange={(v) => setScenario(v as TimelineScenario)} className="w-full sm:w-auto">
                    <TabsList className="grid w-full sm:inline-grid grid-cols-2 gap-1 h-auto p-1 rounded-full bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800">
                        <TabsTrigger value="current" className="rounded-full border-b-0 h-8 py-1.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#08482d] data-[state=active]:text-[#f5f8ef] min-w-0 truncate">現状の未来</TabsTrigger>
                        <TabsTrigger value="ideal" className="rounded-full border-b-0 h-8 py-1.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#08482d] data-[state=active]:text-[#f5f8ef] min-w-0 truncate">理想の未来</TabsTrigger>
                    </TabsList>
                </Tabs>

                <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                    <TimelineGenerator onGenerate={loadEvents} />
                    <Button onClick={handleOpenAdd} className="w-full sm:w-auto rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] font-semibold h-10 px-5 shadow-none">
                        <Plus className="w-4 h-4 mr-1.5" />
                        追加
                    </Button>
                </div>
            </div>

            {/* Central Line */}
            <div className="absolute left-[29px] md:left-1/2 top-32 bottom-0 w-0.5 bg-gradient-to-b from-[#e7d5b0] via-[#b87a2b]/60 to-[#f6ecd8] dark:from-amber-900 dark:via-amber-700 dark:to-amber-900" />

            <div className="space-y-16 min-h-[400px]">
                {events.length === 0 ? (
                    <div className="text-center py-20 text-muted-foreground animate-fade-in">
                        <p>イベントが登録されていません。</p>
                        <p className="text-sm mt-2">「AIで未来を描く」から、あなたの未来をシミュレーションしてみましょう。</p>
                    </div>
                ) : (
                    events.map((event, index) => {
                        const isLeft = index % 2 === 0;
                        const IconComponent = ICON_MAP[event.iconName] || Star;

                        return (
                            <div
                                key={event.id}
                                className={cn(
                                    "relative flex items-start md:items-center group min-h-[120px]",
                                )}
                            >
                                {/* Dot on Line */}
                                <div className={cn(
                                    "absolute left-[20px] md:left-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-4 z-10 transition-all duration-500",
                                    event.status === 'completed' ? "bg-[#b87a2b] border-[#f6ecd8]" :
                                        event.status === 'active' ? "bg-yellow-400 border-yellow-200 scale-125 shadow-[0_0_15px_rgba(250,204,21,0.6)] animate-pulse-soft" :
                                            "bg-slate-200 border-slate-100 dark:bg-slate-700 dark:border-slate-600"
                                )} />

                                {/* Content Card */}
                                <div className={cn(
                                    "ml-16 md:ml-0 w-full md:w-[45%] bg-white/60 dark:bg-black/40 backdrop-blur-md p-5 rounded-2xl border border-white/40 dark:border-white/10 shadow-sm hover:shadow-lg transition-all duration-300 group/card",
                                    isLeft ? "md:mr-auto md:pr-8" : "md:ml-auto md:pl-8",
                                    event.status === 'active' && "border-yellow-400/50 bg-yellow-50/30 dark:bg-yellow-900/10 ring-1 ring-yellow-400/30"
                                )}>
                                    <div className="absolute top-3 right-3 flex gap-1.5 opacity-100 md:opacity-0 md:group-hover/card:opacity-100 transition-opacity">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleOpenEdit(event); }}
                                            className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                        >
                                            <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); handleDelete(event.id); }}
                                            className="p-1.5 rounded-full bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                                        >
                                            <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                        </button>
                                    </div>

                                    <div className="flex items-start justify-between mb-2">
                                        <span className={cn(
                                            "text-sm font-bold px-2 py-0.5 rounded-md",
                                            event.status === 'future' ? "text-muted-foreground bg-[#edf3e3] dark:bg-slate-800" : "text-[#9a631d] bg-[#f6ecd8] dark:text-amber-300 dark:bg-amber-950/50"
                                        )}>
                                            {event.year}
                                        </span>
                                        {event.status === 'active' && (
                                            <span className="flex items-center text-xs font-bold text-yellow-600 dark:text-yellow-400 animate-pulse mr-8">
                                                <Star className="w-3 h-3 mr-1 fill-yellow-400" />
                                                NOW
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-lg font-bold flex items-center gap-2 mb-2 text-foreground pr-8">
                                        <IconComponent className={cn(
                                            "w-5 h-5",
                                            event.status === 'future' ? "text-muted-foreground" : "text-[#9a631d]"
                                        )} />
                                        {event.title}
                                    </h3>

                                    <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                                        {event.description}
                                    </p>

                                    {/* Tasks List */}
                                    <div className="space-y-2">
                                        {event.tasks && event.tasks.length > 0 && event.tasks.map((task) => (
                                            <div key={task.id} className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 border border-slate-100 dark:border-slate-700/50">
                                                <div className="flex items-start gap-3">
                                                    <button
                                                        onClick={() => onToggleTask(event.id, task.id)}
                                                        className="mt-0.5 text-slate-400 hover:text-green-500 transition-colors shrink-0"
                                                    >
                                                        {task.completed ? (
                                                            <CheckCircle2 className="w-5 h-5 text-green-500" />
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
                                                                    <span className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-900/20 px-1.5 py-0.5 rounded border border-amber-100 dark:border-amber-900/30 hidden sm:inline-block">
                                                                        期限: {task.deadline}
                                                                    </span>
                                                                )}
                                                                <button
                                                                    onClick={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                                                                    className="text-slate-400 hover:text-primary transition-colors p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                                                                >
                                                                    {expandedTaskId === task.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* Details Accordion */}
                                                        {expandedTaskId === task.id && (
                                                            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 animate-in fade-in slide-in-from-top-1">
                                                                <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                                                                    {task.description}
                                                                </p>

                                                                <div className="flex flex-wrap gap-2 mb-4">
                                                                    {task.estimatedTime && (
                                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300">
                                                                            <Clock className="w-3 h-3" /> 所要時間: {task.estimatedTime}
                                                                        </span>
                                                                    )}
                                                                    {task.isOnline && (
                                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-green-50 dark:bg-green-900/20 text-[10px] text-green-600 dark:text-green-400">
                                                                            <Globe className="w-3 h-3" /> オンライン申請可
                                                                        </span>
                                                                    )}
                                                                    {task.benefitAmount && (
                                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-yellow-50 dark:bg-yellow-900/20 text-[10px] text-yellow-600 dark:text-yellow-400 font-bold">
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
                                                                            <div className="bg-slate-50 dark:bg-slate-800/50 rounded p-2 border border-slate-100 dark:border-slate-700">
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
            <div className="text-center mt-12 animate-fade-in">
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
