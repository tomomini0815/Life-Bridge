import { UserProfile, BenefitResult, SimulationResult } from '@/types/benefit';
import { BENEFIT_DETAILS } from '@/data/benefitDetails';

export class BenefitCalculator {
    // 出産育児一時金 - Fixed amount
    static calculateBirthAllowance(profile: UserProfile): BenefitResult {
        const eligible = profile.isPregnant || profile.numberOfChildren > 0;

        return {
            id: 'birth-allowance',
            name: '出産育児一時金',
            amount: 500000,
            frequency: 'once',
            totalAmount: 500000,
            eligibility: eligible,
            reason: eligible ? '出産時に原則50万円が支給されます（産科医療補償制度未加入機関や在胎22週未満の出産等は48.8万円、多胎児は胎児数分。妊婦支援給付金5万円＋5万円は含みません）' : '出産予定がありません',
            applicationDeadline: '出産日の翌日から2年以内',
            requiredDocuments: ['出産育児一時金支給申請書', '母子健康手帳', '領収書'],
            details: BENEFIT_DETAILS['birth-allowance']
        };
    }

    // 児童手当 - Monthly per child
    static calculateChildAllowance(profile: UserProfile): BenefitResult {
        if (profile.numberOfChildren === 0) {
            return {
                id: 'child-allowance',
                name: '児童手当',
                amount: 0,
                frequency: 'monthly',
                totalAmount: 0,
                eligibility: false,
                reason: '対象となる子供がいません',
                details: BENEFIT_DETAILS['child-allowance']
            };
        }

        // Oct 2024 Update: Income limits removed.
        // Amounts: 0-3yo: 15k, 3yo-Hs: 10k (3rd+ child: 30k)

        let monthlyTotal = 0;
        // Count children to identify 3rd+ child (simplified logic assuming ages sorted or just index based count logic needed)
        // Ideally we need to sort children by age to correctly identify "3rd child".
        // For this simulation, we'll assume the input order or just apply simple count.
        // Current logic in input: just ages array.
        // Rule: Count 1st, 2nd, 3rd child among those < 22yo (student).
        // Since we only track under 18 mainly, we'll just treat all input children as countable.

        // 第3子判定は出生順（年齢の降順）で数える。入力順に依存させない。
        // なお実際の第3子カウントは22歳到達後の最初の3月31日までの上の子も含むが、
        // 本シミュレーターは入力されたお子様のみで判定する。
        const sortedAges = [...profile.childrenAges].sort((a, b) => b - a);
        sortedAges.forEach((age, index) => {
            const isThirdOrLater = index >= 2;

            // 3rd child or later gets 30,000 yen (0yo - HS)
            if (isThirdOrLater) {
                monthlyTotal += 30000;
            } else {
                if (age < 3) {
                    monthlyTotal += 15000; // 0-3歳: 15,000円
                } else {
                    monthlyTotal += 10000; // 3歳-高校生: 10,000円
                }
            }
        });

        const yearlyTotal = monthlyTotal * 12;

        return {
            id: 'child-allowance',
            name: '児童手当',
            amount: monthlyTotal,
            frequency: 'monthly',
            totalAmount: yearlyTotal,
            eligibility: true,
            reason: `${profile.numberOfChildren}人のお子様が対象です（高校生年代まで・所得制限撤廃・第3子以降は月3万円。支給は偶数月に2か月分。18歳の子は18歳到達後の最初の3月31日までが対象です）`,
            applicationDeadline: '出生日の翌日から15日以内（15日特例）',
            requiredDocuments: ['認定請求書', '健康保険証のコピー', '口座情報'],
            details: BENEFIT_DETAILS['child-allowance']
        };
    }

