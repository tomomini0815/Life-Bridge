import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HelpCircle, Mail, MessageCircle, FileQuestion, BookOpen, ExternalLink, Lightbulb, Bug, CheckCircle2, AlertCircle, Search, UserPlus, Calendar, ListChecks, FileText, Sparkles, Zap, TrendingUp, ArrowLeft } from 'lucide-react';
import { FeedbackCategory, SubcategoryOption } from '@/types/feedback';
import { feedbackService } from '@/services/FeedbackService';
import { useAuth } from '@/contexts/AuthContext';

interface HelpPageProps {
    isStandalone?: boolean;
}

interface FormData {
    category: FeedbackCategory | '';
    subcategory: string;
    subject: string;
    details: string;
    email: string;
}

export function HelpPage({ isStandalone = false }: HelpPageProps) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [formData, setFormData] = useState<FormData>({
        category: '',
        subcategory: '',
        subject: '',
        details: '',
        email: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
    const [searchQuery, setSearchQuery] = useState('');

    const categories = [
        { value: 'inquiry' as const, label: 'お問い合わせ', icon: Mail, description: '一般的な質問や相談' },
        { value: 'feature' as const, label: '機能改善の提案', icon: Lightbulb, description: '新機能や改善のアイデア' },
        { value: 'opinion' as const, label: 'ご意見・ご感想', icon: MessageCircle, description: 'アプリの使用感や感想' },
        { value: 'bug' as const, label: '不具合報告', icon: Bug, description: 'バグや動作不良の報告' }
    ];

    // Subcategories for each category
    const subcategories: Record<FeedbackCategory, SubcategoryOption[]> = {
        inquiry: [
            { value: 'account', label: 'アカウント・ログインについて' },
            { value: 'usage', label: '機能の使い方について' },
            { value: 'data', label: 'データ管理について' },
            { value: 'other', label: 'その他の質問' }
        ],
        feature: [
            { value: 'new_feature', label: '新機能の追加' },
            { value: 'improvement', label: '既存機能の改善' },
            { value: 'ui_ux', label: 'UI/UXの改善' },
            { value: 'performance', label: 'パフォーマンスの改善' }
        ],
        opinion: [
            { value: 'usability', label: '使いやすさについて' },
            { value: 'design', label: 'デザインについて' },
            { value: 'satisfaction', label: '全体的な満足度' },
            { value: 'other', label: 'その他のご意見' }
        ],
        bug: [
            { value: 'auth', label: 'ログイン・認証エラー' },
            { value: 'display', label: 'データの表示エラー' },
            { value: 'function', label: '機能が動作しない' },
            { value: 'performance', label: 'パフォーマンスの問題' },
            { value: 'other', label: 'その他の不具合' }
        ]
    };

    const faqs = [
        {
            category: '基本的な使い方',
            question: "初めて使います。まず何をすればいいですか？",
            answer: "まず、メニューから現在直面しているライフイベント（例：結婚、出産、転職など）を選択してください。すると、そのイベントに必要な手続きが実行する順番に並んで表示されます。各手続きをタップすると、必要書類、提出先、期限などの詳細情報が確認できます。"
        },
        {
            category: '基本的な使い方',
            question: "タスクの優先順位はどのように決まっていますか？",
            answer: "手続きは、あらかじめ用意された実行順（申請期限や、他の手続きの前提になるかどうかを踏まえた順番）で上から表示されます。AIがその場で順序を分析するわけではありません。特に期限が近いものや重要なものには「優先度高」と表示されます。また、星マークをタップすると「要対応」として自分で目印を付けられます。"
        },
        {
            category: '基本的な使い方',
            question: "複数のライフイベントを同時に管理できますか？",
            answer: "はい、可能です。ただし、手続きのチェックリストはイベントごとに表示され、複数のイベントが1つのリストに統合されることはありません。進捗はイベントごとに保存されるので、メニューから切り替えてそれぞれ進めてください。ホームの「ライフイベント別進捗」で全体の進み具合をまとめて確認できます。よく使うイベントは、イベント画面上部の「優先イベントに設定」で優先イベントにしておくと、要対応の手続きがホームに表示されます。"
        },
        {
            category: '基本的な使い方',
            question: "「目標の逆算プラン」とは何ですか？",
            answer: "結婚、出産、起業など、11種類のカテゴリから選んで目標日を入力すると、目標日から逆算して「いつまでに何をすべきか」を3つのフェーズで表示する機能です。各フェーズには、あらかじめ用意された具体的なタスクリストが含まれています。"
        },
        {
            category: 'アカウント・設定',
            question: "ダークモードに切り替えたい",
            answer: "メニューの「設定」を開き、「一般設定」タブの中にある「外観設定」の「ダークモード」をONにしてください。設定は自動で保存され、即座に反映されます。"
        },
        {
            category: 'アカウント・設定',
            question: "リマインダー通知の頻度を変更したい",
            answer: "メニューの「サブスク管理」（サブスク・リマインダー管理ページ）で設定します。まず「通知のセットアップ」で通知を許可し、「通知設定」で手続きの期限の何日前に通知するか（当日・1日前・3日前・7日前・14日前から複数選択）と通知時刻を選んでください。手続きの期限は、「手続きリマインダー」でイベントごとに出産日や引越し日などの基準日を入力すると自動で計算されます。サブスク（定期支払い）の通知は、各項目の登録・編集画面で当日・1日前・3日前・1週間前から個別に選べます。"
        },
        {
            category: 'アカウント・設定',
            question: "データは自動で保存されますか？",
            answer: "はい。ログイン中は、手続きの完了チェックや設定変更などが自動で保存されるため、手動保存の必要はありません。同じアカウントで別のデバイスからログインしても同じ状態で使えます（すでに開いている画面では、再読み込みすると最新の状態が反映されます）。"
        },
        {
            category: 'AI機能',
            question: "「AIで未来を描く」では何ができますか？",
            answer: "ホームの「人生のタイムライン」で、年齢・職業・現状・将来の夢を入力すると、「現状の延長線上の未来」と「理想の未来」の2つのシナリオをAIが生成してタイムラインに表示します。生成結果はあくまで将来を考えるための参考です。AI生成はログインしてご利用ください（デモモードでは使えません）。"
        },
        {
            category: 'AI機能',
            question: "AIコンシェルジュにはどんな質問ができますか？",
            answer: "ライフイベントに関するさまざまな質問が可能です。例：『出産育児一時金の申請に必要な書類は？』『健康保険の扶養追加はいつまでにすればいい？』『児童手当はいくらもらえる？』など。専門用語を使わず、普段の言葉で質問してください。AIコンシェルジュはログインしてご利用ください。"
        },
        {
            category: 'AI機能',
            question: "AIの回答はどこまで信頼できますか？",
            answer: "AIの回答には誤りが含まれる場合があります。制度は改正されるため、金額や期限など重要な内容は、厚生労働省・こども家庭庁・国税庁などの公式サイトや窓口で最新の情報をご確認ください。また、個別の状況（所得、家族構成など）により条件が異なる場合があります。"
        },
        {
            category: 'AI機能',
            question: "過去の質問履歴は保存されますか？",
            answer: "ログイン中は、AIコンシェルジュとの会話が自動で保存され、次にチャットを開いたときに続きが表示されるので、以前の回答を見返すことができます。会話を消して新しく始めたいときは、チャット画面上部の「新しい会話を始める」ボタン（回転矢印のアイコン）を押してください。デモモードでは会話は保存されません。"
        },
        {
            category: '給付金・補助金',
            question: "自分が受け取れる給付金の総額を知りたい",
            answer: "メニューの「給付金試算」を開いてください。年収、雇用形態、配偶者の年収、お子様の人数・年齢などを入力して「給付金を計算する」を押すと、対象となる可能性のある給付金が一覧表示され、合計金額も計算されます。例えば出産の場合、出産育児一時金（原則50万円）や児童手当などが表示されます。あくまで概算で、自治体の制度など表示されないものもあります。"
        },
        {
            category: '給付金・補助金',
            question: "給付金の申請期限を過ぎてしまった場合は？",
            answer: "給付金によって対応が異なります。出産育児一時金は2年の時効内であれば請求できる場合がありますが、児童手当は15日特例を過ぎると原則として遡って支給されません。まずは申請先の窓口や公式サイトで確認してください。AIコンシェルジュに『〇〇の期限を過ぎてしまった』と相談することもできます。"
        },
        {
            category: '給付金・補助金',
            question: "申請書類の書き方がわからない",
            answer: "各手続きをタップすると、必要書類や提出先に加えて、公式サイトへのリンクが表示されます。記入方法の詳細は公式サイトでご確認ください。AIコンシェルジュに『〇〇の申請書の書き方を教えて』と質問すると、記入のポイントや注意点の説明も受けられます。"
        },
        {
            category: 'その他',
            question: "家族でアカウントを共有できますか？",
            answer: "現在、家族間でタスクを共有する機能はなく、1つのアカウントは1人のユーザー専用です。配偶者の方も無料でアカウントを作成できますので、それぞれのアカウントでご利用ください。"
        },
        {
            category: 'その他',
            question: "オフラインでも使えますか？",
            answer: "ご利用にはインターネット接続が必要です。オフラインでは、画面の読み込みや手続きの完了チェックの保存、AIコンシェルジュの利用などはできません。接続が回復してから、改めて操作してください。"
        },
        {
            category: 'その他',
            question: "セキュリティは大丈夫ですか？",
            answer: "通信はSSL/TLSで暗号化され、データはSupabaseのクラウド環境に保存されます。個人情報の取り扱い（AIサービスへの送信を含む）は、プライバシーポリシーをご確認ください。"
        }
    ];

    const getSubcategories = (category: FeedbackCategory): SubcategoryOption[] => {
        return subcategories[category] || [];
    };

    const validateForm = (): boolean => {
        const newErrors: Partial<Record<keyof FormData, string>> = {};

        if (!formData.category) {
            newErrors.category = 'カテゴリーを選択してください';
        }
        if (formData.category && !formData.subcategory) {
            newErrors.subcategory = '詳細カテゴリーを選択してください';
        }
        if (!formData.subject.trim()) {
            newErrors.subject = '件名を入力してください';
        }
        if (!formData.details.trim()) {
            newErrors.details = '詳細内容を入力してください';
        }
        if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = '有効なメールアドレスを入力してください';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleCategoryChange = (value: string) => {
        setFormData({
            ...formData,
            category: value as FeedbackCategory,
            subcategory: '' // Reset subcategory when category changes
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        setIsSubmitting(true);
        setSubmitStatus('idle');

        try {
            const result = await feedbackService.submitFeedback({
                userId: user?.id || null,
                category: formData.category as FeedbackCategory,
                subcategory: formData.subcategory,
                subject: formData.subject,
                details: formData.details,
                email: formData.email || undefined
            });

            if (result) {
                console.log('Feedback submitted successfully:', result);
                setSubmitStatus('success');

                // Reset form
                setFormData({
                    category: '',
                    subcategory: '',
                    subject: '',
                    details: '',
                    email: ''
                });

                // Hide success message after 5 seconds
                setTimeout(() => setSubmitStatus('idle'), 5000);
            } else {
                setSubmitStatus('error');
            }
        } catch (error) {
            console.error('Submission error:', error);
            setSubmitStatus('error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const content = (
        <div className="w-full space-y-4 animate-fade-in pb-8">
            {/* Studio Header */}
            <div className="rounded-[18px] bg-white dark:bg-slate-900 border border-[#d7e2c7] dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#08482d] dark:text-emerald-300 mb-0.5">
                    Support &amp; FAQ
                </p>
                <h1 className="text-2xl sm:text-[28px] font-bold text-[#101410] dark:text-slate-100 tracking-[-0.025em]">
                    お問い合わせ＆サポート
                </h1>
                <p className="text-sm sm:text-[15px] text-[#5e5e61] dark:text-slate-400 mt-1">
                    困ったときの使い方ガイドと、よくある質問・お問い合わせ窓口
                </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
                {/* Left Column: Contact & Feedback Form */}
                <div className="space-y-6 flex flex-col">

                    {/* Inquiry & Feedback Form */}
                    <Card className="border-[#d7e2c7] dark:border-slate-800 bg-white dark:bg-slate-900 rounded-[22px] shadow-none flex-1 flex flex-col">
                        <CardHeader>
                            <CardTitle className="text-lg font-bold text-[#101410] dark:text-slate-100">
                                お問い合わせ・フィードバック
                            </CardTitle>
                            <CardDescription className="text-xs sm:text-sm text-[#5e5e61]">
                                機能の不具合やご要望、その他ご不明な点がございましたら、お気軽にお問い合わせください。
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1">
                            <form onSubmit={handleSubmit} className="space-y-6">
                                {/* Category Selection */}
                                <div className="space-y-3">
                                    <Label className="text-base font-semibold">
                                        カテゴリー <span className="text-red-500">*</span>
                                    </Label>
                                    <RadioGroup
                                        value={formData.category}
                                        onValueChange={handleCategoryChange}
                                        className="grid grid-cols-1 gap-3"
                                    >
                                        {categories.map((cat) => {
                                            const Icon = cat.icon;
                                            return (
                                                <label
                                                    key={cat.value}
                                                    className={`flex items-start gap-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${formData.category === cat.value
                                                        ? 'border-[#08482d] bg-[#edf3e3] dark:bg-emerald-950/40'
                                                        : 'border-[#d7e2c7] dark:border-slate-700 hover:border-[#08482d] hover:bg-[#f5f8ef] dark:hover:bg-emerald-950/20'
                                                        }`}
                                                >
                                                    <RadioGroupItem value={cat.value} id={cat.value} className="mt-1" />
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <Icon className="w-4 h-4" />
                                                            <span className="font-medium">{cat.label}</span>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">{cat.description}</p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </RadioGroup>
                                    {errors.category && (
                                        <p className="text-sm text-red-500 flex items-center gap-1">
                                            <AlertCircle className="w-4 h-4" />
                                            {errors.category}
                                        </p>
                                    )}
                                </div>

                                {/* Subcategory Selection - Only shown when category is selected */}
                                {formData.category && (
                                    <div className="space-y-2 animate-fade-in">
                                        <Label htmlFor="subcategory">
                                            詳細カテゴリー <span className="text-red-500">*</span>
                                        </Label>
                                        <Select
                                            value={formData.subcategory}
                                            onValueChange={(value) => setFormData({ ...formData, subcategory: value })}
                                        >
                                            <SelectTrigger id="subcategory" className={errors.subcategory ? 'border-red-500' : ''}>
                                                <SelectValue placeholder="選択してください" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {getSubcategories(formData.category).map((sub) => (
                                                    <SelectItem key={sub.value} value={sub.value}>
                                                        {sub.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {errors.subcategory && (
                                            <p className="text-sm text-red-500 flex items-center gap-1">
                                                <AlertCircle className="w-4 h-4" />
                                                {errors.subcategory}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <Separator />

                                {/* Subject */}
                                <div className="space-y-2">
                                    <Label htmlFor="subject">
                                        件名 <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        id="subject"
                                        placeholder="例：ログインができない、新機能の提案など"
                                        value={formData.subject}
                                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                        className={errors.subject ? 'border-red-500' : ''}
                                    />
                                    {errors.subject && (
                                        <p className="text-sm text-red-500 flex items-center gap-1">
                                            <AlertCircle className="w-4 h-4" />
                                            {errors.subject}
                                        </p>
                                    )}
                                </div>

                                {/* Details */}
                                <div className="space-y-2">
                                    <Label htmlFor="details">
                                        詳細内容 <span className="text-red-500">*</span>
                                    </Label>
                                    <Textarea
                                        id="details"
                                        placeholder={
                                            formData.category === 'bug'
                                                ? '発生した状況、再現手順、期待される動作などを詳しくお書きください'
                                                : formData.category === 'feature'
                                                    ? '提案の背景・理由、期待される効果などをお書きください'
                                                    : '詳しい内容をお書きください'
                                        }
                                        value={formData.details}
                                        onChange={(e) => setFormData({ ...formData, details: e.target.value })}
                                        rows={6}
                                        className={errors.details ? 'border-red-500' : ''}
                                    />
                                    {errors.details && (
                                        <p className="text-sm text-red-500 flex items-center gap-1">
                                            <AlertCircle className="w-4 h-4" />
                                            {errors.details}
                                        </p>
                                    )}
                                </div>

                                {/* Email */}
                                <div className="space-y-2">
                                    <Label htmlFor="email">
                                        メールアドレス <span className="text-muted-foreground text-xs">(任意)</span>
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder="返信を希望される場合はご入力ください"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className={errors.email ? 'border-red-500' : ''}
                                    />
                                    {errors.email && (
                                        <p className="text-sm text-red-500 flex items-center gap-1">
                                            <AlertCircle className="w-4 h-4" />
                                            {errors.email}
                                        </p>
                                    )}
                                </div>

                                {/* Submit Status Messages */}
                                {submitStatus === 'success' && (
                                    <Alert className="bg-green-50 dark:bg-green-950/30 border-green-500">
                                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                                        <AlertDescription className="text-green-800 dark:text-green-200">
                                            送信が完了しました。ご連絡ありがとうございます！
                                        </AlertDescription>
                                    </Alert>
                                )}

                                {submitStatus === 'error' && (
                                    <Alert className="bg-red-50 dark:bg-red-950/30 border-red-500">
                                        <AlertCircle className="h-4 w-4 text-red-600" />
                                        <AlertDescription className="text-red-800 dark:text-red-200">
                                            送信に失敗しました。時間をおいて再度お試しください。
                                        </AlertDescription>
                                    </Alert>
                                )}

                                {/* Submit Button */}
                                <Button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="w-full h-11 rounded-full gap-2 bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] font-semibold shadow-none"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            送信中...
                                        </>
                                    ) : (
                                        <>
                                            <Mail className="w-4 h-4" />
                                            送信する
                                        </>
                                    )}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                {/* Right Column: Guide & FAQ */}
                <div className="space-y-6 flex flex-col">
                    {/* Quick Guide Card */}
                    <Card className="border-border/50 shadow-sm hover:shadow-md transition-all glass-medium flex-1 flex flex-col">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <BookOpen className="w-5 h-5 text-primary" />
                                使い方ガイド
                            </CardTitle>
                            <CardDescription>LifeBridgeの基本的な使い方</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3.5 flex-1">
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 p-2 rounded-xl bg-[#edf3e3] dark:bg-slate-800 flex-shrink-0">
                                    <UserPlus className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                </div>
                                <div className="space-y-1 flex-1 min-w-0">
                                    <h3 className="font-semibold text-foreground">1. アカウント作成・ログイン</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">「ログイン」から、Googleアカウントまたはメールアドレスでログイン・新規登録できます。AI機能や通知など一部の機能は、ログインしないと使えません。</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 p-2 rounded-xl bg-[#edf3e3] dark:bg-slate-800 flex-shrink-0">
                                    <Calendar className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                </div>
                                <div className="space-y-1 flex-1 min-w-0">
                                    <h3 className="font-semibold text-foreground">2. ライフイベント・目標の設定</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">メニューからイベントを選択します。ホームの「人生のタイムライン」では「AIで未来を描く」から将来のシナリオを生成でき、「目標の逆算プラン」では目標日から逆算したフェーズ別の計画を確認できます。</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 p-2 rounded-xl bg-[#edf3e3] dark:bg-slate-800 flex-shrink-0">
                                    <ListChecks className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                </div>
                                <div className="space-y-1 flex-1 min-w-0">
                                    <h3 className="font-semibold text-foreground">3. タスクリストを確認</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">手続きは実行する順番に上から並んでいます。各手続きには期限や「優先度高」の表示があり、何から始めるべきか一目で分かります。</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 p-2 rounded-xl bg-[#edf3e3] dark:bg-slate-800 flex-shrink-0">
                                    <FileText className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                </div>
                                <div className="space-y-1 flex-1 min-w-0">
                                    <h3 className="font-semibold text-foreground">4. 手続きを実行</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">各手続きをタップすると、必要書類や提出先、公式サイトへのリンクが表示されます。オンライン申請が可能なものは、申請サイトへ直接移動できます。</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 p-2 rounded-xl bg-[#edf3e3] dark:bg-slate-800 flex-shrink-0">
                                    <CheckCircle2 className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                </div>
                                <div className="space-y-1 flex-1 min-w-0">
                                    <h3 className="font-semibold text-foreground">5. 完了チェック</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">手続きが完了したら、チェックボックスをタップしてください。進捗が自動で更新され、完了済みの手続きはそのまま残ります。</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 p-2 rounded-xl bg-[#edf3e3] dark:bg-slate-800 flex-shrink-0">
                                    <MessageCircle className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                </div>
                                <div className="space-y-1 flex-1 min-w-0">
                                    <h3 className="font-semibold text-foreground">6. AIコンシェルジュに相談</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">ログイン後、画面右下のチャットアイコンをタップすると、AIコンシェルジュが起動します。「出産育児一時金の申請方法は？」など、自然な言葉で質問してください。</p>
                                </div>
                            </div>

                            <Separator className="my-4" />

                            {/* Latest Updates Section */}
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                                    <h3 className="font-semibold text-foreground">最新アップデート</h3>
                                </div>
                                <div className="space-y-2.5">
                                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fafcf7] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
                                        <Zap className="w-4 h-4 text-[#08482d] dark:text-emerald-300 mt-0.5 flex-shrink-0" />
                                        <div className="space-y-0.5 flex-1 min-w-0">
                                            <p className="text-sm font-medium text-foreground">AIライフプランニング（タイムライン）進化</p>
                                            <p className="text-xs text-muted-foreground">年齢や現状、将来の夢をもとに、「現状の延長線上の未来」と「理想の未来」の2つのシナリオをAIが提案します。</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fafcf7] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
                                        <TrendingUp className="w-4 h-4 text-[#08482d] dark:text-emerald-300 mt-0.5 flex-shrink-0" />
                                        <div className="space-y-0.5 flex-1 min-w-0">
                                            <p className="text-sm font-medium text-foreground">目標逆算プランを11カテゴリに拡充</p>
                                            <p className="text-xs text-muted-foreground">結婚から相続まで、主要なライフイベント全ての詳細な逆算プランが利用可能になりました。</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#fafcf7] dark:bg-slate-800/60 border border-[#d7e2c7] dark:border-slate-700">
                                        <MessageCircle className="w-4 h-4 text-violet-600 mt-0.5 flex-shrink-0" />
                                        <div className="space-y-0.5 flex-1 min-w-0">
                                            <p className="text-sm font-medium text-foreground">AIコンシェルジュに相談</p>
                                            <p className="text-xs text-muted-foreground">手続きや給付金について、自然な言葉で質問できます。金額や期限は公式サイトでもご確認ください。</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* FAQs - Full Width Section Below */}
            <Card className="border-border/50 shadow-sm glass-medium mt-6">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <FileQuestion className="w-5 h-5 text-[#08482d] dark:text-emerald-300" />
                        <CardTitle className="text-2xl">よくある質問</CardTitle>
                    </div>
                    <CardDescription>カテゴリー別に整理されたFAQ</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Search Bar */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                            type="text"
                            placeholder="FAQを検索..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10"
                        />
                    </div>

                    {/* FAQ Tabs */}
                    <Tabs defaultValue="基本的な使い方" className="w-full">
                        <TabsList className="flex w-full h-auto gap-0 p-0 rounded-none bg-transparent border-0 border-b border-[#d7e2c7] dark:border-slate-800">
                            {[
                                { v: '基本的な使い方', l: '基本' },
                                { v: 'アカウント・設定', l: '設定' },
                                { v: 'AI機能', l: 'AI' },
                                { v: '給付金・補助金', l: '給付金' },
                                { v: 'その他', l: 'その他' },
                            ].map((t) => (
                                <TabsTrigger
                                    key={t.v}
                                    value={t.v}
                                    className="relative flex-1 sm:px-4 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px border-transparent bg-transparent text-sm sm:text-[15px] font-bold tracking-[-0.01em] text-[#8a9186] hover:bg-transparent hover:text-[#101410] dark:hover:text-slate-100 data-[state=active]:bg-transparent data-[state=active]:border-[#08482d] dark:data-[state=active]:border-emerald-400 data-[state=active]:text-[#08482d] dark:data-[state=active]:text-emerald-300 min-w-0 truncate"
                                >
                                    {t.l}
                                </TabsTrigger>
                            ))}
                        </TabsList>

                        {['基本的な使い方', 'アカウント・設定', 'AI機能', '給付金・補助金', 'その他'].map((category) => {
                            const categoryFaqs = faqs.filter(faq => {
                                const matchesCategory = faq.category === category;
                                const matchesSearch = searchQuery === '' ||
                                    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                    faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
                                return matchesCategory && matchesSearch;
                            });

                            return (
                                <TabsContent key={category} value={category} className="space-y-3 mt-4">
                                    {categoryFaqs.length === 0 ? (
                                        <Card className="border-border/50">
                                            <CardContent className="py-8 text-center text-muted-foreground">
                                                <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                                <p>該当する質問が見つかりませんでした</p>
                                            </CardContent>
                                        </Card>
                                    ) : (
                                        categoryFaqs.map((faq, index) => (
                                            <Card key={index} className="border-border/50 shadow-sm hover:shadow-md transition-all glass-medium">
                                                <CardHeader className="pb-3">
                                                    <CardTitle className="text-base font-semibold text-foreground flex items-start gap-2">
                                                        <HelpCircle className="w-4 h-4 mt-0.5 text-[#08482d] dark:text-emerald-300 flex-shrink-0" />
                                                        <span>{faq.question}</span>
                                                    </CardTitle>
                                                </CardHeader>
                                                <CardContent className="pt-0">
                                                    <p className="text-sm text-muted-foreground leading-relaxed">
                                                        {faq.answer}
                                                    </p>
                                                </CardContent>
                                            </Card>
                                        ))
                                    )}
                                </TabsContent>
                            );
                        })}
                    </Tabs>
                </CardContent>
            </Card>
        </div>
    );

    if (isStandalone) {
        return (
            <div className="min-h-screen bg-background">
                <div className="container mx-auto px-4 py-16 max-w-4xl">
                    <Button
                        variant="ghost"
                        onClick={() => navigate('/')}
                        className="mb-8"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        ホームに戻る
                    </Button>
                    {content}
                </div>
            </div>
        );
    }

    return content;
}
