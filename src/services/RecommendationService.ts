import { UserProfile, BenefitResult } from '@/types/benefit';
import { BenefitCalculator } from '@/services/BenefitCalculator';
import { BenefitDetail } from '@/data/benefitDetails';
import { startupTasks } from '@/data/lifeEvents';

export interface RecommendationItem {
    id: string;
    title: string;
    description: string;
    type: 'benefit' | 'procedure' | 'task';
    urgency: 'high' | 'medium' | 'low';
    link?: string;
    actionLabel?: string;
    details?: BenefitDetail;
    requiredDocuments?: string[];
    category?: string;
    // In-app destination: tapping opens this event's checklist
    // scrolled to (and highlighting) this task, instead of
    // dumping the user on the simulator / an external site.
    eventId?: string;
    taskId?: string;
}

export const recommendationService = {
    getRecommendations(profile: UserProfile): RecommendationItem[] {
        const recommendations: RecommendationItem[] = [];

        // 1. Benefit Recommendations
        const simulation = BenefitCalculator.simulate(profile);
        const eligibleBenefits = simulation.benefits.filter(b => b.eligibility);

        const BENEFIT_CATEGORY_MAP: Record<string, string> = {
            'birth-allowance': 'birth',
            'child-allowance': 'birth',
            'parental-leave': 'birth',
            'unemployment': 'job',
            'child-medical': 'birth',
        };

        // Benefit -> the checklist task that actually applies for
        // it (titles verified against lifeEvents.ts). Tapping a
        // recommendation lands on that task, not the simulator.
        const BENEFIT_TASK_MAP: Record<string, { eventId: string; taskId: string }> = {
            'birth-allowance': { eventId: 'birth', taskId: 'birth-2' }, // 出産育児一時金の申請
            'child-allowance': { eventId: 'birth', taskId: 'birth-3' }, // 児童手当の申請
            'parental-leave': { eventId: 'birth', taskId: 'birth-6' }, // 育児休業給付金の申請
            'unemployment': { eventId: 'job', taskId: 'job-2' }, // 雇用保険の手続き（失業給付）
            'child-medical': { eventId: 'birth', taskId: 'birth-4' }, // 乳幼児医療費助成の申請
        };

        eligibleBenefits.forEach(benefit => {
            // Customize message based on benefit type
            let urgency: 'high' | 'medium' | 'low' = 'medium';
            let description = benefit.reason || '受給資格がある可能性があります。';

            if (benefit.applicationDeadline) {
                urgency = 'high';
                description += ` 申請期限: ${benefit.applicationDeadline}`;
            }

            const destination = BENEFIT_TASK_MAP[benefit.id];
            recommendations.push({
                id: `benefit-${benefit.id}`,
                title: `${benefit.name}の申請`,
                description: description,
                type: 'benefit',
                urgency: urgency,
                // Unmapped benefits (none today) fall back to the
                // simulator; mapped ones open the actual task.
                link: destination ? undefined : '/tools?tab=benefits',
                actionLabel: destination ? '手続きを見る' : '詳細を確認',
                details: benefit.details,
                requiredDocuments: benefit.requiredDocuments,
                category: BENEFIT_CATEGORY_MAP[benefit.id],
                eventId: destination?.eventId,
                taskId: destination?.taskId
            });
        });

        // 2. Profile-based Static Recommendations

        // Profile completion task has been moved to the dashboard layout header

        getAdvancedRecommendations(profile, recommendations);

        return recommendations;
    }
};

