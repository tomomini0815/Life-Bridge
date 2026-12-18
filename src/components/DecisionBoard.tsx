import { useEffect, useRef, useState} from 'react';
import { Input} from '@/components/ui/input';
import { Label} from '@/components/ui/label';
import { Textarea} from '@/components/ui/textarea';
import { Loader2, AlertCircle, RotateCcw, CheckCircle2} from 'lucide-react';
import { toast} from 'sonner';
import { GeminiService} from '@/services/GeminiService';
import { profileService} from '@/services/ProfileService';
import { useAuth} from '@/contexts/AuthContext';
import { useNavigate} from 'react-router-dom';

interface Point {
title: string;
detail: string;
}

interface OptionAnalysis {
score: number;
scoreReason: string;
pros: Point[];
cons: Point[];
suitableFor: string;
costsAndProcedures: string[];
}

interface ComparisonRow {
aspect: string;
a: string;
b: string;
advantage: 'A' | 'B' | '互角';
}

interface DecisionResult {
optionA: OptionAnalysis;
optionB: OptionAnalysis;
comparison: ComparisonRow[];
summary: string;
conditions: string;
decidingFactors: string[];
nextChecks: { what: string; where: string}[];
pitfalls: string[];
missingInfo: string[];
}

const ANALYSIS_STAGES = [
'状況と前提を整理しています…',
'関係する制度・税金・給付を調べています…',
'費用と手続き、期限を比較しています…',
'リスクと落とし穴を確認しています…',
'総評と、次に確認すべきことをまとめています…',
];

const EMPLOYMENT_LABELS: Record<string, string> = {
employed: '会社員・公務員等（雇用されている）',
sole_proprietor: '個人事業主',
corporation: '法人経営者・役員',
unemployed: '無職・求職中',
};

function buildProfileSummary(): string {
try {
const p = profileService.getProfile();
const lines: string[] = [];
if (p.birthDate) {
const birth = new Date(p.birthDate);
const age = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 3600 * 1000));
if (age >= 0 && age <= 120) lines.push(`年齢: ${age}歳`);
}
const employment = (p.employmentStatus || [])
.map((s) => EMPLOYMENT_LABELS[s] || s)
.join('、');
if (employment) lines.push(`雇用形態: ${employment}`);
if (p.annualIncome > 0) lines.push(`年収: 約${Math.round(p.annualIncome / 10000)}万円`);
lines.push(`配偶者: ${p.hasSpouse? 'あり': 'なし'}`);
if (p.numberOfChildren > 0) {
const ages = p.childrenAges?.length? `（${p.childrenAges.join('歳、')}歳）`: '';
lines.push(`子ども: ${p.numberOfChildren}人${ages}`);
} else {
lines.push('子ども: なし');
}
if (p.businessStartDate) lines.push(`開業日・設立日: ${p.businessStartDate}`);
if (p.hasBlueTaxReturn) lines.push('青色申告: している');
if (p.isSmallBusinessMutualAidJoined) lines.push('小規模企業共済: 加入している');
return lines.join('\n');
} catch {
return '';
}
}

const SYSTEM_INSTRUCTION = `あなたは日本の制度・税金・手続き・家計に詳しい、LifeBridgeの意思決定アドバイザーです。ユーザーが迷っている2つの選択肢を、調査した上で詳しく比較分析します。

絶対に守ること:
- 一般論の言い換えは禁止。「リスクが低い」「新しい可能性が開ける」「コストがかかる」のような、どんな選択肢にも当てはまる文章を書かない。
- その選択肢固有の制度・税金・費用・手続き・期限・リスクを具体的に書く。例: 法人で家を買うなら役員社宅の家賃設定・減価償却・住宅ローン控除が使えない・売却時の法人税・役員貸付の認定利息、個人で買うなら住宅ローン控除（借入限度額・控除率・期間）、団体信用生命保険、固定資産税、相続時の小規模宅地等の特例、といった粒度。
- 金額・年数・割合・期限など数字を入れる（例:「控除率0.7%で最大13年間」「申請期限は原則○か月以内」「費用の目安は○万円前後」）。
- ただし、制度の金額・要件・期限に確信が持てないもの、自治体や年度で変わるものは、断定せず文末に「（要確認）」と付け、どこで確認すべきかも書く。存在しない制度や、終了した制度を現行として書かない。
- スコアは0〜100で、その人の状況・前提に照らした根拠を1行で示す。両方に同じような点数を機械的に付けない。条件次第で逆転するなら、その条件を総評で明示する。
- 入力された状況・プロフィールに書かれていない事実を勝手に仮定しない。前提が足りない点は missingInfo に挙げる。
- 日本語で、です・ます調。専門用語には短い補足を付ける。

出力は指定されたJSON形式のみ。前置き・後書き・コードフェンスは付けない。`;

