import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bot,
  CalendarClock,
  Check,
  Coins,
  Plus,
  Scale,
  StickyNote,
  X,
} from 'lucide-react';
import { MintHero } from '@/components/landing/MintHero';
import { CAROUSEL_ITEMS } from '@/components/landing/CurvedCarousel';
import { InteractiveDashboardPreview } from '@/components/landing/InteractiveDashboardPreview';
import { BrandLogoImg } from '@/components/ui/LifeBridgeLogo';
import '@/components/landing/landing.css';

interface LandingPageProps {
  events: any[];
  onSelectEvent: (event: any) => void;
  onOpenChat?: () => void;
}

const CLOUD_A =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261021_093216_44218665-b15e-4566-a2d4-2676ab03609d.png';
const DAYLIGHT_VALLEY =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261021_093215_b7826239-e451-4e15-b42b-d6bcf9497a32.png';

const GRID_SQUARES = [
  { col: 1, row: 0, delay: 0.2 },
  { col: 4, row: 1, delay: 1.4 },
  { col: 7, row: 0, delay: 2.3 },
  { col: 10, row: 2, delay: 0.7 },
  { col: 13, row: 1, delay: 3.1 },
  { col: 16, row: 0, delay: 1.8 },
  { col: 19, row: 2, delay: 0.4 },
  { col: 22, row: 1, delay: 2.6 },
  { col: 25, row: 0, delay: 1.1 },
  { col: 27, row: 2, delay: 3.4 },
  { col: 2, row: 3, delay: 2.0 },
  { col: 9, row: 4, delay: 0.9 },
  { col: 15, row: 3, delay: 2.8 },
  { col: 21, row: 4, delay: 1.5 },
  { col: 26, row: 3, delay: 0.5 },
];