function getAdvancedRecommendations(profile: UserProfile, recommendations: RecommendationItem[]) {
    // Suggest Blue Tax Return for Individual Sole Proprietors
    if (profile.employmentStatus.includes('sole_proprietor') && !profile.hasBlueTaxReturn) {
        recommendations.push({
            id: 'blue-tax-return',
            title: '青色申告で節税',
            description: '複式簿記・貸借対照表等の添付・期限内申告に加え、e-Taxによる送信または優良な電子帳簿保存等の要件を満たすと、最大65万円の所得控除が受けられます（現金給付ではなく、要件により55万円・10万円となります）。青色申告承認申請書は原則としてその年の3月15日まで（1月16日以降の開業は開業日から2ヶ月以内）に提出が必要です。',
            type: 'procedure',
            urgency: 'medium',
            // Primary tap opens the 起業 checklist task (which
            // itself links to the NTA page); link kept as the
            // official reference in the expanded area.
            link: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/shinkoku/annai/09.htm',
            actionLabel: '手続きを見る',
            category: 'startup',
            eventId: 'startup',
            taskId: 'startup-2', // 青色申告承認申請書の提出
            requiredDocuments: ['所得税の青色申告承認申請書'],
            details: {
                description: '日々の取引を帳簿に記録することを条件に、税制上の特典を受けられる申告方法です。開業届とあわせて早めに申請しておくと、最初の確定申告から特典を使えます。',
                calculation: '最大65万円の所得控除（現金給付ではありません）\n記帳方法・申告方法の要件により55万円・10万円になる場合があります',
                requirements: '・複式簿記で記帳し、貸借対照表等を添付すること\n・期限内に申告すること\n・65万円控除にはe-Tax送信または優良な電子帳簿保存等の要件があります\n・承認申請書は原則3月15日まで（1月16日以降の開業は開業日から2か月以内）',
                applicationSteps: '1. 青色申告承認申請書を開業届とあわせて税務署へ提出（e-Tax・郵送・窓口）\n2. 会計ソフト等で日々の収支を記帳\n3. 期限内に確定申告',
                officialLink: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/shinkoku/annai/09.htm'
            }
        });
    }

    // Suggest Small Business Mutual Aid
    if ((profile.employmentStatus.includes('sole_proprietor') || profile.employmentStatus.includes('corporation')) && !profile.isSmallBusinessMutualAidJoined) {
        recommendations.push({
            id: 'small-business-mutual-aid',
            title: '小規模企業共済への加入',
            description: '掛金が全額所得控除になり、将来の退職金代わりにもなります。',
            type: 'procedure',
            urgency: 'low',
            link: 'https://www.smrj.go.jp/kyosai/skyosai/',
            actionLabel: '手続きを見る',
            category: 'startup',
            eventId: 'startup',
            taskId: 'startup-21', // 小規模企業共済への加入
            requiredDocuments: ['加入申込書', '掛金預金口座振替申出書', '本人確認書類', '開業届の控え・確定申告書等（個人事業主）／登記簿謄本等（法人役員）'],
            details: {
                description: '中小機構が運営する、個人事業主・小規模な会社の役員のための退職金積立制度です。廃業・役員退任・老齢給付などのときに共済金を受け取れ、受取時は退職所得控除等が使えます。納めた掛金の範囲内で事業資金を借りられる貸付制度もあります。',
                calculation: '掛金は月1,000〜70,000円（500円単位、増額・減額可）\n払い込んだ掛金は全額が所得控除になります（例：月3万円なら年36万円を所得から差し引けます。節税額は税率により異なります）\n※現金給付ではなく、自分で積み立てる制度です',
                requirements: '・常時使用する従業員20人以下（商業・サービス業（宿泊業・娯楽業を除く）は5人以下）の個人事業主・共同経営者、またはその会社の役員であること\n・任意解約は納付240か月（20年）未満で元本割れし、12か月未満は戻らないため、長期継続が前提です',
                applicationSteps: '1. 金融機関・商工会・商工会議所等の委託機関窓口で加入申込（オンライン申込はできません）\n2. 掛金は口座振替で払い込み\n3. 確定申告（会社役員は年末調整等）で小規模企業共済等掛金控除を申告',
                officialLink: 'https://www.smrj.go.jp/kyosai/skyosai/'
            }
        });
    }

    // Suggest Incorporation for High Income Individuals
    if (profile.employmentStatus.includes('sole_proprietor') && !profile.employmentStatus.includes('corporation') && profile.annualIncome >= 8000000) {
        recommendations.push({
            id: 'incorporation',
            title: '法人化（法人成り）の検討',
            description: '年収が800万円を超えると、法人化することで節税メリットが出る可能性があります。',
            type: 'task',
            urgency: 'medium',
            actionLabel: '手続きを見る',
            category: 'startup',
            eventId: 'startup',
            taskId: 'startup-6', // 会社形態の選択
            details: {
                description: '所得が増えると、個人の累進税率より法人税率の方が低くなる場合があります。一方で設立費用、法人住民税の均等割、社会保険料の負担など、法人化で増えるコストもあります。',
                calculation: '年収800万円はあくまで目安です\n節税額は所得・経費・役員報酬の設定で変わるため、税理士等への試算相談がおすすめです',
                requirements: '・設立登記費用や毎年の税務申告・社会保険手続きが増えます\n・赤字でも法人住民税の均等割がかかります\n・個人事業の廃業届など、切替手続きも必要です',
                applicationSteps: '1. 会社形態（株式会社／合同会社）を選ぶ\n2. 定款作成・資本金払込・設立登記\n3. 税務署・年金事務所等への届出'
            }
        });
    }

    // Suggest Business Startup for Unemployed
    if (profile.employmentStatus.includes('unemployed')) {
        recommendations.push({
            id: 'startup-guide',
            title: '起業・開業のすゝめ',
            description: 'あなたのスキルを活かして独立しませんか？開業手続きや支援制度をチェック。',
            type: 'task',
            urgency: 'low',
            actionLabel: '手続きを見る',
            category: 'startup',
            eventId: 'startup',
            taskId: 'startup-1', // 開業届の提出
            requiredDocuments: ['個人事業の開業・廃業等届出書', '本人確認書類', 'マイナンバーカード'],
            details: {
                description: '個人事業主として開業する場合、まず税務署へ開業届を提出します。青色申告承認申請書もあわせて出すと、最初の確定申告から青色申告の特典を使えます。',
                calculation: '開業届の提出自体に費用はかかりません\n青色申告を選ぶと最大65万円の所得控除が受けられます',
                requirements: '・2026年1月1日以後の開業は、事業開始年の確定申告期限までが開業届の提出期限です\n・青色申告の申請期限はこれより短いため、遅らせると間に合わない点に注意してください',
                applicationSteps: '1. 開業届と青色申告承認申請書を作成\n2. 税務署へ提出（e-Tax・郵送・窓口）\n3. 事業用口座・会計ソフトを準備'
            }
        });
    }

    // Suggest Side Job Tax Return (Employed + Sole Proprietor/Corp)
    if (profile.employmentStatus.includes('employed') && (profile.employmentStatus.includes('sole_proprietor') || profile.employmentStatus.includes('corporation'))) {
        recommendations.push({
            id: 'side-job-tax',
            title: '副業の確定申告準備',
            description: '会社員と事業主の両方の所得がある場合、確定申告が必要です。',
            type: 'task',
            urgency: 'medium',
            link: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1900.htm',
            actionLabel: '国税庁HPへ',
            category: 'startup',
            requiredDocuments: ['源泉徴収票（給与分）', '収支内訳書または青色申告決算書（事業分）', '各種控除証明書'],
            details: {
                description: '給与所得と事業所得の両方がある場合、年末調整だけでは完結せず、確定申告で合算して税額を精算します。事業が赤字の場合は給与所得と損益通算できる場合もあります。',
                calculation: '申告期間は原則、翌年2月16日〜3月15日\n還付申告は翌年1月1日から5年間提出できます',
                requirements: '・給与所得以外の所得が20万円を超える場合は確定申告が必要です\n・20万円以下でも、住民税の申告が別途必要な場合があります',
                applicationSteps: '1. 源泉徴収票と事業の収支を集計\n2. e-Tax・郵送・窓口で確定申告書を提出\n3. 納税または還付を確認',
                officialLink: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1900.htm'
            }
        });
    }

    // Business Subsidies & Grants (Sole Proprietor / Corporation)
    if (profile.employmentStatus.includes('sole_proprietor') || profile.employmentStatus.includes('corporation')) {
        // Import startupTasks dynamically to avoid circular dependency issues if possible, or assume it's safe.
        // Since we are inside a function, we can rely on the imported module.
        // Note: We need to ensure startupTasks is imported at the top of the file.

        const businessBenefits = startupTasks.filter(task => task.category === 'benefit');

        businessBenefits.forEach(task => {
            recommendations.push({
                id: `subsidy-${task.id}`,
                title: task.title,
                description: task.description,
                type: 'benefit',
                urgency: task.priority === 'high' ? 'high' : 'medium',
                // Primary tap opens the subsidy task in the 起業
                // checklist; the official site stays reachable
                // from the task detail and the 要件 area below.
                link: task.officialUrl,
                actionLabel: '手続きを見る',
                eventId: 'startup',
                taskId: task.id,
                requiredDocuments: task.requiredDocs,
                details: {
                    description: task.description,
                    calculation: `最大 ${(task.benefitAmount || 0).toLocaleString()} 円（上限の目安であり、受給が保証される金額ではありません）`,
                    requirements: '・事業計画書の作成が必要です\n・金額・要件は年度・公募回で変わるため、詳細は最新の公募要領をご確認ください',
                    applicationSteps: `1. 公募要領の確認\n2. 必要書類の準備\n3. ${task.submitTo}へ申請`,
                    officialLink: task.officialUrl
                },
                category: 'startup'
            });
        });
    }
}