function buildPrompt(situation: string, optionA: string, optionB: string, profile: string): string {
return `次の2つの選択肢を詳しく比較分析してください。


${situation}

${optionA}
${optionB}


${profile || '（未設定）'}

次のJSON形式で出力してください:
{
"optionA": {
"score": 0から100の整数,
"scoreReason": "その点数の根拠を1行で（この人の状況に照らして）",
"pros": [{"title": "メリットの見出し", "detail": "具体的な説明2〜3行。制度名・金額・年数・割合などの数字を含める"}],
"cons": [{"title": "デメリット・注意点の見出し", "detail": "具体的な説明2〜3行。数字を含める"}],
"suitableFor": "この選択肢が向いている人・条件を2〜3行で",
"costsAndProcedures": ["かかる費用・手続きの要点（金額の目安・期限・窓口を含めて1行ずつ）"]
},
"optionB": { "optionAと同じ形式"},
"comparison": [
{"aspect": "比較の観点（テーマに合わせて5〜7個選ぶ。例: 初期費用、税金、融資・審査、毎月の負担、リスク、将来の自由度、手続きの手間）",
"a": "Aの内容を具体的に1〜2行", "b": "Bの内容を具体的に1〜2行",
"advantage": "A" または "B" または "互角"}
],
"summary": "総評を3〜5行。どちらがどういう条件で有利かを明示する",
"conditions": "判断が逆転する条件・境目を2〜3行（例: ○○が△△を超えるならA、そうでなければB）",
"decidingFactors": ["判断の決め手になるポイントを3〜4件"],
"nextChecks": [{"what": "次に確認すべきこと", "where": "具体的な確認先・書類（例: 取引銀行の融資担当、税理士、市区町村窓口、契約書の○○条項）"}],
"pitfalls": ["見落としがちな落とし穴を2〜4件"],
"missingInfo": ["この情報があると分析の精度が上がる、という不足している前提を0〜4件。十分なら空配列"]
}

pros と cons は各4〜5件、costsAndProcedures は3〜5件、nextChecks は3〜5件にしてください。`;
}

// --- Normalization: tolerate missing fields / odd shapes from the model ---

function asString(v: unknown): string {
return typeof v === 'string'? v.trim(): v == null? '': String(v);
}

function asStringArray(v: unknown): string[] {
if (!Array.isArray(v)) return [];
return v.map(asString).filter(Boolean);
}

function asPoints(v: unknown): Point[] {
if (!Array.isArray(v)) return [];
return v
.map((item) => {
if (typeof item === 'string') return { title: item, detail: ''};
const o = (item?? {}) as Record<string, unknown>;
return { title: asString(o.title), detail: asString(o.detail)};
})
.filter((p) => p.title || p.detail);
}

function asOption(v: unknown): OptionAnalysis {
const o = (v?? {}) as Record<string, unknown>;
const rawScore = Number(o.score);
return {
score: Number.isFinite(rawScore)? Math.min(100, Math.max(0, Math.round(rawScore))): 50,
scoreReason: asString(o.scoreReason),
pros: asPoints(o.pros),
cons: asPoints(o.cons),
suitableFor: asString(o.suitableFor),
costsAndProcedures: asStringArray(o.costsAndProcedures),
};
}

function normalizeResult(raw: unknown): DecisionResult {
const o = (raw?? {}) as Record<string, unknown>;
const comparison: ComparisonRow[] = Array.isArray(o.comparison)
? o.comparison
.map((row) => {
const r = (row?? {}) as Record<string, unknown>;
const adv = asString(r.advantage);
return {
aspect: asString(r.aspect),
a: asString(r.a),
b: asString(r.b),
advantage: (adv === 'A' || adv === 'B'? adv: '互角') as ComparisonRow['advantage'],
};
})
.filter((r) => r.aspect && (r.a || r.b))
: [];
const nextChecks = Array.isArray(o.nextChecks)
? o.nextChecks
.map((item) => {
if (typeof item === 'string') return { what: item, where: ''};
const c = (item?? {}) as Record<string, unknown>;
return { what: asString(c.what), where: asString(c.where)};
})
.filter((c) => c.what)
: [];
return {
optionA: asOption(o.optionA),
optionB: asOption(o.optionB),
comparison,
summary: asString(o.summary),
conditions: asString(o.conditions),
decidingFactors: asStringArray(o.decidingFactors),
nextChecks,
pitfalls: asStringArray(o.pitfalls),
missingInfo: asStringArray(o.missingInfo),
};
}