    // 育児休業給付金 - Maternity/Paternity leave benefits
    static calculateParentalLeaveAllowance(profile: UserProfile): BenefitResult {
        // Must be employed to get leave benefits
        if (!profile.employmentStatus.includes('employed')) {
            return {
                id: 'parental-leave',
                name: '育児休業給付金',
                amount: 0,
                frequency: 'monthly',
                totalAmount: 0,
                eligibility: false,
                reason: '雇用保険に加入していません',
                details: BENEFIT_DETAILS['parental-leave']
            };
        }

        if (!profile.isTakingMaternityLeave && !profile.isTakingPaternityLeave) {
            return {
                id: 'parental-leave',
                name: '育児休業給付金',
                amount: 0,
                frequency: 'monthly',
                totalAmount: 0,
                eligibility: false,
                reason: '育児休業を取得していません',
                details: BENEFIT_DETAILS['parental-leave']
            };
        }

        // 休業開始時賃金日額は原則「休業開始前6か月の賃金（賞与等除く）÷180」。
        // 本試算は年収（賞与込み）からの概算で、12か月取得（180日＋180日）を前提とする。
        // 賃金日額の上限16,540円・下限3,203円（2026年8月1日〜2027年7月31日）を適用する
        // （支給日数30日の上限は67%で332,454円、50%で248,100円）。
        const monthlySalary = profile.annualIncome / 12;
        const rawDailyWage = (monthlySalary * 6) / 180;
        const dailyWage = profile.annualIncome > 0
            ? Math.min(Math.max(rawDailyWage, 3203), 16540)
            : 0;

        const first180Days = dailyWage * 180 * 0.67;
        const next180Days = dailyWage * 180 * 0.5;

        // 出生後休業支援給付金（2025年4月創設）: 本人・配偶者とも通算14日以上の休業等の
        // 要件で最大28日分に13%上乗せ（上限60,205円）。配偶者ありの場合のみ試算に含める。
        const postBirthSupport = profile.hasSpouse
            ? Math.min(dailyWage * 28 * 0.13, 60205)
            : 0;

        const totalAmount = Math.round(first180Days + next180Days + postBirthSupport);
        const monthlyAverage = Math.round(totalAmount / 12);

        return {
            id: 'parental-leave',
            name: '育児休業給付金',
            amount: monthlyAverage,
            frequency: 'monthly',
            totalAmount: totalAmount,
            eligibility: true,
            reason: profile.hasSpouse
                ? '育休開始から180日目まで67%、181日目以降50%で試算（賃金日額の上限・下限適用、12か月取得前提）。配偶者ありのため出生後休業支援給付金（+13%・最大28日）も含みますが、本人・配偶者とも通算14日以上の休業等の要件があります'
                : '育休開始から180日目まで67%、181日目以降50%で試算（賃金日額の上限・下限適用、12か月取得前提）。出生後休業支援給付金（+13%・最大28日）は配偶者の休業等の要件があるため含んでいません',
            applicationDeadline: '育休開始から4か月経過後の月末まで',
            requiredDocuments: ['育児休業給付金支給申請書', '賃金台帳', '出勤簿'],
            details: BENEFIT_DETAILS['parental-leave']
        };
    }

    // 雇用保険 (失業給付) - Unemployment benefits
    static calculateUnemploymentBenefit(profile: UserProfile): BenefitResult {
        if (!profile.employmentStatus.includes('unemployed')) {
            return {
                id: 'unemployment',
                name: '雇用保険（失業給付）',
                amount: 0,
                frequency: 'monthly',
                totalAmount: 0,
                eligibility: false,
                reason: '現在就業中です',
                details: BENEFIT_DETAILS['unemployment']
            };
        }

        // 所定給付日数は年齢・被保険者期間・離職理由で90〜360日。
        // 本試算は最小例として90日、給付率60%で計算する。
        // 基本手当日額の上限は年齢別（2026年8月1日現在: 30歳未満7,450円／
        // 30〜44歳8,270円／45〜59歳9,110円／60〜64歳7,830円、下限2,562円）。
        // 年齢入力がないため、30〜44歳の上限8,270円でキャップする。
        const monthlySalary = profile.annualIncome / 12;
        const rawDailyBenefit = (monthlySalary / 30) * 0.6;
        const dailyBenefit = profile.annualIncome > 0
            ? Math.min(Math.max(rawDailyBenefit, 2562), 8270)
            : 0;
        const totalDays = 90; // 最小例（実際は条件により90〜360日）
        const totalAmount = Math.round(dailyBenefit * totalDays);

        return {
            id: 'unemployment',
            name: '雇用保険（失業給付）',
            amount: Math.round(dailyBenefit * 30),
            frequency: 'monthly',
            totalAmount: totalAmount,
            eligibility: true,
            reason: '所定給付日数は条件により90〜360日で、本試算は最小例の90日・給付率60%です（日額上限は30〜44歳の8,270円で計算。年齢により上限が異なります）。待期7日間は無給で、自己都合離職（2025年4月以降）は原則1か月の給付制限があります',
            applicationDeadline: '早めに手続きを（受給期間は離職日の翌日から原則1年）',
            requiredDocuments: ['離職票', '本人確認書類', '写真2枚', '口座情報'],
            details: BENEFIT_DETAILS['unemployment']
        };
    }

