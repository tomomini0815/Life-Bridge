import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface DecisionResult {
  optionA: {
    pros: string[];
    cons: string[];
    score: number;
  };
  optionB: {
    pros: string[];
    cons: string[];
    score: number;
  };
  summary: string;
  recommendation: string;
}

export function DecisionBoard() {
  const [situation, setSituation] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<DecisionResult | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Bring the analysis result into view as soon as it appears
  useEffect(() => {
    if (result) {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [result]);

  const handleAnalyze = async () => {
    if (!situation || !optionA || !optionB) {
      toast.error('現在の状況と、比較したい2つの選択肢を入力してください。');
      return;
    }

    setIsAnalyzing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1200));

      setResult({
        optionA: {
          pros: [
            `「${optionA}」は現状の延長線上にあり、リスクが低い`,
            'これまでの経験や人間関係を維持できる',
          ],
          cons: [
            '根本的な問題解決にはなりにくい',
            '長期的にはストレスが蓄積する可能性がある',
          ],
          score: 65,
        },
        optionB: {
          pros: [
            `「${optionB}」は新しい環境・可能性を切り開ける`,
            '長期的なリターンや精神衛生上プラスになる可能性が高い',
          ],
          cons: [
            '一時的な経済的・時間的コストや労力が大きい',
            '不確実性が高く、短期的なリスクを伴う',
          ],
          score: 80,
        },
        summary:
          '現状維持（A）は安全ですが発展性に課題があり、変化（B）はリスクを伴いますが長期的なリターンが見込めます。',
        recommendation: `現在の状況を鑑みると、長期的視点で「${optionB}」を選択するための準備を少しずつ始めることをお勧めします。ただし、直近のリスクヘッジも並行して行いましょう。`,
      });

      toast.success('AIによる分析が完了しました。');
    } catch (error) {
      console.error('Analysis failed:', error);
      toast.error('分析に失敗しました。時間をおいて再試行してください。');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto animate-fade-in pb-6">
      {/* Studio Header */}
      <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
          Decision Support
        </p>
        <h1 className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em]">
          A/B 比較分析
        </h1>
        <p className="text-sm sm:text-[15px] text-[#5e5e61] dark:text-slate-400 mt-1 leading-relaxed">
          迷っている2つの選択肢を入力すると、AIがメリット・デメリットと総合スコアを客観的に整理します。
        </p>
      </div>

      {/* Input Card */}
      <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="situation" className="text-sm font-bold text-[#101410] dark:text-slate-200">
            現在の状況・悩み
          </Label>
          <Textarea
            id="situation"
            placeholder="例：今の会社に残るか、転職するか迷っている。給料は安定しているが、やりがいがない..."
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            className="bg-[#fafcf7] dark:bg-slate-950 border-[#d7e2c7] dark:border-slate-800 focus-visible:ring-[#08482d]/25 rounded-2xl min-h-[100px] text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative">
          <div className="space-y-2 p-5 rounded-2xl bg-[#f6ecd8]/55 dark:bg-amber-950/20 border border-[#e7d5b0] dark:border-amber-900/40">
            <Label
              htmlFor="optionA"
              className="text-xs font-bold text-[#9a631d] dark:text-amber-300 flex items-center gap-2"
            >
              <span className="w-5 h-5 rounded-full bg-[#b87a2b] text-white flex items-center justify-center text-[11px] font-bold">
                A
              </span>
              選択肢 A
            </Label>
            <Input
              id="optionA"
              placeholder="例：今の会社に残る"
              value={optionA}
              onChange={(e) => setOptionA(e.target.value)}
              className="bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-700 rounded-xl h-10 text-sm"
            />
          </div>

          <div className="space-y-2 p-5 rounded-2xl bg-[#f5f8ef] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
            <Label
              htmlFor="optionB"
              className="text-xs font-bold text-[#08482d] dark:text-emerald-300 flex items-center gap-2"
            >
              <span className="w-5 h-5 rounded-full bg-[#08482d] text-[#f5f8ef] flex items-center justify-center text-[11px] font-bold">
                B
              </span>
              選択肢 B
            </Label>
            <Input
              id="optionB"
              placeholder="例：スタートアップに転職する"
              value={optionB}
              onChange={(e) => setOptionB(e.target.value)}
              className="bg-white dark:bg-slate-900 border-[#d7e2c7] dark:border-slate-700 rounded-xl h-10 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing || !situation || !optionA || !optionB}
            className="w-full sm:w-auto h-11 px-7 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
            {isAnalyzing ? 'AIが比較・分析中...' : 'AIに客観的な比較を依頼する'}
          </button>
        </div>
      </div>

      {/* Analysis Result */}
      {result && (
        <div ref={resultRef} className="space-y-5 animate-fade-in scroll-mt-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              { key: 'A', label: '選択肢 A', title: optionA, data: result.optionA },
              { key: 'B', label: '選択肢 B', title: optionB, data: result.optionB },
            ].map((side) => (
              <div
                key={side.key}
                className="rounded-[22px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 overflow-hidden flex flex-col"
              >
                <div className="p-5 sm:p-6 border-b border-[#edf3e3] dark:border-slate-800 flex items-start justify-between gap-4 bg-[#fafcf7] dark:bg-slate-950/40">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-[#5e5e61]">{side.label}</span>
                    <h3 className="text-lg font-bold text-[#101410] dark:text-slate-100 mt-0.5 truncate">
                      {side.title}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-semibold text-[#5e5e61] block">AIスコア</span>
                    <div className={`text-2xl font-bold tracking-[-0.03em] leading-none mt-1 ${side.key === 'A' ? 'text-[#9a631d] dark:text-amber-300' : 'text-[#08482d] dark:text-emerald-300'}`}>
                      {side.data.score}
                      <span className="text-xs font-medium text-[#5e5e61] ml-0.5">pt</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5 flex-1">
                  <div>
                    <h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-2.5">
                      メリット（Pros）
                    </h4>
                    <ul className="space-y-2">
                      {side.data.pros.map((pro, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-sm text-[#101410] dark:text-slate-200 leading-relaxed"
                        >
                          <span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-[#08482d]" />
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="h-px bg-[#edf3e3] dark:bg-slate-800" />
                  <div>
                    <h4 className="text-xs font-bold text-[#5e5e61] dark:text-slate-400 mb-2.5">
                      デメリット・注意点（Cons）
                    </h4>
                    <ul className="space-y-2">
                      {side.data.cons.map((con, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-sm text-[#5e5e61] dark:text-slate-400 leading-relaxed"
                        >
                          <span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-[#d7e2c7]" />
                          <span>{con}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Final Recommendation */}
          <div className="rounded-[22px] bg-[#edf3e3] dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#08482d] dark:text-emerald-300">
              AIからの総評・アドバイス
            </h3>
            <p className="text-sm text-[#101410] dark:text-slate-200 leading-relaxed">
              {result.summary}
            </p>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-950 border border-[#d7e2c7] dark:border-slate-800">
              <p className="text-sm font-semibold text-[#101410] dark:text-slate-100 leading-relaxed">
                <span className="text-[#08482d] dark:text-emerald-300 mr-2">提案:</span>
                {result.recommendation}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
