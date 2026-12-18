import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CalendarClock,
  Check,
  Coins,
  FileText,
  Sparkles,
} from 'lucide-react';

interface DemoTask {
  id: string;
  title: string;
  submitTo: string;
  deadline: string;
  category: '行政' | '給付金' | '民間';
  benefit?: string;
  defaultDone?: boolean;
}

interface DemoScenario {
  id: string;
  label: string;
  benefitTotal: string;
  benefitNote: string;
  nextDeadline: string;
  aiQuestion: string;
  aiAnswer: string;
  tasks: DemoTask[];
}

const SCENARIOS: DemoScenario[] = [
  {
    id: 'birth',
    label: '出産・育児',
    benefitTotal: '¥1,760,000',
    benefitNote: '一時金・育休給付・児童手当（3歳未満・第1/2子）の試算合計。月給約27万円・育休6か月等の目安です',
    nextDeadline: '出生から14日以内',
    aiQuestion: '出産後、最初に役所でまとめて済ませるべき手続きは？',
    aiAnswer:
      '出生届は出生から14日以内、児童手当は出生翌日から15日以内（15日特例）が目安です。子の健康保険加入は勤務先（国保は市区町村）で、乳幼児医療費助成は健康保険証ができてから申請する自治体も多いため、順番を確認しましょう。',
    tasks: [
      {
        id: 'b1',
        title: '出生届の提出',
        submitTo: '市区町村役場',
        deadline: '出生から14日以内',
        category: '行政',
        defaultDone: true,
      },
      {
        id: 'b2',
        title: '出産育児一時金の申請',
        submitTo: '健康保険組合',
        deadline: '出産日の翌日から2年以内',
        category: '給付金',
        benefit: '+¥500,000',
        defaultDone: true,
      },
      {
        id: 'b3',
        title: '児童手当の認定請求',
        submitTo: '市区町村役場（オンライン可否は自治体による）',
        deadline: '出生翌日から15日以内',
        category: '給付金',
        benefit: '月額¥15,000',
      },
      {
        id: 'b4',
        title: '育児休業給付金の申請',
        submitTo: '勤務先経由（ハローワーク）・出生後休業支援給付金+13%の対象か確認',
        deadline: '育休開始から4か月経過後の月末まで',
        category: '給付金',
        benefit: '180日まで67%・以降50%',
      },
    ],
  },
  {
    id: 'marriage',
    label: '結婚・入籍',
    benefitTotal: '¥600,000',
    benefitNote: '結婚新生活支援補助金の上限（対象自治体・年齢・所得等の要件あり）',
    nextDeadline: '転居後14日以内',
    aiQuestion: '名義変更はどの順番で進めると一番スムーズ？',
    aiAnswer:
      '①住民票・マイナンバー → ②運転免許証 → ③銀行口座・クレジットカードの順が最短です。本人確認書類を先に更新すると後続の手続きが一度で済みます。',
    tasks: [
      {
        id: 'm1',
        title: '婚姻届の提出',
        submitTo: '市区町村役場',
        deadline: '入籍希望日',
        category: '行政',
        defaultDone: true,
      },
      {
        id: 'm2',
        title: '結婚新生活支援補助金の確認',
        submitTo: 'お住まいの自治体窓口',
        deadline: '自治体の申請期限内',
        category: '給付金',
        benefit: '最大¥600,000（要件あり）',
      },
      {
        id: 'm3',
        title: 'マイナンバー・運転免許証の氏名変更',
        submitTo: '役所・警察署',
        deadline: '入籍後すみやかに',
        category: '行政',
      },
      {
        id: 'm4',
        title: '勤務先の扶養・社会保険変更',
        submitTo: '勤務先の人事・総務',
        deadline: '事実発生から5日以内',
        category: '民間',
      },
    ],
  },
  {
    id: 'moving',
    label: '引越し・転居',
    benefitTotal: '自治体次第',
    benefitNote: '移住・家賃補助等は自治体・要件により金額が異なります',
    nextDeadline: '転出届は事前に',
    aiQuestion: '転出届はマイナンバーカードがあれば役所に行かなくていい？',
    aiAnswer:
      'マイナポータルからオンラインで転出届を提出できます。転入届は新居の市区町村役場へ、転居後14日以内に来庁して手続きする必要があります。',
    tasks: [
      {
        id: 'mv1',
        title: '転出届のオンライン申請',
        submitTo: 'マイナポータル',
        deadline: '転出前に（受付時期は自治体確認）',
        category: '行政',
        defaultDone: true,
      },
      {
        id: 'mv2',
        title: '電気・ガス・水道の開始手続き',
        submitTo: '各ライフライン会社',
        deadline: '引越し1週間前',
        category: '民間',
        defaultDone: true,
      },
      {
        id: 'mv3',
        title: '転入届・マイナンバー住所更新',
        submitTo: '新居の市区町村役場',
        deadline: '転居後14日以内',
        category: '行政',
      },
      {
        id: 'mv4',
        title: '郵便物の転送届（e転居）',
        submitTo: '日本郵便オンライン',
        deadline: '引越し1週間前',
        category: '民間',
      },
    ],
  },
  {
    id: 'job',
    label: '転職・退職',
    benefitTotal: '¥720,000',
    benefitNote: '再就職手当・教育訓練給付の試算例（給与・給付日数等で変動）',
    nextDeadline: '退職後14日以内',
    aiQuestion: '次の職場まで1ヶ月空く場合、健康保険はどうすればお得？',
    aiAnswer:
      '扶養に入れる場合は被扶養者、そうでない場合は「任意継続（退職後20日以内）」と「国民健康保険（14日以内）」の保険料を比較して安い方を選べます。',
    tasks: [
      {
        id: 'j1',
        title: '離職票・源泉徴収票の受領確認',
        submitTo: '前職の総務・人事',
        deadline: '届いたら確認（時期は勤務先次第）',
        category: '民間',
        defaultDone: true,
      },
      {
        id: 'j2',
        title: '健康保険・年金の切替手続き',
        submitTo: '市区町村役場・健保組合',
        deadline: '退職翌日から14日以内',
        category: '行政',
      },
      {
        id: 'j3',
        title: '雇用保険・再就職手当の申請確認',
        submitTo: 'ハローワーク',
        deadline: '離職票到着後すみやかに',
        category: '給付金',
        benefit: '残日数×日額の最大70%',
      },
      {
        id: 'j4',
        title: 'iDeCo・住民税の納付方法確認',
        submitTo: '金融機関・勤務先',
        deadline: '入社手続き時',
        category: '民間',
      },
    ],
  },
  {
    id: 'startup',
    label: '起業・開業',
    benefitTotal: '¥2,000,000',
    benefitNote: '小規模事業者持続化補助金（創業型：特定創業支援等・創業1年以内等の要件、補助率2/3）の上限枠',
    nextDeadline: '開業届は確定申告期限まで',
    aiQuestion: '青色申告の65万円控除を受けるにはいつまでに届出が必要？',
    aiAnswer:
      '青色申告は原則、開業日から2か月以内（1月15日以前の開業は3月15日まで）に承認申請書を提出します。最大65万円控除には複式簿記とe-Tax送信等の要件があります。開業届は確定申告期限までですが、早めの提出がおすすめです。',
    tasks: [
      {
        id: 's1',
        title: '個人事業の開業・廃業等届出書',
        submitTo: '所轄の税務署（e-Tax可）',
        deadline: 'その年分の確定申告期限まで',
        category: '行政',
        defaultDone: true,
      },
      {
        id: 's2',
        title: '青色申告承認申請書の提出',
        submitTo: '所轄の税務署',
        deadline: '開業から2か月以内（例外あり）',
        category: '給付金',
        benefit: '最大65万円控除（要件あり）',
      },
      {
        id: 's3',
        title: '持続化補助金（創業型）等の要件診断',
        submitTo: '商工会・自治体等',
        deadline: '公募締切まで',
        category: '給付金',
        benefit: '創業型は最大¥2,000,000',
      },
      {
        id: 's4',
        title: '事業用口座・クラウド会計の連携',
        submitTo: '各金融機関',
        deadline: '開業初月',
        category: '民間',
      },
    ],
  },
];