    // 乳幼児医療費助成 - Child medical expense subsidy
    static calculateChildMedicalSubsidy(profile: UserProfile): BenefitResult {
        if (profile.numberOfChildren === 0) {
            return {
                id: 'child-medical',
                name: '乳幼児医療費助成',
                amount: 0,
                frequency: 'yearly',
                totalAmount: 0,
                eligibility: false,
                reason: '対象となる子供がいません',
                details: BENEFIT_DETAILS['child-medical']
            };
        }

        // Estimate based on number of young children
        const youngChildren = profile.childrenAges.filter((age) => age < 18).length; // Expanded to 18 based on trends
        if (youngChildren === 0) {
            return {
                id: 'child-medical',
                name: '乳幼児医療費助成',
                amount: 0,
                frequency: 'yearly',
                totalAmount: 0,
                eligibility: false,
                reason: '対象年齢の子供がいません',
                details: BENEFIT_DETAILS['child-medical']
            };
        }

        // Estimated annual savings (varies by municipality)
        const annualSavings = youngChildren * 30000;

        return {
            id: 'child-medical',
            name: '乳幼児医療費助成',
            amount: annualSavings,
            frequency: 'yearly',
            totalAmount: annualSavings,
            eligibility: true,
            reason: `${youngChildren}人のお子様の医療費助成の目安です（1人あたり年3万円は仮の目安で、実際の助成額は受診実績と自治体の対象年齢・自己負担・所得制限により異なります）`,
            requiredDocuments: ['申請書', '健康保険証', 'マイナンバーカード'],
            details: BENEFIT_DETAILS['child-medical']
        };
    }

    // Main simulation method
    static simulate(profile: UserProfile): SimulationResult {
        const benefits: BenefitResult[] = [
            this.calculateBirthAllowance(profile),
            this.calculateChildAllowance(profile),
            this.calculateParentalLeaveAllowance(profile),
            this.calculateUnemploymentBenefit(profile),
            this.calculateChildMedicalSubsidy(profile),
        ];

        // Filter only eligible benefits
        const eligibleBenefits = benefits.filter((b) => b.eligibility);

        // Calculate totals
        const oneTimeBenefits = eligibleBenefits
            .filter((b) => b.frequency === 'once')
            .reduce((sum, b) => sum + b.totalAmount, 0);

        const monthlyBenefits = eligibleBenefits
            .filter((b) => b.frequency === 'monthly')
            .reduce((sum, b) => sum + b.amount, 0);

        const yearlyBenefits = eligibleBenefits
            .filter((b) => b.frequency === 'yearly')
            .reduce((sum, b) => sum + b.amount, 0);

        // 総額は制度ごとの合計額（totalAmount）の合算で、内訳表示と
        // 一致させる。月額×12にすると、失業給付（90日分が合計額なのに
        // 月額換算×12＝360日分になる）や育児休業給付金（月平均の
        // 丸め）で内訳とずれる。児童手当は合計額自体が年額
        // （月額×12）なので、この合算で正しく入る。
        const totalBenefits = eligibleBenefits
            .reduce((sum, b) => sum + b.totalAmount, 0);

        return {
            profile,
            benefits,
            totalBenefits,
            monthlyBenefits,
            yearlyBenefits,
            oneTimeBenefits,
        };
    }

    // Compare two scenarios
    static compare(profile1: UserProfile, profile2: UserProfile): {
        scenario1: SimulationResult;
        scenario2: SimulationResult;
        difference: number;
    } {
        const scenario1 = this.simulate(profile1);
        const scenario2 = this.simulate(profile2);
        const difference = scenario2.totalBenefits - scenario1.totalBenefits;

        return {
            scenario1,
            scenario2,
            difference,
        };
    }
}