const PETALS = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 5.7 + 3) % 98}%`,
  dx: `${((i % 2 === 0 ? 1 : -1) * (25 + (i * 17) % 55))}px`,
  duration: `${9 + (i * 2.3) % 9}s`,
  delay: `-${(i * 1.9) % 14}s`,
  scale: 0.65 + ((i * 0.13) % 0.75),
}));

const STEPS = [
  {
    num: '01',
    en: 'Choose',
    title: 'ライフイベントを選ぶ',
    description:
      '結婚・出産・引越し・転職・起業など、これから迎える節目をワンタップで選択するだけ。',
  },
  {
    num: '02',
    en: 'Generate',
    title: '専用ロードマップを自動生成',
    description:
      '提出先・必要書類・優先順位・申請期限まで整理された、あなただけの手続き一覧が完成します。',
  },
  {
    num: '03',
    en: 'Complete',
    title: '給付金と期限をAIが伴走管理',
    description:
      'もらえる給付金の試算からリマインダー通知、その場での相談まで、完了まで迷わず進められます。',
  },
];

const FAQS = [
  {
    q: '本当に無料で使えますか？',
    qChunks: ['本当に無料で', '使えますか？'],
    a: 'はい、アカウント登録からライフイベントのロードマップ作成、給付金シミュレーション、AIコンシェルジュの基本機能まで無料でご利用いただけます。',
  },
  {
    q: '複数のライフイベントを同時に管理できますか？',
    qChunks: ['複数のライフイベントを', '同時に管理できますか？'],
    a: 'はい。「結婚＋引越し」「退職＋起業」など、同時期に重なる手続きもひとつのダッシュボードでまとめて期限管理できます。',
  },
  {
    q: '登録しなくても試すことはできますか？',
    qChunks: ['登録しなくても', '試すことはできますか？'],
    a: 'ログイン画面にある「動作確認用デモログイン」から、アカウント登録なしでダッシュボードの操作感をお試しいただけます。また、このページのイベントカードをクリックするとAI相談も体験できます。',
  },
  {
    q: '入力した個人情報は安全に管理されますか？',
    qChunks: ['入力した個人情報は', '安全に管理されますか？'],
    a: '通信は暗号化（TLS）され、プライバシーポリシーに基づいて管理しています。入力情報の取り扱いは、プライバシーポリシーをご確認ください。',
  },
];

export function LandingPageTest({ events, onSelectEvent, onOpenChat }: LandingPageProps) {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showStickyNav, setShowStickyNav] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyNav(window.scrollY > 560);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectById = (id: string, title: string) => {
    const matched = events?.find((e) => e.id === id);
    onSelectEvent?.(matched || { id, title });
  };

  return (
    <div className="lb-lp-root">
      {/* Scroll-Triggered Sticky Mini Header (UI/UX Pro Max Conversion Pattern) */}
      <div
        className={`fixed top-3 inset-x-0 z-40 px-4 flex justify-center transition-all duration-300 pointer-events-none ${
          showStickyNav ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
        aria-hidden={!showStickyNav}
      >
        <div className="pointer-events-auto h-12 pl-3 pr-2 rounded-full bg-[#f5f8ef]/92 backdrop-blur-md border border-[#d7e2c7] shadow-[0_10px_30px_-14px_rgba(8,72,45,0.18)] flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            <BrandLogoImg className="w-7 h-7 rounded-full object-cover" />
            <span className="font-bold text-sm text-[#08482d] tracking-[-0.02em]">LifeBridge</span>
          </button>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#5e5e61]">
            <button type="button" onClick={() => scrollTo('features')} className="hover:text-[#08482d] transition-colors cursor-pointer">
              デモ体験
            </button>
            <button type="button" onClick={() => scrollTo('before-after')} className="hover:text-[#08482d] transition-colors cursor-pointer">
              導入効果
            </button>
            <button type="button" onClick={() => scrollTo('life-events')} className="hover:text-[#08482d] transition-colors cursor-pointer">
              対応イベント
            </button>
            <button type="button" onClick={() => scrollTo('faq')} className="hover:text-[#08482d] transition-colors cursor-pointer">
              FAQ
            </button>
          </nav>

            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="h-8 px-4 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold transition-colors cursor-pointer"
            >
              ログイン/新規登録
            </button>
        </div>
      </div>
      {/* 1. Soft Mint Studio Hero */}
      <MintHero events={events} onSelectEvent={onSelectEvent} />

      <main>
        {/* 2. Interactive Live Workspace Showcase (with faint watercolor grid backdrop) */}
        <section
          id="features"
          className="relative overflow-hidden border-t border-[#d7e2c7]"
        >
          <div className="lb-sq-field" aria-hidden="true">
            {GRID_SQUARES.map((sq, idx) => (
              <div
                key={idx}
                className="lb-grid-sq"
                style={{
                  left: `${sq.col * 48 - 10}px`,
                  top: `${sq.row * 48 + 6}px`,
                  animationDelay: `${sq.delay}s`,
                }}
              />
            ))}
          </div>
          <div className="relative z-10 mx-auto max-w-[1220px] px-5 sm:px-8 pt-16 pb-20 md:pt-24 md:pb-28">
          <div className="text-center max-w-4xl mx-auto mb-10 md:mb-12">
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#dae7c7] text-[#08482d] text-xs sm:text-sm font-medium mb-5 whitespace-nowrap">
              手続きと給付金を、ひとつの画面で
            </span>
            <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[46px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.45] sm:leading-[1.45] md:leading-[1.45] mb-5">
              <span className="inline-block">あなた専用の</span>
              <span className="inline-block">ワークスペースを、</span>
              <br className="hidden sm:inline" />
              <span className="inline-block">今ここで体験。</span>
            </h2>
            <p className="text-[#5e5e61] text-sm sm:text-[17px] leading-[1.75] max-w-xl mx-auto">
              ライフイベントを切り替えると、必要な手続き・申請期限・もらえる給付金と
              AIコンシェルジュの回答がすぐに表示されます。
            </p>
          </div>

          <InteractiveDashboardPreview events={events} onSelectEvent={onSelectEvent} />
          </div>
        </section>

        {/* 3. Asymmetric Editorial Bento Grid */}
        <section className="mx-auto max-w-[1220px] px-5 sm:px-8 py-20 md:py-28 border-t border-[#d7e2c7]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 md:mb-14">
            <div>
              <span className="lb-font-hand block text-[#08482d] text-2xl sm:text-[28px] font-semibold -rotate-2 mb-1">
                Why LifeBridge?
              </span>
              <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[44px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.36] sm:leading-[1.36] md:leading-[1.36]">
                <span className="block">複雑さを削ぎ落とし、</span>
                <span className="block">次にやる1歩だけを残す。</span>
              </h2>
            </div>
            <p className="text-[#5e5e61] text-sm sm:text-base max-w-md leading-relaxed">
              調べる・計算する・期限を守る・比較する。人生の転機に必要な機能を、
              迷わず使えるひとつのスタジオに統合しました。
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Bento 1 (7 col): Deep Forest Green - Benefit Simulation */}
            <div className="lg:col-span-7 rounded-[28px] bg-[#08482d] text-[#f5f8ef] p-7 sm:p-10 flex flex-col justify-between gap-8 overflow-hidden relative">
              <div className="max-w-lg">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 text-[#dae7c7] text-xs font-medium mb-5">
                  <Coins className="w-3.5 h-3.5" />
                  給付金シミュレーション
                </span>
                <h3 className="lb-font-headline text-2xl sm:text-[30px] font-bold tracking-[-0.02em] leading-[1.35] mb-3">
                  <span className="inline-block">もらえるお金を、</span>
                  <br />
                  <span className="inline-block">見逃しにくく。</span>
                </h3>
                <p className="text-[#dae7c7]/85 text-sm sm:text-[15px] leading-relaxed">
                  国の制度を中心に、自治体の補助金も含めて状況に合う給付金を試算。
                  申請し忘れを防ぐ手助けをします。
                </p>
              </div>

              {/* Embedded Micro UI: Benefit Bars */}
              <div className="rounded-2xl bg-[#f5f8ef]/10 border border-white/10 p-5 space-y-3.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#dae7c7]">出産・育児モデルの試算例</span>
                  <span className="lb-font-headline text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    ¥1,760,000<span className="text-sm font-normal text-[#dae7c7] ml-1">相当</span>
                  </span>
                </div>
                <div className="space-y-2.5 pt-1">
                  {[
                    { label: '育児休業給付金', value: '¥1,080,000', pct: '86%' },
                    { label: '出産育児一時金', value: '¥500,000', pct: '54%' },
                    { label: '児童手当（12か月分）', value: '¥180,000', pct: '30%' },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs text-[#f5f8ef]/90">
                        <span>{row.label}</span>
                        <span className="font-semibold">{row.value}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#e5c27b]"
                          style={{ width: row.pct }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-[#dae7c7]/80 leading-snug">
                  ※月給約27万円で育休6か月、児童手当は月1.5万円×12か月などの目安です。実際の金額は給与・休業期間・出生月などで変わります。
                </p>
              </div>
            </div>

            {/* Bento 2 (5 col): Soft Mint - Reverse Schedule */}
            <div className="lg:col-span-5 rounded-[28px] bg-[#dae7c7] text-[#101410] p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#08482d]/10 text-[#08482d] text-xs font-semibold mb-5">
                  <CalendarClock className="w-3.5 h-3.5" />
                  逆算スケジュール
                </span>
                <h3 className="lb-font-headline text-2xl sm:text-[28px] font-bold tracking-[-0.02em] leading-[1.35] mb-3">
                  <span className="inline-block">期限から逆算し、</span>
                  <br />
                  <span className="inline-block">最短ルートを提示。</span>
                </h3>
                <p className="text-[#101410]/75 text-sm sm:text-[15px] leading-relaxed">
                  役所・勤務先・金融機関の依存関係を考慮し、無駄な往復や手戻りを減らします。
                </p>
              </div>

              {/* Embedded Micro UI: Vertical Timeline */}
              <div className="rounded-2xl bg-[#f5f8ef] border border-[#08482d]/12 p-5 space-y-3.5">
                {[
                  { badge: '14日前', chunks: ['オンライン転出届・', 'ライフライン手配'], done: true },
                  { badge: '14日以内', chunks: ['婚姻届 / ', '出生届の提出'], done: true },
                  { badge: '+15日以内', chunks: ['児童手当は15日特例・', '健保加入は勤務先へ'], done: false },
                ].map((node, i) => (
                  <div key={node.badge} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                          node.done
                            ? 'bg-[#08482d] text-white'
                            : 'border-2 border-[#08482d] bg-white'
                        }`}
                      >
                        {node.done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      {i < 2 && <span className="w-px h-5 bg-[#08482d]/25 mt-1" />}
                    </div>
                    <div className="min-w-0 flex-1 -mt-0.5">
                      <span className="inline-block text-[11px] font-bold text-[#08482d] mr-2">
                        {node.badge}
                      </span>
                      <span className="text-xs sm:text-[13px] font-medium text-[#101410]">
                        {node.chunks.map((chunk) => (
                          <span key={chunk} className="inline-block">
                            {chunk}
                          </span>
                        ))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bento 3 (5 col): Crisp White - A/B Decision Board */}
            <div className="lg:col-span-5 rounded-[28px] bg-white border border-[#d7e2c7] p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#edf3e3] text-[#08482d] text-xs font-semibold mb-5">
                  <Scale className="w-3.5 h-3.5" />
                  A/B 意思決定ボード
                </span>
                <h3 className="lb-font-headline text-2xl sm:text-[28px] font-bold tracking-[-0.02em] leading-[1.35] text-[#101410] mb-3">
                  <span className="inline-block">迷う選択肢を、</span>
                  <br />
                  <span className="inline-block">並べて納得する。</span>
                </h3>
                <p className="text-[#5e5e61] text-sm sm:text-[15px] leading-relaxed">
                  「転職か独立か」「賃貸か購入か」など、感覚で悩みやすい分岐をスコアと収支で可視化。
                </p>
              </div>

              {/* Embedded Micro UI: A vs B */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#f6ecd8]/65 border border-[#e7d5b0] p-4">
                  <div className="text-[11px] font-semibold text-[#9a631d] mb-1">PLAN A</div>
                  <div className="text-sm font-bold text-[#101410] mb-3">会社員＋副業</div>
                  <div className="space-y-1.5 text-[11px] text-[#5e5e61]">
                    <div className="flex justify-between">
                      <span>安定性</span>
                      <span className="font-bold text-[#9a631d]">92</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#e7d5b0] overflow-hidden">
                      <div className="h-full w-[92%] bg-[#b87a2b] rounded-full" />
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#08482d] text-[#f5f8ef] p-4">
                  <div className="text-[11px] font-semibold text-[#dae7c7] mb-1">PLAN B</div>
                  <div className="text-sm font-bold mb-3">独立・開業</div>
                  <div className="space-y-1.5 text-[11px] text-[#dae7c7]">
                    <div className="flex justify-between">
                      <span>成長余地</span>
                      <span className="font-bold text-white">96</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div className="h-full w-[96%] bg-[#dae7c7] rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bento 4 (7 col): Soft Sage - AI Concierge + Smart Memo + Reminder */}
            <div className="lg:col-span-7 rounded-[28px] bg-[#edf3e3] border border-[#d7e2c7] p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#08482d] text-xs font-semibold mb-5">
                  <Bot className="w-3.5 h-3.5" />
                  AIコンシェルジュ × スマートメモ × リマインダー
                </span>
                <h3 className="lb-font-headline text-2xl sm:text-[30px] font-bold tracking-[-0.02em] leading-[1.35] text-[#101410] mb-3">
                  <span className="inline-block">疑問も、控えメモも、</span>
                  <br />
                  <span className="inline-block">申請期限もまとめてお任せ。</span>
                </h3>
                <p className="text-[#5e5e61] text-sm sm:text-[15px] leading-relaxed">
                  窓口でもらった受付番号や必要書類メモはAIが自動タグ付け。
                  期限が近づく手続きはリマインダーでお知らせします。
                </p>
              </div>

              {/* Embedded Micro UI: Notification + Memo Pills */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-white border border-[#e7d5b0] p-4 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#f6ecd8] text-[#9a631d] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#101410]">
                      児童手当の申請期限まであと3日
                    </div>
                    <p className="text-[11px] text-[#5e5e61] mt-1 leading-snug">
                      振込口座情報を用意し、申請方法はお住まいの自治体で確認しましょう。
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#d7e2c7] p-4 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#08482d] text-[#f5f8ef] flex items-center justify-center shrink-0">
                    <StickyNote className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#101410]">
                      スマートメモを自動分類しました
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#edf3e3] text-[#08482d] text-[10px] font-semibold">
                        #市役所窓口
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#edf3e3] text-[#08482d] text-[10px] font-semibold">
                        #必要書類
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#dae7c7] text-[#08482d] text-[10px] font-semibold">
                        #給付金
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3.5 Before / After Transformation (UI/UX Pro Max High-Conversion Pattern) */}
        <section
          id="before-after"
          className="mx-auto max-w-[1220px] px-5 sm:px-8 py-20 md:py-24 border-t border-[#d7e2c7]"
        >
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="lb-font-hand block text-[#9a631d] text-2xl sm:text-[28px] font-semibold -rotate-1 mb-1">
              Before &amp; After
            </span>
            <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[44px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.45] sm:leading-[1.45] md:leading-[1.45]">
              <span className="inline-block">手続きのストレスが、</span>
              <span className="inline-block">こう変わります</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Before */}
            <div className="rounded-[26px] bg-[#edf3e3]/60 border border-[#d7e2c7] p-7 sm:p-9">
              <span className="inline-flex px-3 py-1 rounded-full bg-white text-[#5e5e61] text-xs font-semibold mb-5">
                これまでの手続き
              </span>
              <h3 className="lb-font-headline text-xl sm:text-2xl font-bold text-[#5e5e61] mb-6">
                <span className="inline-block">情報収集だけで疲れ果て、</span>
                <span className="inline-block">申請漏れが起きる</span>
              </h3>
              <ul className="space-y-4">
                {[
                  '自治体・勤務先・金融機関のサイトを何十ページも検索',
                  '必要書類が足りず、平日に何度も役所へ足を運ぶ',
                  '申請期限を過ぎて、給付金を受け取り損ねる',
                  '複数の転機が重なると、何から手を付けるべきか分からない',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3 text-sm text-[#5e5e61] leading-relaxed">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-white border border-[#d7e2c7] text-[#5e5e61] flex items-center justify-center shrink-0">
                      <X className="w-3 h-3" />
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* After */}
            <div className="rounded-[26px] bg-white border border-[#08482d]/30 p-7 sm:p-9 shadow-[0_14px_34px_-18px_rgba(8,72,45,0.16)]">
              <span className="inline-flex px-3 py-1 rounded-full bg-[#08482d] text-[#f5f8ef] text-xs font-semibold mb-5">
                LifeBridge 導入後
              </span>
              <h3 className="lb-font-headline text-xl sm:text-2xl font-bold text-[#101410] mb-6">
                <span className="inline-block">短時間で全体像が整い、</span>
                <span className="inline-block">迷わず最短で完了</span>
              </h3>
              <ul className="space-y-4">
                {[
                  'イベントを選ぶだけで、あなた専用のロードマップを自動生成',
                  'オンライン申請できる手続きと必要書類を事前に一括確認',
                  'もらえる給付金を試算し、期限前にリマインド通知',
                  '疑問はその場でAIコンシェルジュに相談できる',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3 text-sm text-[#101410] font-medium leading-relaxed">
                    <span className="mt-0.5 w-5 h-5 rounded-full bg-[#08482d] text-[#f5f8ef] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 4. Editorial Journey Rail (with drifting watercolor cloud backdrop) */}
        <section
          id="how-it-works"
          className="relative overflow-hidden border-t border-[#d7e2c7]"
        >
          <div
            className="pointer-events-none select-none absolute top-4 -left-12 w-[min(36vw,480px)] opacity-55 z-0"
            aria-hidden="true"
          >
            <img src={CLOUD_A} alt="" className="lb-drift-a w-full h-auto" />
          </div>
          <div className="relative z-10 mx-auto max-w-[1220px] px-5 sm:px-8 py-20 md:py-28">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="lb-font-hand block text-[#08482d] text-2xl sm:text-[28px] font-semibold -rotate-1 mb-1">
              Simple 3 steps
            </span>
            <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[44px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.45] sm:leading-[1.45] md:leading-[1.45]">
              <span className="inline-block">短時間で、</span>
              <span className="inline-block">手続きの全体像が見える</span>
            </h2>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
            {/* Hand-drawn dashed connector arrows positioned cleanly between step headers */}
            <svg
              className="hidden md:block absolute top-3 left-[17%] w-[14%] h-10 pointer-events-none"
              viewBox="0 0 160 44"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 26C48 8 106 8 148 22"
                stroke="#08482D"
                strokeWidth="2"
                strokeDasharray="5 5"
                strokeLinecap="round"
              />
              <path
                d="M138 15L150 23L137 29"
                stroke="#08482D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <svg
              className="hidden md:block absolute top-3 left-[52%] w-[13%] h-10 pointer-events-none"
              viewBox="0 0 160 44"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 20C50 36 106 36 148 18"
                stroke="#08482D"
                strokeWidth="2"
                strokeDasharray="5 5"
                strokeLinecap="round"
              />
              <path
                d="M137 14L150 17L141 28"
                stroke="#08482D"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            {STEPS.map((step) => (
              <div key={step.num} className="flex flex-col items-start">
                <div className="flex items-baseline gap-3 mb-5">
                  <span className="lb-font-headline text-5xl sm:text-6xl font-bold tracking-[-0.04em] text-[#08482d] leading-none">
                    {step.num}
                  </span>
                  <span className="lb-font-hand text-2xl font-semibold text-[#9a631d] -rotate-3">
                    {step.en}
                  </span>
                </div>
                <div className="w-full h-px bg-[#d7e2c7] mb-5" />
                <h3 className="lb-font-headline text-xl sm:text-2xl font-bold text-[#101410] tracking-[-0.02em] mb-3">
                  {step.title}
                </h3>
                <p className="text-[#5e5e61] text-sm sm:text-[15px] leading-[1.75]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
          </div>
        </section>

        {/* 5. Life Events Editorial Index */}
        <section
          id="life-events"
          className="mx-auto max-w-[1220px] px-5 sm:px-8 py-20 md:py-28 border-t border-[#d7e2c7]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#dae7c7] text-[#08482d] text-xs font-semibold tracking-wide mb-4">
                10 LIFE EVENTS
              </span>
              <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[44px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.45] sm:leading-[1.45] md:leading-[1.45]">
                <span className="inline-block">どの転機から、</span>
                <span className="inline-block">始めますか？</span>
              </h2>
            </div>
            <div className="flex flex-col items-start md:items-end gap-1">
              <span className="lb-font-hand text-2xl font-semibold text-[#08482d] rotate-2">
                Pick one &amp; ask AI!
              </span>
              <p className="text-[#5e5e61] text-sm max-w-sm md:text-right leading-relaxed">
                気になるカードを押すと、その転機の手続きと給付金をAIコンシェルジュがすぐにご案内します。
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {CAROUSEL_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectById(item.id, item.title)}
                className="group relative aspect-[3/4] rounded-[22px] overflow-hidden bg-[#dae7c7] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08482d]"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#062417]/82 via-[#062417]/15 to-transparent" />
                <div className="absolute top-3 left-3">
                  <span className="inline-flex px-2.5 py-1 rounded-full bg-[#f5f8ef]/90 text-[#08482d] text-[10px] font-semibold opacity-0 -translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
                    AIに相談する
                  </span>
                </div>
                <div className="absolute inset-x-3.5 bottom-3.5 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-bold leading-snug truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-white/90 truncate">{item.tag}</div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-white/25 backdrop-blur-md border border-white/35 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 6. Split Editorial FAQ */}
        <section
          id="faq"
          className="mx-auto max-w-[1220px] px-5 sm:px-8 py-20 md:py-28 border-t border-[#d7e2c7]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-10">
              <span className="lb-font-hand block text-[#08482d] text-2xl sm:text-[28px] font-semibold -rotate-2 mb-1">
                Got questions?
              </span>
              <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[44px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.45] sm:leading-[1.45] md:leading-[1.45] mb-4">
                よくある質問
              </h2>
              <p className="text-[#5e5e61] text-sm sm:text-[15px] leading-relaxed mb-7 max-w-sm">
                料金や対応イベント、セキュリティについてよくいただくご質問をまとめました。
                個別の手続きについてはAIコンシェルジュへ直接お尋ねいただけます。
              </p>
              {onOpenChat && (
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#dae7c7] hover:bg-[#cde0b4] text-[#08482d] text-sm font-semibold transition-colors"
                >
                  <Bot className="w-4 h-4" />
                  AIコンシェルジュに聞く
                </button>
              )}
            </div>

            <div className="lg:col-span-7 divide-y divide-[#d7e2c7] border-y border-[#d7e2c7]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-5 sm:py-6">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left"
                    >
                      <span className="lb-font-headline text-base sm:text-lg font-bold text-[#101410] tracking-[-0.015em]">
                        {item.qChunks.map((chunk) => (
                          <span key={chunk} className="inline-block">
                            {chunk}
                          </span>
                        ))}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-full border border-[#d7e2c7] bg-white text-[#08482d] flex items-center justify-center shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-45 bg-[#08482d] text-white border-[#08482d]' : ''
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-3.5 pr-10 text-sm sm:text-[15px] text-[#5e5e61] leading-[1.75]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. Studio Final CTA over Bright Soft-Mint Cherry Blossom Valley + Falling Petals */}
        <section className="relative overflow-hidden py-24 md:py-32">
          {/* Daylight cherry-blossom & greenery backdrop harmonizing with Soft Mint Studio */}
          <div
            className="absolute inset-x-0 bottom-0 h-[92%] z-0 pointer-events-none"
            style={{
              maskImage: 'linear-gradient(to bottom, transparent 0%, #000 26%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 26%)',
            }}
            aria-hidden="true"
          >
            <img
              src={DAYLIGHT_VALLEY}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover object-[center_72%] blur-[3px] scale-105"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(245, 248, 239, 0.52) 0%, rgba(218, 231, 199, 0.16) 55%, rgba(8, 72, 45, 0.08) 100%)',
              }}
            />
          </div>

          {/* Falling pink petals */}
          <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden" aria-hidden="true">
            {PETALS.map((petal, idx) => (
              <span
                key={idx}
                className="lb-petal"
                style={
                  {
                    left: petal.left,
                    '--dx': petal.dx,
                    animationDuration: petal.duration,
                    animationDelay: petal.delay,
                    transform: `scale(${petal.scale})`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* High-Clarity Translucent Frosted Glass CTA Card */}
          <div className="relative z-20 mx-auto max-w-[780px] px-5">
            <div
              className="rounded-[28px] px-6 sm:px-12 py-12 sm:py-16 text-center border border-white/65"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(255,255,255,0.66) 0%, rgba(255,255,255,0.34) 45%, rgba(255,255,255,0.10) 100%)',
                backdropFilter: 'blur(16px) saturate(1.25)',
                WebkitBackdropFilter: 'blur(16px) saturate(1.25)',
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,0.65), 0 30px 60px rgba(10,20,60,0.22)',
              }}
            >
              <span className="lb-font-hand inline-block text-[#9a631d] text-2xl sm:text-3xl mb-3 -rotate-2">
                Zero cost ・ 無料でスタート
              </span>
              <h2 className="lb-font-headline text-[28px] sm:text-4xl md:text-[46px] font-bold tracking-[-0.025em] text-[#101410] leading-[1.36] sm:leading-[1.36] md:leading-[1.36] mb-5">
                <span className="block">
                  <span className="inline-block">大切な手続きも、</span>
                  <span className="inline-block">給付金も、</span>
                </span>
                <span className="block">見落としにくく。</span>
              </h2>
              <p className="text-[#2b302a] text-sm sm:text-base max-w-xl mx-auto leading-relaxed mb-9">
                結婚・出産・転職・引越しなど、あなた専用のロードマップを今すぐ無料で作成できます。
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <div className="inline-flex p-1.5 rounded-full border border-dashed border-[#08482d]">
                  <button
                    type="button"
                    onClick={() => navigate('/signup')}
                    className="h-12 sm:h-13 px-8 rounded-full bg-[#08482d] text-[#f5f8ef] font-semibold text-base inline-flex items-center gap-2 hover:bg-[#0c5c3a] transition-colors cursor-pointer"
                  >
                    ログイン/新規登録
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {onOpenChat && (
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="h-12 sm:h-13 px-7 rounded-full bg-white/85 border border-[#d7e2c7] text-[#08482d] font-semibold text-sm sm:text-base hover:bg-white transition-colors cursor-pointer"
                  >
                    AIコンシェルジュに相談する
                  </button>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-[#2b302a] font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#08482d]" /> クレジットカード不要
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#08482d]" /> デモログインで即体験
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#08482d]" /> 10以上のライフイベント対応
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Footer (Existing LifeBridge Logo & Name preserved) */}
      <footer className="border-t border-[#d7e2c7] bg-[#f5f8ef] py-10">
        <div className="mx-auto max-w-[1220px] px-5 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandLogoImg className="w-10 h-10 rounded-full shadow-md object-cover" />
            <span className="font-bold text-2xl tracking-[-0.02em] text-[#08482d]">
              LifeBridge
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-[#5e5e61]">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:text-[#08482d] transition-colors"
            >
              利用規約
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-[#08482d] transition-colors"
            >
              プライバシーポリシー
            </button>
            <button
              type="button"
              onClick={() => navigate('/commercial-transaction')}
              className="hover:text-[#08482d] transition-colors"
            >
              特定商取引法に基づく表記
            </button>
            <button
              type="button"
              onClick={() => navigate('/help')}
              className="hover:text-[#08482d] transition-colors"
            >
              お問い合わせ
            </button>
          </div>

          <p className="text-xs text-[#5e5e61]">© 2025-2026 LifeBridge. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