interface InteractiveDashboardPreviewProps {
  onSelectEvent?: (event: any) => void;
  events?: any[];
}

export const InteractiveDashboardPreview: React.FC<InteractiveDashboardPreviewProps> = ({
  onSelectEvent,
  events = [],
}) => {
  const [activeId, setActiveId] = useState<string>('birth');
  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    SCENARIOS.forEach((s) =>
      s.tasks.forEach((t) => {
        if (t.defaultDone) init[t.id] = true;
      })
    );
    return init;
  });

  const scenario = SCENARIOS.find((s) => s.id === activeId) || SCENARIOS[0];
  const doneCount = scenario.tasks.filter((t) => completedMap[t.id]).length;
  const progress = Math.round((doneCount / scenario.tasks.length) * 100);
  const ringCircumference = 2 * Math.PI * 30;
  const ringOffset = ringCircumference * (1 - progress / 100);

  const toggleTask = (taskId: string) => {
    setCompletedMap((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const handleOpenAiForScenario = () => {
    const matched = events.find((e) => e.id === scenario.id);
    onSelectEvent?.(matched || { id: scenario.id, title: scenario.label });
  };

  return (
    <div className="relative">
      {/* Event switcher tabs + handwritten cue */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 mb-8">
        {SCENARIOS.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              className={`h-10 px-5 rounded-full text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#08482d] text-[#f5f8ef]'
                  : 'bg-white text-[#101410] border border-[#d7e2c7] hover:bg-[#edf3e3]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Handwritten annotation floating cleanly above top-right of the studio frame */}
      <div
        className="hidden lg:flex items-center gap-2 justify-end pr-6 mb-2 text-[#08482d] pointer-events-none select-none"
        aria-hidden="true"
      >
        <span className="lb-font-hand text-2xl font-semibold -rotate-2">
          Try clicking! タスクを押して進捗を体験
        </span>
        <svg className="w-10 h-8 -mb-4" viewBox="0 0 44 36" fill="none">
          <path
            d="M4 6C20 6 32 14 34 30"
            stroke="#08482D"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M27 24L34 31L40 23"
            stroke="#08482D"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Studio App Frame */}
      <div className="rounded-[28px] bg-[#edf3e3] border border-[#d7e2c7] p-2.5 sm:p-4">
        <div className="rounded-[22px] bg-[#fafcf7] border border-[#d7e2c7] overflow-hidden">
          {/* App Top Chrome */}
          <div className="px-5 py-3.5 bg-white border-b border-[#e4ecd8] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d7e2c7]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#c5d7b0]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#08482d]" />
              <span className="ml-2 text-xs sm:text-[13px] font-medium text-[#5e5e61] tracking-tight">
                LifeBridge Workspace — {scenario.label}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#dae7c7] text-[#08482d] text-xs font-semibold whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#08482d]" />
              表示例（サンプル）
            </span>
          </div>

          {/* 3-Column Live Dashboard Body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#e4ecd8]">
            {/* Left Column: Progress & Benefit Summary */}
            <div className="lg:col-span-3 p-5 sm:p-6 bg-[#f5f8ef]/60 flex flex-col justify-between gap-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#5e5e61] mb-4">
                  Progress
                </div>
                <div className="flex items-center gap-4">
                  <div className="relative w-[72px] h-[72px] shrink-0">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 72 72">
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke="#dae7c7"
                        strokeWidth="6"
                      />
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        fill="none"
                        stroke="#08482d"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-500 ease-out"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center lb-font-headline text-lg font-bold text-[#101410]">
                      {progress}%
                    </span>
                  </div>
                  <div>
                    <div className="lb-font-headline text-base font-bold text-[#101410]">
                      {doneCount} / {scenario.tasks.length} 完了
                    </div>
                    <div className="text-xs text-[#5e5e61] mt-0.5">
                      実行する順番に表示
                    </div>
                  </div>
                </div>
              </div>

              {/* Benefit Card inside Left Sidebar */}
              <div className="rounded-2xl bg-[#08482d] text-[#f5f8ef] p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#dae7c7] mb-1.5">
                  <Coins className="w-3.5 h-3.5" />
                  受給見込み（試算例・上限額を含む）
                </div>
                <div className="lb-font-headline text-2xl sm:text-[26px] font-bold tracking-[-0.02em] leading-tight">
                  {scenario.benefitTotal}
                </div>
                <p className="text-xs text-[#dae7c7]/85 mt-1.5 leading-snug">
                  {scenario.benefitNote}
                </p>
              </div>

              {/* Next Deadline */}
              <div className="rounded-xl bg-[#f6ecd8]/70 border border-[#e7d5b0] px-3.5 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#f6ecd8] text-[#9a631d] flex items-center justify-center shrink-0">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#9a631d]">
                    最優先の期限
                  </div>
                  <div className="text-sm font-bold text-[#101410] truncate">
                    {scenario.nextDeadline}
                  </div>
                </div>
              </div>
            </div>

            {/* Center Column: Interactive Checklist */}
            <div className="lg:col-span-5 p-5 sm:p-6 bg-white">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5e5e61]">
                    Roadmap Checklist
                  </div>
                  <h3 className="lb-font-headline text-lg font-bold text-[#101410] mt-0.5">
                    <span className="inline-block">{scenario.label}の</span>
                    <span className="inline-block">手続きリスト</span>
                  </h3>
                </div>
                <span className="text-xs text-[#08482d] font-medium bg-[#edf3e3] px-2.5 py-1 rounded-full whitespace-nowrap shrink-0">
                  クリックで切替
                </span>
              </div>

              <div className="space-y-2.5">
                {scenario.tasks.map((task) => {
                  const done = !!completedMap[task.id];
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className={`w-full text-left rounded-2xl border p-3.5 transition-colors flex items-start gap-3 ${
                        done
                          ? 'bg-[#edf3e3]/75 border-[#d7e2c7]'
                          : 'bg-white border-[#e4ecd8] hover:border-[#08482d]/45'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[#08482d] text-white'
                            : 'border-[1.5px] border-[#08482d]/40 bg-white'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold leading-snug ${
                              done ? 'line-through text-[#5e5e61]' : 'text-[#101410]'
                            }`}
                          >
                            {task.title}
                          </span>
                          {task.benefit && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#f6ecd8] text-[#9a631d] text-[11px] font-bold">
                              {task.benefit}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5e5e61]">
                          <span className="inline-flex items-center gap-1">
                            <FileText className="w-3 h-3 text-[#08482d]" />
                            {task.submitTo}
                          </span>
                          <span>期限: {task.deadline}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: AI Concierge Mini Panel */}
            <div className="lg:col-span-4 p-5 sm:p-6 bg-[#fafcf7] flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-7 h-7 rounded-full bg-[#08482d] text-[#f5f8ef] flex items-center justify-center">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#101410]">AIコンシェルジュ</div>
                    <div className="text-[10px] text-[#5e5e61]">いつでも相談できます</div>
                  </div>
                </div>

                {/* User Bubble */}
                <div className="flex justify-end mb-3">
                  <div className="rounded-2xl rounded-tr-sm bg-[#101410] text-white text-sm leading-relaxed px-3.5 py-2.5 max-w-[90%]">
                    {scenario.aiQuestion}
                  </div>
                </div>

                {/* AI Reply */}
                <div className="rounded-2xl rounded-tl-sm bg-white border border-[#d7e2c7] p-3.5 text-sm text-[#101410] leading-relaxed">
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#08482d] mb-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    最適な進め方
                  </div>
                  {scenario.aiAnswer}
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenAiForScenario}
                className="w-full h-11 rounded-full bg-[#dae7c7] hover:bg-[#cde0b4] text-[#08482d] text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5"
              >
                「{scenario.label}」をAIに相談する
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