function parseJson(text: string): unknown {
const cleaned = text.replace(/```json|```/g, '').trim();
try {
return JSON.parse(cleaned);
} catch {
const start = cleaned.indexOf('{');
const end = cleaned.lastIndexOf('}');
if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
throw new Error('PARSE_ERROR');
}
}

function friendlyError(error: unknown): string {
const msg = error instanceof Error? error.message: String(error);
if (msg.includes('401') || msg.includes('403') || msg.includes('unauthorized') || msg.includes('JWT')) {
return 'AI分析を使うにはログインが必要です。ログインし直してから、もう一度お試しください。';
}
if (msg.includes('429') || msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED')) {
return 'AIの利用上限に達しています。しばらく時間をおいてから再試行してください。';
}
if (msg.includes('PARSE_ERROR')) {
return 'AIの回答を読み取れませんでした。もう一度分析すると直ることが多いです。';
}
if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('network')) {
return '通信に失敗しました。インターネット接続を確認して再試行してください。';
}
return '分析に失敗しました。時間をおいて再試行してください。';
}

export function DecisionBoard() {
const { isGuest} = useAuth();
const navigate = useNavigate();
const [situation, setSituation] = useState('');
const [optionA, setOptionA] = useState('');
const [optionB, setOptionB] = useState('');
const [isAnalyzing, setIsAnalyzing] = useState(false);
const [stage, setStage] = useState(0);
const [result, setResult] = useState<DecisionResult | null>(null);
const [errorMessage, setErrorMessage] = useState<string | null>(null);
const resultRef = useRef<HTMLDivElement>(null);

// Bring the analysis result into view as soon as it appears
useEffect(() => {
if (result) {
resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start'});
}
}, [result]);

// Rotate progress messages while the AI works, so the wait feels shorter
useEffect(() => {
if (!isAnalyzing) return;
setStage(0);
const timer = setInterval(
() => setStage((s) => Math.min(s + 1, ANALYSIS_STAGES.length - 1)),
3500,
);
return () => clearInterval(timer);
}, [isAnalyzing]);

const handleAnalyze = async () => {
// Demo (guest) has no real session, so the Gemini proxy rejects it.
// Explain up front with a login path instead of a failed analysis,
// same as AI timeline generation.
if (isGuest) {
setErrorMessage('AI分析を使うにはログインが必要です。デモモードではAI分析は使えません。ログインすると利用できます。');
return;
}
if (!situation ||!optionA ||!optionB) {
toast.error('現在の状況と、比較したい2つの選択肢を入力してください。');
return;
}

setIsAnalyzing(true);
setErrorMessage(null);
try {
const prompt = buildPrompt(situation, optionA, optionB, buildProfileSummary());
const text = await GeminiService.generateText(prompt, SYSTEM_INSTRUCTION, true);
const parsed = normalizeResult(parseJson(text));
if (!parsed.summary && parsed.optionA.pros.length === 0 && parsed.optionB.pros.length === 0) {
throw new Error('PARSE_ERROR');
}
setResult(parsed);
toast.success('AIによる分析が完了しました。');
} catch (error) {
console.error('Analysis failed:', error);
setErrorMessage(friendlyError(error));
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
迷っている2つの選択肢を入力すると、AIが制度・税金・費用・手続き・リスクまで調べて、メリット・デメリットと比較表、判断の決め手を詳しく整理します。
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
<p className="text-xs text-[#5e5e61] dark:text-slate-400 leading-relaxed">
金額・時期・家族構成など前提を詳しく書くほど、分析の精度が上がります。
</p>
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

<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
<p className="text-xs text-[#5e5e61] dark:text-slate-400" aria-live="polite">
{isAnalyzing? ANALYSIS_STAGES[stage]: isGuest? 'デモモードではAI分析は使えません。ログインすると利用できます。': '分析には30秒ほどかかることがあります。'}
</p>
<button
type="button"
onClick={handleAnalyze}
disabled={isAnalyzing ||!situation ||!optionA ||!optionB}
className="w-full sm:w-auto h-11 px-7 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shrink-0"
>
{isAnalyzing && <Loader2 className="w-4 h-4 animate-spin" />}
{isAnalyzing? 'AIが比較・分析中...': 'AIに客観的な比較を依頼する'}
</button>
</div>

{isAnalyzing && (
<div className="space-y-1.5" aria-hidden="true">
{ANALYSIS_STAGES.map((label, i) => (
<div key={label} className="flex items-center gap-2 text-xs">
{i < stage? (
<CheckCircle2 className="w-3.5 h-3.5 text-[#08482d] shrink-0" />
): i === stage? (
<Loader2 className="w-3.5 h-3.5 animate-spin text-[#08482d] shrink-0" />
): (
<span className="w-3.5 h-3.5 rounded-full border border-[#d7e2c7] shrink-0" />
)}
<span className={i <= stage? 'text-[#101410] dark:text-slate-200': 'text-[#5e5e61]/60'}>
{label}
</span>
</div>
))}
</div>
)}

{errorMessage &&!isAnalyzing && (
<div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-[#f6ecd8]/70 dark:bg-amber-950/20 border border-[#e7d5b0] dark:border-amber-900/40">
<p className="flex items-start gap-2 text-sm text-[#101410] dark:text-slate-200 leading-relaxed flex-1">
<AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#9a631d]" />
{errorMessage}
</p>
{isGuest? (
<button
type="button"
onClick={() => navigate('/login')}
className="h-10 px-5 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
>
ログインする
</button>
): (
<button
type="button"
onClick={handleAnalyze}
className="h-10 px-5 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
>
<RotateCcw className="w-4 h-4" />
もう一度分析する
</button>
)}
</div>
)}
</div>

{/* Analysis Result */}
{result && (
<div ref={resultRef} className="space-y-5 animate-fade-in scroll-mt-20">
<div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
{[
{ key: 'A', label: '選択肢 A', title: optionA, data: result.optionA},
{ key: 'B', label: '選択肢 B', title: optionB, data: result.optionB},
].map((side) => (
<div
key={side.key}
className="rounded-[22px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 overflow-hidden flex flex-col"
>
<div className="p-5 sm:p-6 border-b border-[#edf3e3] dark:border-slate-800 bg-[#fafcf7] dark:bg-slate-950/40">
<div className="flex items-start justify-between gap-4">
<div className="min-w-0">
<span className="text-[11px] font-semibold text-[#5e5e61]">{side.label}</span>
<h3 className="text-lg font-bold text-[#101410] dark:text-slate-100 mt-0.5 break-words">
{side.title}
</h3>
</div>
<div className="text-right shrink-0">
<span className="text-[10px] font-semibold text-[#5e5e61] block">AIスコア</span>
<div className={`text-2xl font-bold tracking-[-0.03em] leading-none mt-1 ${side.key === 'A'? 'text-[#9a631d] dark:text-amber-300': 'text-[#08482d] dark:text-emerald-300'}`}>
{side.data.score}
<span className="text-xs font-medium text-[#5e5e61] ml-0.5">pt</span>
</div>
</div>
</div>
{side.data.scoreReason && (
<p className="text-xs text-[#5e5e61] dark:text-slate-400 leading-relaxed mt-2">
{side.data.scoreReason}
</p>
)}
</div>

<div className="p-5 sm:p-6 space-y-5 flex-1">
{side.data.pros.length > 0 && (
<div>
<h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-2.5">
メリット（Pros）
</h4>
<ul className="space-y-3">
{side.data.pros.map((pro, i) => (
<li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed">
<span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-[#08482d]" />
<span className="min-w-0">
<span className="font-semibold text-[#101410] dark:text-slate-100">{pro.title}</span>
{pro.detail && (
<span className="block text-[#5e5e61] dark:text-slate-400 mt-0.5">{pro.detail}</span>
)}
</span>
</li>
))}
</ul>
</div>
)}
{side.data.cons.length > 0 && (
<>
<div className="h-px bg-[#edf3e3] dark:bg-slate-800" />
<div>
<h4 className="text-xs font-bold text-[#5e5e61] dark:text-slate-400 mb-2.5">
デメリット・注意点（Cons）
</h4>
<ul className="space-y-3">
{side.data.cons.map((con, i) => (
<li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed">
<span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-[#b87a2b]" />
<span className="min-w-0">
<span className="font-semibold text-[#101410] dark:text-slate-100">{con.title}</span>
{con.detail && (
<span className="block text-[#5e5e61] dark:text-slate-400 mt-0.5">{con.detail}</span>
)}
</span>
</li>
))}
</ul>
</div>
</>
)}
{side.data.suitableFor && (
<>
<div className="h-px bg-[#edf3e3] dark:bg-slate-800" />
<div>
<h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-1.5">
向いている人・条件
</h4>
<p className="text-sm text-[#101410] dark:text-slate-200 leading-relaxed">
{side.data.suitableFor}
</p>
</div>
</>
)}
{side.data.costsAndProcedures.length > 0 && (
<>
<div className="h-px bg-[#edf3e3] dark:bg-slate-800" />
<div>
<h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-2">
かかる費用・手続きの要点
</h4>
<ul className="space-y-1.5">
{side.data.costsAndProcedures.map((item, i) => (
<li
key={i}
className="flex items-start gap-2 text-sm text-[#101410] dark:text-slate-200 leading-relaxed"
>
<span className="mt-2 shrink-0 w-1 h-1 rounded-full bg-[#5e5e61]" />
<span className="min-w-0">{item}</span>
</li>
))}
</ul>
</div>
</>
)}
</div>
</div>
))}
</div>

{/* Comparison table */}
{result.comparison.length > 0 && (
<div className="rounded-[22px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 overflow-hidden">
<h3 className="text-sm font-bold text-[#08482d] dark:text-emerald-300 px-5 sm:px-6 pt-5 pb-3">
観点別の比較
</h3>
{/* Desktop table */}
<div className="hidden md:block overflow-x-auto">
<table className="w-full text-sm">
<thead>
<tr className="bg-[#fafcf7] dark:bg-slate-950/40 text-left">
<th className="px-6 py-2.5 font-bold text-[#101410] dark:text-slate-100 w-[18%]">観点</th>
<th className="px-4 py-2.5 font-bold text-[#9a631d] dark:text-amber-300 w-[36%]">
A：{optionA}
</th>
<th className="px-4 py-2.5 font-bold text-[#08482d] dark:text-emerald-300 w-[36%]">
B：{optionB}
</th>
<th className="px-4 py-2.5 font-bold text-[#101410] dark:text-slate-100 w-[10%]">有利</th>
</tr>
</thead>
<tbody>
{result.comparison.map((row, i) => (
<tr key={i} className="border-t border-[#edf3e3] dark:border-slate-800 align-top">
<td className="px-6 py-3 font-semibold text-[#101410] dark:text-slate-100">{row.aspect}</td>
<td className="px-4 py-3 text-[#5e5e61] dark:text-slate-300 leading-relaxed">{row.a}</td>
<td className="px-4 py-3 text-[#5e5e61] dark:text-slate-300 leading-relaxed">{row.b}</td>
<td className="px-4 py-3">
<span
className={`inline-flex items-center justify-center min-w-7 h-6 px-2 rounded-full text-xs font-bold ${
row.advantage === 'A'
? 'bg-[#f6ecd8] text-[#9a631d]'
: row.advantage === 'B'
? 'bg-[#dae7c7] text-[#08482d]'
: 'bg-[#edf3e3] text-[#5e5e61]'
}`}
>
{row.advantage}
</span>
</td>
</tr>
))}
</tbody>
</table>
</div>
{/* Mobile stacked */}
<div className="md:hidden px-5 pb-5 space-y-4">
{result.comparison.map((row, i) => (
<div key={i} className={i > 0? 'pt-4 border-t border-[#edf3e3] dark:border-slate-800': ''}>
<div className="flex items-center justify-between gap-3 mb-2">
<h4 className="text-sm font-bold text-[#101410] dark:text-slate-100">{row.aspect}</h4>
<span
className={`inline-flex items-center justify-center min-w-7 h-6 px-2 rounded-full text-xs font-bold shrink-0 ${
row.advantage === 'A'
? 'bg-[#f6ecd8] text-[#9a631d]'
: row.advantage === 'B'
? 'bg-[#dae7c7] text-[#08482d]'
: 'bg-[#edf3e3] text-[#5e5e61]'
}`}
>
{row.advantage === '互角'? '互角': `${row.advantage}が有利`}
</span>
</div>
<div className="space-y-2">
<p className="text-sm leading-relaxed flex items-start gap-2">
<span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-[#b87a2b] text-white flex items-center justify-center text-[11px] font-bold">
A
</span>
<span className="text-[#5e5e61] dark:text-slate-300 min-w-0">{row.a}</span>
</p>
<p className="text-sm leading-relaxed flex items-start gap-2">
<span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-[#08482d] text-[#f5f8ef] flex items-center justify-center text-[11px] font-bold">
B
</span>
<span className="text-[#5e5e61] dark:text-slate-300 min-w-0">{row.b}</span>
</p>
</div>
</div>
))}
</div>
</div>
)}

{/* Final Recommendation */}
<div className="rounded-[22px] bg-[#edf3e3] dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-5 sm:p-6 space-y-5">
<div className="space-y-2">
<h3 className="text-sm font-bold text-[#08482d] dark:text-emerald-300">
AIからの総評・アドバイス
</h3>
{result.summary && (
<p className="text-sm text-[#101410] dark:text-slate-200 leading-relaxed whitespace-pre-line">
{result.summary}
</p>
)}
{result.conditions && (
<div className="p-4 rounded-2xl bg-white dark:bg-slate-950 border border-[#d7e2c7] dark:border-slate-800">
<p className="text-sm leading-relaxed text-[#101410] dark:text-slate-100">
<span className="font-semibold text-[#08482d] dark:text-emerald-300 mr-2">
判断が逆転する条件:
</span>
{result.conditions}
</p>
</div>
)}
</div>

{result.decidingFactors.length > 0 && (
<div>
<h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-2">
判断の決め手
</h4>
<ul className="space-y-1.5">
{result.decidingFactors.map((item, i) => (
<li key={i} className="flex items-start gap-2 text-sm text-[#101410] dark:text-slate-200 leading-relaxed">
<span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-[#08482d]" />
<span className="min-w-0">{item}</span>
</li>
))}
</ul>
</div>
)}

{result.nextChecks.length > 0 && (
<div>
<h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-2">
次に確認すべきこと
</h4>
<ol className="space-y-2">
{result.nextChecks.map((check, i) => (
<li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed">
<span className="mt-0.5 shrink-0 w-5 h-5 rounded-full bg-[#08482d] text-[#f5f8ef] flex items-center justify-center text-[11px] font-bold">
{i + 1}
</span>
<span className="min-w-0 text-[#101410] dark:text-slate-200">
{check.what}
{check.where && (
<span className="block text-[#5e5e61] dark:text-slate-400 mt-0.5">
確認先：{check.where}
</span>
)}
</span>
</li>
))}
</ol>
</div>
)}

{result.pitfalls.length > 0 && (
<div>
<h4 className="text-xs font-bold text-[#9a631d] dark:text-amber-300 mb-2">
見落としがちな落とし穴
</h4>
<ul className="space-y-1.5">
{result.pitfalls.map((item, i) => (
<li key={i} className="flex items-start gap-2 text-sm text-[#101410] dark:text-slate-200 leading-relaxed">
<span className="mt-2 shrink-0 w-1.5 h-1.5 rounded-full bg-[#b87a2b]" />
<span className="min-w-0">{item}</span>
</li>
))}
</ul>
</div>
)}

{result.missingInfo.length > 0 && (
<div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-dashed border-[#b9d19b] dark:border-slate-700">
<h4 className="text-xs font-bold text-[#08482d] dark:text-emerald-300 mb-1.5">
この情報があると精度が上がります
</h4>
<ul className="space-y-1">
{result.missingInfo.map((item, i) => (
<li key={i} className="text-sm text-[#5e5e61] dark:text-slate-300 leading-relaxed">
・{item}
</li>
))}
</ul>
<p className="text-xs text-[#5e5e61] dark:text-slate-400 mt-2">
状況欄に追記して、もう一度分析してみてください。
</p>
</div>
)}

<p className="text-xs text-[#5e5e61] dark:text-slate-400 leading-relaxed">
金額・税率・期限などの制度情報は改正や自治体・年度により変わります。「要確認」と付いた項目や、契約・申請の前には、公式サイトや専門家（税理士・金融機関・窓口）で必ず確認してください。
</p>
</div>
</div>
)}
</div>
);
}
