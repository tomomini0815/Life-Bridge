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
            taskId: 'startup-2' // 青色申告承認申請書の提出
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
            actionLabel: '制度詳細へ',
            category: 'startup'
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
            taskId: 'startup-6' // 会社形態の選択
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
            taskId: 'startup-1' // 開業届の提出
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
            category: 'startup'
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
                    applicationSteps: `1. 公募要領の確認\n2. 必要書類（${task.requiredDocs?.join('、') || '事業計画書など'}）の準備\n3. ${task.submitTo}へ申請`,
                    officialLink: task.officialUrl
                },
                category: 'startup'
            });
        });
    }
}
