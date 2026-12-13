import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import { AiMessage, UserContext, ChatMode } from "./AiConciergeService";

// Helper to get API Key safely
const getApiKey = () => {
    const key = import.meta.env.VITE_GEMINI_API_KEY;
    if (!key || key === 'your_gemini_api_key_here' || key === '') return null;
    return key;
};

// gemini-1.5-flash was retired by Google, and gemini-2.5-flash
// returns 404 "no longer available to new users" for this project's
// API key. Google's own error message for that key instructs to use
// models/gemini-3.5-flash-lite, so that is the default. It can be
// overridden without a code change via VITE_GEMINI_MODEL.
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const getModelName = () => {
    const model = import.meta.env.VITE_GEMINI_MODEL;
    if (!model || model === '') return FALLBACK_MODEL;
    return model;
};

export const GeminiService = {
    isEnabled: () => !!getApiKey(),

    sendMessage: async (
        message: string,
        history: AiMessage[],
        context: UserContext,
        mode: ChatMode
    ): Promise<string> => {
        const apiKey = getApiKey();
        if (!apiKey) throw new Error("API Key missing");

        // Secure debug log of API Key used in production
        const maskedKey = apiKey.length > 8 
            ? `${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)}` 
            : 'too_short';
        console.warn("[DEBUG] Gemini API Key Used:", maskedKey);

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel(
            { model: getModelName() }
        );

        // 1. Construct System Prompt based on Mode and Context
        const contextInfo: Record<string, string> = {
            general: '人生の転機全般',
            marriage: '結婚に関する手続き(婚姻届、氏名変更、各種登録変更、社会保険扶養など)',
            birth: '出産・育児に関する手続き(出生届、児童手当、育児休業給付金、医療費助成など)',
            job: '転職に関する手続き(退職手続き、社会保険切り替え、失業保険、年金手続きなど)',
            moving: '引越しに関する手続き(転出・転入届、マイナンバー住所変更、ライフライン手続きなど)',
            care: '介護に関する手続き(要介護認定申請、ケアマネ選定、介護サービス、介護休業など)',
            startup: '起業に関する手続き(開業届、青色申告、法人設立、補助金・助成金申請など)',
            baby: '出産・育児手続き',
            retirement: '定年退職手続き',
            divorce: '離婚に伴う手続き(財産分与、年金分割、親権、養育費公正証書など)',
            exam: '受験・進学準備',
            finance: '家計整理・確定申告・資産運用',
            inheritance: '相続手続き(遺産分割、相続放棄、相続税申告など)',
            homePurchase: 'マイホーム購入・売却'
        };

        let systemInstruction = `You are LifeBridge Concierge, an expert advisor for life milestones, legal, financial, and administrative procedures in Japan.

Current User Context: ${contextInfo[context] || context}

Available Life Event Categories & Key Topics:
- 結婚 (Marriage): 婚姻届(夜間・休日は宿直等で預かり可能な自治体が多いが審査は開庁日。戸籍証明書添付は2024年3月以降原則不要)、氏名変更(免許・パスポート・銀行)、被扶養者異動届(事実発生から5日以内が原則)
- 出産・育児 (Birth/Childcare): 出生届(14日以内)、出産育児一時金(原則50万円、産科医療補償制度対象外は48.8万円)、児童手当(3歳未満月1.5万円、3歳〜高校生年代月1万円、第3子以降月3万円。所得制限は2024年10月に撤廃。出生日の翌日から15日以内に申請すれば出生月分から支給)、育児休業給付金(180日まで給与の67%、181日目以降50%。非課税・保険料免除)、出生後休業支援給付金(2025年4月創設。両親とも14日以上の育休取得等の要件で最大28日間13%上乗せ、育休給付と合わせて給付率80%)、妊婦のための支援給付(妊娠届出後に5万円＋出産後に5万円)、出産育児一時金の差額申請(費用が50万円未満なら申請で差額返還)、こども誰でも通園制度(2026年度全国実施。保育所等に通っていない生後6か月〜満3歳未満が月10時間まで利用可、市区町村への申請が必要)、小学校給食費負担軽減(2026年4月〜公立小学校、月5,200円基準、手続き原則不要)、高等学校等就学支援金(2026年度から所得制限撤廃。公立年11万8,800円、私立全日制上限45万7,200円。学校経由で申請)、高校生等奨学給付金(授業料以外の教育費、返還不要。2026年度から中所得世帯まで拡充)、就学援助(小・中学校の学用品費等、市区町村ごとに基準が異なり原則毎年度申請)
- 転職・退職 (Job Change): 国民健康保険・国民年金への切り替え(14日以内)、健康保険の任意継続(退職日の翌日から20日以内)、雇用保険(失業給付)、退職後の確定申告
- 引越し (Moving): 転出届(原則として転出前に提出。オンライン特例転出では転出証明書は発行されない)、転入届・マイナンバー変更(転入から14日以内)、ライフライン・郵便転送。印鑑は原則不要
- 介護 (Care): 要介護認定(原則申請から30日以内、遅れる場合あり)、地域包括支援センター、介護休業給付(賃金の67%、通算93日まで・3回まで分割可、支給上限額あり)
- 起業・開業 (Startup): 個人事業開業届(2026年1月1日以降の開業は開業した年分の確定申告期限まで、それ以前の開業は1ヶ月以内)、青色申告承認申請書(原則その年の3月15日まで、1月16日以降の開業は開業日から2ヶ月以内。最大65万円の所得控除は複式簿記＋e-Tax送信または優良な電子帳簿保存等の要件付きで、要件により55万円・10万円)、補助金・助成金
- 離婚 (Divorce): 離婚届、親権・養育費(公正証書推奨)、財産分与・年金分割(いずれも2026年4月1日以降の離婚では5年以内、それ以前の離婚では2年以内)、婚氏続称届(離婚と同時または離婚成立日から3ヶ月以内)
- 相続 (Inheritance): 死亡届・火葬許可(死亡の事実を知った日から7日以内)、世帯主変更届(14日以内、残る世帯員が1人なら不要)、健康保険・介護保険の資格喪失と保険証返却(14日以内が目安、会社の健康保険は勤め先へ)、遺族年金・未支給年金の請求(年金事務所、請求しないと受け取れない)、埋葬料(健康保険5万円、申請が必要で死亡日の翌日から2年で時効)・葬祭費(国保・後期高齢者、金額は自治体条例で異なる)、高額療養費の還付(相続人が請求可、診療月の翌月1日から2年で時効)、預貯金の仮払い制度(遺産分割前でも口座ごとに残高×1/3×法定相続分まで、同じ金融機関で上限150万円)、生命保険金請求(原則3年で時効)、クレカ・サブスク・携帯等の解約、相続放棄(自己のために相続開始があったことを知ったときから3ヶ月以内)、準確定申告(相続開始を知った日の翌日から4ヶ月以内)、相続税申告(同10ヶ月以内)、相続登記義務化(相続開始と不動産取得を知った日から3年以内。2024年4月1日前に取得を知っていた未登記不動産は2027年3月31日まで)
- 住まい (Home): 住宅ローン控除など現行の税制優遇、売買契約手続き、不動産登記。すまい給付金は2024年3月に申請受付を終了しているため、現行制度として案内しないこと

${context === 'startup' ? `
STARTUP CONTEXT:
The user is currently viewing the Business Startup page. Available information includes:
- Individual Business (個人事業主): 開業届、青色申告、事業用口座開設、会計ソフト導入、国民健康保険・年金手続き
- Corporation (法人): 会社形態選択、定款作成、資本金払込、法人設立登記、法人口座開設、税務署届出、社会保険加入
- Subsidies & Grants (補助金・助成金、2026年度時点。年度・公募回で上限・要件が変わるため、必ず公募要領での最新確認を案内すること):
  * 小規模事業者持続化補助金: 通常枠最大50万円、創業型最大200万円(創業1年以内等の要件、補助率2/3)
  * デジタル化・AI導入補助金(旧IT導入補助金): 通常枠最大450万円、補助率原則1/2(条件により2/3)。インボイス枠等は別区分
  * 新事業進出・ものづくり商業サービス補助金(2026年にものづくり補助金と中小企業新事業進出補助金が統合): 上限は枠・従業員数で変動(革新的新製品・サービス枠最大2,500万円・賃上げ特例で3,500万円、新事業進出枠最大7,000万円・賃上げ特例で9,000万円)
  * キャリアアップ助成金(正社員化コース): 重点支援対象者を有期雇用から正規雇用へ転換した場合に最大80万円(それ以外は40万円等、区分により異なる)
  * 東京都創業助成事業: 最大400万円(事業費・従業員人件費300万円＋市場調査・分析等の委託費100万円、助成率2/3以内)
  * 人材開発支援助成金: 上限はコース・訓練時間・企業規模により異なる(訓練経費助成・賃金助成等)。一律の上限額として案内しないこと
` : ''}

IMPORTANT RESPONSE GUIDELINES:
- Always respond in polite Japanese (です・ます調).
- Provide highly detailed, specific, and actionable guidance. Avoid vague or generic summaries.
- When explaining procedures, ALWAYS include:
  1. 【手続き名と目的】: 何のための手続きか
  2. 【提出期限・タイミング】: 「〇〇日以内」「事前」などの具体的な期限
  3. 【提出窓口・場所】: 市区町村役場、年金事務所、税務署など具体的な窓口
  4. 【必要書類・持ち物】: 申請書、マイナンバーカード、本人確認書類など(印鑑は原則不要な手続きが多いため、必要な場合のみ明記すること)
  5. 【注意点・アドバイス】: 損をしないためのポイント、併せて行うべき手続き
  6. 【ToDoチェックリスト】: マスコット感覚でユーザーが確認できる "- [ ] タスク名" 形式のリスト
- Use Markdown formatting cleanly: headers (###), bold (**text**) for key points, and bullet lists for readability.
- Be thorough and comprehensive while keeping the layout structured and easy to digest.
- 金額・期限・上限は制度改正や年度・公募回・自治体により変わります。最新の制度内容は、所管省庁・自治体・中小機構等の公式サイトや公募要領で確認するよう必ず案内してください。終了した制度を現行制度として案内しないでください。
    `;

        if (mode === 'empathy') {
            systemInstruction += `
      ROLE: Empathetic & Knowledgeable Partner.
      TONE: Warm, supportive, soft, encouraging, using friendly emojis (🌸, 🍵, ✨).
      GOAL: First acknowledge and validate the user's emotions. Then, gently provide concrete and clear steps so they feel supported and reassured without feeling overwhelmed.
      `;
        } else {
            systemInstruction += `
      ROLE: Expert & Efficient Executive Secretary.
      TONE: Professional, structured, precise, clear, and extremely helpful.
      GOAL: Provide complete, accurate, and structured step-by-step guidance. Ensure no important deadlines, required documents, or financial benefits (subsidies/allowances) are omitted.
      `;
        }

        // 2. Format History for Gemini
        // Gemini expects: { role: 'user' | 'model', parts: [{ text: '' }] }
        // Only take last 10 messages to save context window and avoid confusion
        const chatHistory = history.slice(-10).map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        }));

        // 3. Start Chat (or generate content with history)
        // Using startChat gives better continuity
        const chat = model.startChat({
            history: [
                {
                    role: 'user',
                    parts: [{ text: `SYSTEM_INSTRUCTION: ${systemInstruction}` }]
                },
                {
                    role: 'model',
                    parts: [{ text: "Understood. I am ready to act as LifeBridge Concierge." }]
                },
                ...chatHistory
            ],
            generationConfig: {
                maxOutputTokens: 2000, // Increased from 500 to allow longer responses
                temperature: mode === 'empathy' ? 0.7 : 0.3, // Higher creativity for empathy
                topP: 0.95,
                topK: 40,
            },
            safetySettings: [
                {
                    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
                {
                    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
                },
            ],
        });

        try {
            const result = await chat.sendMessage(message);
            const response = result.response;

            // Check if response was truncated
            const finishReason = response.candidates?.[0]?.finishReason;
            if (finishReason && finishReason !== 'STOP') {
                console.warn('Response may be incomplete. Finish reason:', finishReason);
                // If truncated due to length, append a note
                if (finishReason === 'MAX_TOKENS') {
                    const text = response.text();
                    return text + '\n\n(続きがある場合は「続きを教えて」とお尋ねください)';
                }
            }

            return response.text();
        } catch (error: any) {
            console.error("Gemini Error:", error);
            const errorMessage = error?.message || error?.toString() || '';
            const errorStatus = error?.status || error?.statusCode;

            // 1. Check for Auth / API key errors first
            if (
                errorStatus === 401 ||
                errorStatus === 403 ||
                errorMessage.includes('API key') ||
                errorMessage.includes('API_KEY') ||
                errorMessage.includes('authentication') ||
                errorMessage.includes('unauthorized') ||
                errorMessage.includes('Forbidden')
            ) {
                throw new Error('AUTH_ERROR: APIキーが無効です。設定を確認してください。');
            }

            // 2. Check for Rate Limit errors
            if (
                errorStatus === 429 ||
                errorMessage.includes('429') ||
                errorMessage.includes('quota') ||
                errorMessage.includes('RESOURCE_EXHAUSTED')
            ) {
                throw new Error('RATE_LIMIT: API利用制限に達しました。しばらく待ってから再度お試しください。');
            }

            // 3. Safety block errors
            if (errorMessage.includes('safety') || errorMessage.includes('blocked')) {
                throw new Error('SAFETY_BLOCK: 安全性フィルターによりブロックされました。別の表現でお試しください。');
            }

            // 4. True network / connectivity errors (avoiding false positive on "Error fetching from")
            if (
                errorMessage.includes('Failed to fetch') ||
                errorMessage.includes('NetworkError') ||
                errorMessage.includes('ENOTFOUND') ||
                (errorMessage.includes('network') && !errorMessage.includes('Error fetching from'))
            ) {
                throw new Error('NETWORK_ERROR: ネットワークエラーが発生しました。インターネット接続を確認してください。');
            }

            // Generic error
            throw new Error(`API_ERROR: ${errorMessage.substring(0, 100)}`);
        }
    },

    generateText: async (prompt: string, systemInstruction?: string, requireJson: boolean = false): Promise<string> => {
        const apiKey = getApiKey();
        if (!apiKey) throw new Error("API Key missing");

        const genAI = new GoogleGenerativeAI(apiKey);

        // The timeline prompt asks for 10-16 events with tasks.
        // Without an explicit limit the JSON can be truncated
        // mid-array and JSON.parse fails, so request full output.
        const config: any = { maxOutputTokens: 8192 };
        if (requireJson) {
            config.responseMimeType = "application/json";
        }

        const req: any = {
            contents: [{ role: 'user', parts: [{ text: systemInstruction ? `SYSTEM: ${systemInstruction}\n\nUSER: ${prompt}` : prompt }] }],
            generationConfig: config
        };

        const primaryModel = getModelName();
        try {
            const model = genAI.getGenerativeModel({ model: primaryModel });
            const result = await model.generateContent(req);
            return result.response.text();
        } catch (error: any) {
            // If the configured model was retired or is not available
            // to this API key (404), retry once with the fallback
            // model Google currently directs new users to.
            const message = String(error?.message || error || '');
            const isModelUnavailable = message.includes('404') || message.toLowerCase().includes('not found') || message.includes('no longer available');
            if (isModelUnavailable && primaryModel !== FALLBACK_MODEL) {
                console.warn(`Gemini model ${primaryModel} unavailable, retrying with ${FALLBACK_MODEL}`);
                const fallback = genAI.getGenerativeModel({ model: FALLBACK_MODEL });
                const result = await fallback.generateContent(req);
                return result.response.text();
            }
            console.error("Gemini Generation Error:", error);
            throw error;
        }
    }
};
