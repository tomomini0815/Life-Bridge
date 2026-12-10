import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/ui/numeric-input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { timelineService, UserInputForAI } from '@/services/TimelineService';
import { ChevronRight, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface TimelineGeneratorProps {
    onGenerate: () => void;
}

export function TimelineGenerator({ onGenerate }: TimelineGeneratorProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [formData, setFormData] = useState<UserInputForAI>({
        age: 30,
        job: '',
        currentStatus: '',
        goals: ''
    });

    const handleGenerate = async () => {
        setIsLoading(true);
        try {
            await timelineService.generateAiEvents(formData);
            setIsOpen(false);
            onGenerate(); // Refresh parent
        } catch (error: any) {
            console.error("Failed to generate timeline", error);
            const errorMessage = error?.message || "不明なエラーが発生しました。";
            toast.error(`AI生成に失敗しました: ${errorMessage}`, {
                description: "設定（APIキー等）を確認するか、時間をおいて再試行してください。",
                duration: 5000,
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                {/* AI entry as a gradient banner card, the pattern
                    popular apps use for their headline AI feature. */}
                <Button className="flex h-auto w-full items-center gap-3 rounded-2xl bg-[linear-gradient(135deg,#0b5436_0%,#08482d_100%)] px-4 py-3.5 text-left text-[#f5f8ef] shadow-[0_4px_12px_-4px_rgba(8,72,45,0.25)] transition-opacity hover:opacity-95">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
                        <Sparkles className="h-5 w-5 text-[#f6ecd8]" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold leading-tight">AIで未来を描く</span>
                        <span className="mt-0.5 block text-[11px] leading-tight text-[#f5f8ef]/75">3つの質問に答えるだけで、未来のイベントを自動作成</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#f5f8ef]/60" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-[#b87a2b]" />
                        AI未来タイムライン生成
                    </DialogTitle>
                    <DialogDescription>
                        あなたの現状と夢を教えてください。AIが「現状の延長線上の未来」と「理想の未来」の2つのシナリオを提案します。
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-2">
                    <div className="grid gap-1.5">
                        <Label htmlFor="age">現在の年齢</Label>
                        <NumericInput
                            id="age"
                            min={0}
                            max={120}
                            value={formData.age}
                            onValueChange={(val) => setFormData({ ...formData, age: val })}
                            placeholder="30"
                            className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                        />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="job">現在の職業</Label>
                        <Input
                            id="job"
                            value={formData.job}
                            onChange={(e) => setFormData({ ...formData, job: e.target.value })}
                            placeholder="例: ITエンジニア"
                            className="h-11 sm:h-10 bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                        />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="currentStatus">現状・悩み</Label>
                        <Textarea
                            id="currentStatus"
                            value={formData.currentStatus}
                            onChange={(e) => setFormData({ ...formData, currentStatus: e.target.value })}
                            placeholder="例: 仕事は順調だが、毎日忙しくて自分の時間が取れない。貯金は少しずつできている。"
                            className="bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                        />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="goals">将来の夢・目標</Label>
                        <Textarea
                            id="goals"
                            value={formData.goals}
                            onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                            placeholder="例: 40歳までに独立したい。海外に移住してのんびり暮らしたい。家族との時間を大切にしたい。"
                            className="bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-700 rounded-xl"
                        />
                    </div>
                </div>

                <DialogFooter>
                    <Button onClick={handleGenerate} disabled={isLoading} className="w-full h-11 rounded-full bg-[#b87a2b] hover:bg-[#9a631d] text-white font-semibold shadow-none">
                        {isLoading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                未来を構想中...
                            </>
                        ) : (
                            <>
                                <Sparkles className="w-4 h-4 mr-2" />
                                タイムラインを生成
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
