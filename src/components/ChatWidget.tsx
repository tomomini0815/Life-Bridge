import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, X, Send, Bot, Sparkles, ChevronRight, Minus, Heart, Baby, Briefcase, Rocket, Truck, HandHeart, Home, RotateCcw, HeartCrack, GraduationCap, Wallet, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { AiConciergeService, AiMessage, UserContext } from '@/services/AiConciergeService';
import { GeminiService } from '@/services/GeminiService';
import { chatService } from '@/services/ChatService';
import { subscriptionService } from '@/services/SubscriptionService';
import { useAuth } from '@/contexts/AuthContext';


// Guest chat limit (1 message) must survive reloads, so the count is
// persisted instead of living only in component state.
const GUEST_CHAT_MESSAGE_COUNT_KEY = 'lifebridge_guest_chat_message_count';

interface ChatWidgetProps {
  currentContext?: UserContext;
  onSelectEvent?: (eventId: string | null) => void;
  externalIsOpen?: boolean;
  openTrigger?: number;
}

export function ChatWidget({ currentContext = 'general', onSelectEvent, externalIsOpen, openTrigger }: ChatWidgetProps) {
  const { user, isGuest } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  // Sync with external open state if provided
  useEffect(() => {
    if (externalIsOpen !== undefined) {
      setIsOpen(externalIsOpen);
      if (externalIsOpen) {
        setIsMinimized(false);
      }
    }
  }, [externalIsOpen, openTrigger]);

  const [messages, setMessages] = useState<AiMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      content: 'こんにちは！LifeBridgeコンシェルジュです。\nどのようなライフイベントについてお手伝いしましょうか？',
      timestamp: new Date(),
      actions: ['結婚の手続き', '出産・給付金', '転職・退職', '引越し手続き', '介護・福祉', 'その他'],
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [isEmpathyMode, setIsEmpathyMode] = useState(false);
  const [userMessageCount, setUserMessageCount] = useState<number>(() => {
    try {
      const stored = Number(localStorage.getItem(GUEST_CHAT_MESSAGE_COUNT_KEY));
      return Number.isFinite(stored) && stored > 0 ? stored : 0;
    } catch {
      return 0;
    }
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Persist the guest message count so reloading does not reset the limit.
  // Only write while guest, so a logged-in session never clears it.
  useEffect(() => {
    if (!isGuest) return;
    try {
      localStorage.setItem(GUEST_CHAT_MESSAGE_COUNT_KEY, String(userMessageCount));
    } catch {
      // Storage unavailable (private mode etc.): limit still applies in-session.
    }
  }, [isGuest, userMessageCount]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      if (input) {
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
      }
    }
  }, [input]);

  // Proactive Messaging Trigger
  useEffect(() => {
    // Reset conversation when context changes significantly (optional), 
    // for now we just try to trigger a suggestion if the user switches context
    const suggestion = AiConciergeService.getProactiveSuggestion(currentContext);
    if (suggestion) {
      // Small delay to simulate "noticing"
      const timer = setTimeout(() => {
        setMessages(prev => {
          // Avoid duplicate triggers
          if (prev.some(m => m.id === suggestion.id)) return prev;
          return [...prev, suggestion];
        });
        if (!isOpen) {
          setHasUnread(true);
        }
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [currentContext, isOpen]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, isOpen]);

  // Context-specific actions mapping (moved outside useEffect for clarity and reuse)
  const contextActions: Record<string, string[]> = {
    marriage: ['婚姻届の書き方', '必要な公的書類', '氏名変更の手続き', '会社への報告', 'その他'],
    divorce: ['離婚届の準備', '財産分与について', '年金分割の方法', '養育費の相場', 'その他'],
    birth: ['出生届の提出', '児童手当の申請', '出産育児一時金', '健康保険の加入', 'その他'],
    exam: ['志望校の選び方', '学習計画を立てる', '費用を試算', '出願スケジュール', 'その他'],
    job: ['失業保険の手続き', '健康保険の切り替え', '年金の切り替え', '確定申告について', 'その他'],
    moving: ['転出・転入届', 'ライフライン手続き', '郵便物の転送', '粗大ゴミの処分', 'その他'],
    startup: ['開業届の提出', '青色申告承認申請', '法人口座開設', '社会保険の加入', 'その他'],
    care: ['介護保険の申請', 'ケアマネージャー', '介護サービスの種類', '費用について', 'その他'],
    finance: ['家計の整理方法', '保険の見直し', 'NISA・iDeCo', '確定申告', 'その他'],
    inheritance: ['相続の流れ', '必要書類一覧', '相続税の計算', '遺産分割について', 'その他'],
    homePurchase: ['購入の手続き', '売却の手続き', '住宅ローン相談', '税制優遇について', 'その他'],
    subscription: ['契約一覧', '今月の支払い確認', '不要な契約の解約', '固定費の見直し', 'その他'],
    simulator: ['給付金を計算する', '受給条件の確認', '申請期限リスト', 'その他'],
    memo: ['新しいメモを作成', 'メモの整理', 'カテゴリ分け', 'その他'],
    settings: ['通知設定の変更', 'テーマの変更', 'アカウント設定', 'その他'],
    general: ['LifeBridgeの使い方', 'ライフイベント選択', 'よくある質問', 'その他']
  };

  // Reset chat when context changes
  useEffect(() => {
    const greetingText = AiConciergeService.getGreetingMessage(currentContext);

    // Auto-open if a context is selected (only for guest users)
    if (currentContext !== 'general' && !user) {
      setIsOpen(true);
      setIsMinimized(false);
    }

    const actions = contextActions[currentContext] || contextActions.general;

    // If user is logged in, load history, otherwise show greeting.
    // Demo (guest) has no server history, so it gets the greeting.
    if (user && !isGuest) {
      chatService.setUser(user.id);
      chatService.loadMessages().then(history => {
        if (history.length > 0) {
          // Add context-specific actions to the last message if it's from assistant
          const updatedHistory = [...history];
          let lastAssistantIndex = -1;
          for (let i = updatedHistory.length - 1; i >= 0; i--) {
            if (updatedHistory[i].role === 'assistant') {
              lastAssistantIndex = i;
              break;
            }
          }

          if (lastAssistantIndex !== -1) {
            updatedHistory[lastAssistantIndex] = {
              ...updatedHistory[lastAssistantIndex],
              actions: actions
            };
          }
          setMessages(updatedHistory);
        } else {
          setMessages([{
            id: `init-${Date.now()}`,
            role: 'assistant',
            content: greetingText,
            timestamp: new Date(),
            actions: actions,
          }]);
        }
      });
    } else {
      setMessages([{
        id: `init-${Date.now()}`,
        role: 'assistant',
        content: greetingText,
        timestamp: new Date(),
        actions: actions,
      }]);
    }

    // Optional: Don't force open, but maybe show indicator if needed
    // setHasUnread(true); // Maybe too intrusive
  }, [currentContext, user, isGuest]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: AiMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Enforce guest limit
    if (isGuest && userMessageCount >= 1) {
      const limitMsg: AiMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: AiConciergeService.getGuestLimitResponse(isEmpathyMode ? 'empathy' : 'normal'),
        timestamp: new Date(),
        actions: ['ログインする', '無料で使い始める']
      };
      setMessages(prev => [...prev, limitMsg]);
      setIsTyping(false);
      return;
    }

    try {
      if (isContractListRequest(userMsg.content)) {
        const msg = await buildContractListMessage();
        setMessages(prev => [...prev, msg]);
        if (user && !isGuest) chatService.saveMessage(msg);
        if (isGuest) setUserMessageCount(prev => prev + 1);
        return;
      }
      let responseContent = '';
      const mode = isEmpathyMode ? 'empathy' : 'normal';

      // Try Gemini first if enabled
        if (!isGuest && GeminiService.isEnabled()) {
          try {
            responseContent = await GeminiService.sendMessage(
              userMsg.content,
              messages,
              currentContext,
              mode
            );
          } catch (err: any) {
            const errorMsg = err?.message || '';
            console.warn("Gemini error (falling back to rule-based AI):", errorMsg);
            // Fallback to rule-based concierge
            responseContent = '';
          }
        }

      // Use Gemini response or fallback to rule-based
      if (responseContent) {
        const geminiMsg: AiMessage = {
          id: Date.now().toString(),
          role: 'assistant',
          content: responseContent,
          timestamp: new Date(),
          actions: []
        };
        setMessages(prev => [...prev, geminiMsg]);
        if (user && !isGuest) chatService.saveMessage(geminiMsg);
      } else {
        // Fallback to Rule-Based AI Concierge
        const response = await AiConciergeService.processMessage(
          userMsg.content,
          currentContext,
          mode,
          [...messages, userMsg]
        );
        if (!isGuest) {
          // Gemini was unavailable (error/disabled): say so instead of
          // silently presenting the guide answer as an AI answer.
          response.content = `※AI回答を利用できないため、ガイド回答を表示しています。\n\n${response.content}`;
        }
        setMessages(prev => [...prev, response]);
        if (user && !isGuest) chatService.saveMessage(response);
      }

      if (isGuest) {
        setUserMessageCount(prev => prev + 1);
      }
    } catch (e: any) {
      console.error('Chat error:', e);
      const errorMessage = e?.message || '';

      // Show specific error message or generic fallback
      const fallbackMsg: AiMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: errorMessage || 'ご質問ありがとうございます。具体的にどのようなことをお知りになりたいですか？',
        timestamp: new Date(),
        actions: errorMessage.includes('制限') ? [] : ['手続きの流れ', '必要書類', '期限について', '給付金について']
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearHistory = async () => {
    if (!user || isGuest) return;

    const confirmed = window.confirm('会話履歴をクリアしますか？この操作は取り消せません。');
    if (!confirmed) return;

    const success = await chatService.clearMessages();
    if (success) {
      // Reset to initial greeting
      const greetingText = AiConciergeService.getGreetingMessage(currentContext);
      // Context-specific actions mapping (Must match the one in useEffect, ideally refactor to constant)
      const contextActions: Record<string, string[]> = {
        marriage: ['婚姻届の書き方', '必要な公的書類', '氏名変更の手続き', '会社への報告'],
        birth: ['出生届の提出', '児童手当の申請', '出産育児一時金', '健康保険の加入'],
        job: ['失業保険の手続き', '健康保険の切り替え', '年金の切り替え', '確定申告について'],
        moving: ['転出・転入届', 'ライフライン手続き', '郵便物の転送', '粗大ゴミの処分'],
        startup: ['開業届の提出', '青色申告承認申請', '法人口座開設', '社会保険の加入'],
        care: ['介護保険の申請', 'ケアマネージャー', '介護サービスの種類', '費用について'],
        subscription: ['契約一覧', '今月の支払い確認', '不要な契約の解約', '固定費の見直し'],
        simulator: ['給付金を計算する', '受給条件の確認', '申請期限リスト'],
        memo: ['新しいメモを作成', 'メモの整理', 'カテゴリ分け'],
        settings: ['通知設定の変更', 'テーマの変更', 'アカウント設定'],
        general: ['LifeBridgeの使い方', 'ライフイベント選択', 'よくある質問']
      };

      // Determine default actions based on context
      const actions = contextActions[currentContext] || contextActions.general;

      setMessages([{
        id: `init-${Date.now()}`,
        role: 'assistant',
        content: greetingText,
        timestamp: new Date(),
        actions: actions,
      }]);

      import('sonner').then(({ toast }) => {
        toast.success('会話履歴をクリアしました');
      });
    } else {
      import('sonner').then(({ toast }) => {
        toast.error('履歴のクリアに失敗しました');
      });
    }
  };


  // 契約一覧: answer from the real subscription data instead of
  // sending the label to the AI, which has no access to it and
  // replied without any list.
  const buildContractListMessage = async (): Promise<AiMessage> => {
    if (user) {
      await subscriptionService.setUser(user.id);
    }
    const subs = [...subscriptionService.getSubscriptions()].sort((a, b) =>
      (a.nextPaymentDate || '').localeCompare(b.nextPaymentDate || '')
    );
    if (subs.length === 0) {
      return {
        id: Date.now().toString(),
        role: 'assistant',
        content:
          '登録済みの契約はまだありません。\nサブスク管理ページの「追加」から登録すると、ここに一覧が表示されます。',
        timestamp: new Date(),
        actions: ['今月の支払い確認', '固定費の見直し'],
      };
    }
    const fmtDate = (iso: string) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime())
        ? ''
        : `次回${d.getMonth() + 1}月${d.getDate()}日`;
    };
    const lines = subs.map((sub) => {
      const symbol = sub.currency === 'USD' ? '$' : '¥';
      const cycle = sub.billingCycle === 'yearly' ? '年' : '月';
      return `・${sub.name}：${symbol}${sub.amount.toLocaleString()}/${cycle}（${fmtDate(sub.nextPaymentDate)}）`;
    });
    const monthlyTotal = subs.reduce(
      (sum, sub) =>
        sum + (sub.billingCycle === 'yearly' ? sub.amount / 12 : sub.amount),
      0
    );
    return {
      id: Date.now().toString(),
      role: 'assistant',
      content: `登録済みの契約は${subs.length}件です。\n${lines.join('\n')}\n月額換算の合計は約¥${Math.round(monthlyTotal).toLocaleString()}です。`,
      timestamp: new Date(),
      actions: ['今月の支払い確認', '不要な契約の解約', '固定費の見直し'],
    };
  };

  const isContractListRequest = (text: string) =>
    /契約(一覧|リスト)/.test(text);

  const handleActionClick = (action: string) => {
    // Handle navigation actions
    if (action === 'ログインする' || action === 'ログインして相談する') {
      navigate('/login');
      return;
    }
    if (action === '無料で使い始める' || action === '無料で登録する') {
      navigate('/signup');
      return;
    }

    // Handle "Other" action
    if (action === 'その他') {
      const secondaryContextActions: Record<string, string[]> = {
        marriage: ['新居探し', '結婚指輪', 'ハネムーン', '扶養の手続き', '結婚式場選び'],
        birth: ['命名', 'お宮参り', '内祝い', '学資保険', '保育園探し'],
        job: ['履歴書の書き方', '面接対策', 'スキルアップ支援', '退職願の書き方'],
        moving: ['近隣への挨拶', '運転免許証の住所変更', '火災保険', 'ダンボール手配', '荷造りリスト'],
        startup: ['資金調達', '事業計画書', '税理士探し', 'オフィス選び', '名刺作成'],
        care: ['施設探し', '成年後見制度', '実家の片付け', '遺言書作成'],
        homePurchase: ['火災保険の検討', '引越し業者選び', 'リフォーム相談', '固定資産税の軽減措置', '住宅ローン控除'],
        subscription: ['無料体験の解約忘れ', '家族プランの検討', '年間契約のほうがお得？'],
        simulator: ['扶養控除', '医療費控除', 'iDeCo', 'NISA'],
        memo: ['共有設定', 'バックアップ', '検索'],
        settings: ['プライバシー設定', '言語設定', 'ログアウト'],
        general: ['お問い合わせ', '利用規約', '運営会社']
      };

      const otherActions = secondaryContextActions[currentContext] || secondaryContextActions.general;

      const aiMsg: AiMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: '他にはこのような項目があります。',
        timestamp: new Date(),
        actions: otherActions
      };
      setMessages(prev => [...prev, aiMsg]);
      return;
    }

    if (isContractListRequest(action)) {
      const userMsg: AiMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: action,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, userMsg]);
      setIsTyping(true);
      buildContractListMessage()
        .then((msg) => {
          setMessages(prev => [...prev, msg]);
          if (user && !isGuest) chatService.saveMessage(msg);
        })
        .finally(() => setIsTyping(false));
      return;
    }

    const userMsg: AiMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: action,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Enforce guest limit for actions as well
    if (isGuest && userMessageCount >= 1) {
      const limitMsg: AiMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: AiConciergeService.getGuestLimitResponse(isEmpathyMode ? 'empathy' : 'normal'),
        timestamp: new Date(),
        actions: ['ログインする', '無料で使い始める']
      };
      setMessages(prev => [...prev, limitMsg]);
      setIsTyping(false);
      return;
    }

    (async () => {
      try {
        let responseContent = '';
        const mode = isEmpathyMode ? 'empathy' : 'normal';

        if (!isGuest && GeminiService.isEnabled()) {
          try {
            responseContent = await GeminiService.sendMessage(action, messages, currentContext, mode);
          } catch (err: any) {
            const errorMsg = err?.message || '';
            console.warn("Gemini error for action (falling back to rule-based AI):", errorMsg);
            responseContent = '';
          }
        }

        if (responseContent) {
          const aiMsg: AiMessage = {
            id: Date.now().toString(),
            role: 'assistant',
            content: responseContent,
            timestamp: new Date(),
            actions: []
          };
          setMessages(prev => [...prev, aiMsg]);
          if (user && !isGuest) chatService.saveMessage(aiMsg);
        } else {
          const res = await AiConciergeService.processMessage(
            action,
            currentContext,
            mode,
            [...messages, userMsg]
          );
          if (!isGuest) {
            res.content = `※AI回答を利用できないため、ガイド回答を表示しています。\n\n${res.content}`;
          }
          setMessages(prev => [...prev, res]);
          if (user && !isGuest) chatService.saveMessage(res);
        }

        if (isGuest) {
          setUserMessageCount(prev => prev + 1);
        }
      } catch (e: any) {
        console.error('Action error:', e);
        const errorMessage = e?.message || '';
        const fallbackMsg: AiMessage = {
          id: Date.now().toString(),
          role: 'assistant',
          content: errorMessage || `${action}についてですね。具体的にどのようなことをお知りになりたいですか？`,
          timestamp: new Date(),
          actions: errorMessage.includes('制限') ? [] : ['手続きの流れ', '必要書類', '期限について']
        };
        setMessages(prev => [...prev, fallbackMsg]);
      }
      finally { setIsTyping(false); }
    })();
  };

  return (
    <>
      {/* Chat button */}
      <div className={cn(
        "fixed z-50 transition-all duration-300",
        isMinimized ? "bottom-6 right-4 md:right-6" : "bottom-6 right-4 md:right-6"
      )}>
        {hasUnread && !isOpen && !isMinimized && (
          <div className="absolute -top-2 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white animate-pulse" />
        )}

        <div className="relative">
          {!isMinimized && !isOpen && (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                setIsMinimized(true);
              }}
              size="icon"
              className="absolute -top-1 -left-1 z-50 h-6 w-6 rounded-full bg-slate-500 hover:bg-slate-600 text-white shadow-md border border-white"
            >
              <Minus className="w-3 h-3" />
            </Button>
          )}

          <button
            onClick={() => {
              if (isMinimized) {
                setIsMinimized(false);
                setIsOpen(true);
              } else {
                setIsOpen(!isOpen);
              }
              setHasUnread(false);
            }}
            className={cn(
              "rounded-full",
              "bg-[#08482d] hover:bg-[#0c5c3a] shadow-lg shadow-[#08482d]/25 text-[#f5f8ef]",
              "flex items-center justify-center relative overflow-hidden group",
              "transition-all duration-300 hover:scale-110",
              isOpen && "rotate-90 scale-0 opacity-0",
              isMinimized ? "w-10 h-10" : "w-14 h-14"
            )}
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            <MessageCircle className={cn("transition-all", isMinimized ? "w-5 h-5" : "w-7 h-7")} />
          </button>
        </div>
      </div>

      {/* Chat window */}
      <div
        className={cn(
          "fixed bottom-4 right-4 left-4 md:left-auto md:bottom-6 md:right-6 md:w-[380px] h-[600px] max-h-[80vh]",
          "bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md rounded-3xl shadow-2xl border border-border/50",
          "flex flex-col overflow-hidden",
          "transition-all duration-300 cubic-bezier(0.16, 1, 0.3, 1) z-50 origin-bottom-right",
          isOpen ? "scale-100 opacity-100 translate-y-0" : "scale-90 opacity-0 translate-y-10 pointer-events-none"
        )}
      >
        {/* Header */}
        <div className={cn(
          "p-4 flex items-center justify-between shadow-md relative z-10 transition-colors duration-500",
          isEmpathyMode
            ? "bg-[#7a4b47]"
            : "bg-[#08482d]"
        )}>
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center border border-white/30 backdrop-blur-sm">
                {isEmpathyMode ? <Sparkles className="w-5 h-5 text-white" /> : <Bot className="w-6 h-6 text-white" />}
              </div>
              <div className={cn("absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white", isEmpathyMode ? "bg-pink-400" : "bg-green-400")} />
            </div>
            <div className="text-white">
              <h3 className="font-bold text-base leading-tight">AIコンシェルジュ</h3>
              <div 
                onClick={() => setIsEmpathyMode(!isEmpathyMode)}
                className="flex items-center gap-2 mt-1 px-1.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 transition-all cursor-pointer group border border-white/10 hover:border-white/20 shadow-inner w-fit"
              >
                <div className={cn(
                  "relative w-7 h-4 rounded-full transition-all duration-500 flex items-center p-0.5",
                  isEmpathyMode ? "bg-[#f2dedb]" : "bg-[#dae7c7]"
                )}>
                  <div className={cn(
                    "w-3 h-3 bg-white rounded-full shadow-md transition-all duration-500 cubic-bezier(0.34, 1.56, 0.64, 1)",
                    isEmpathyMode ? "translate-x-3" : "translate-x-0"
                  )} />
                </div>
                <span className="text-[10px] font-bold text-white/90 tracking-tight transition-colors">
                  {isEmpathyMode ? '寄り添いモード' : '通常モード'}
                </span>
                <ChevronRight className={cn(
                  "w-2.5 h-2.5 text-white/40 group-hover:text-white/70 transition-transform",
                  isEmpathyMode ? "rotate-180" : ""
                )} />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {user && !isGuest && (
              <button
                onClick={handleClearHistory}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors text-white"
                title="新しい会話を始める"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Guest answers are rule-based guide replies, not AI: say so. */}
        {isGuest && (
          <div className="px-4 py-1.5 bg-[#dae7c7] text-[#08482d] text-[11px] leading-snug text-center">
            ガイド回答（ログインするとAIに相談できます）
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-slate-50/50 dark:bg-black/20 scroll-smooth">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex flex-col gap-1 max-w-[92%]",
                message.role === 'assistant' ? "self-start items-start" : "self-end items-end"
              )}
            >
              {/* Avatar for Bot */}
              {message.role === 'assistant' && (
                <span className="text-[10px] text-muted-foreground">{isGuest ? 'ガイド' : 'AI Assistant'}</span>
              )}

              <div
                className={cn(
                  "px-4 py-3 shadow-sm relative text-sm leading-relaxed group/message",
                  message.role === 'assistant'
                    ? "bg-white dark:bg-zinc-800 rounded-2xl rounded-tl-sm border border-border/50 text-foreground"
                    : cn(
                      "text-white rounded-2xl rounded-tr-sm transition-colors duration-500",
                      isEmpathyMode
                        ? "bg-[#7a4b47]"
                        : "bg-[#08482d]"
                    )
                )}
              >
                <div className="whitespace-pre-line text-xs leading-relaxed">
                  {message.role === 'assistant' ? (
                    <div className="flex flex-col items-start w-full">
                      {message.content.split('\n').map((line, i) => {
                        // Check for list items (supports -, *, 1., and [ ])
                        const isList = /^[ \t]*([-*]|\d+\.|\[[ x]?\])[ \t]+/.test(line);

                        if (isList) {
                          // Extract content after the marker
                          const content = line.replace(/^[ \t]*([-*]|\d+\.|\[[ x]?\])[ \t]+/, '');
                          // Check if it was already marked as completed in markdown
                          const isChecked = /^[ \t]*\[x\]/.test(line);
                          const itemId = `msg-${message.id}-item-${i}`;

                          return (
                            <div key={i} className="flex items-start gap-2 my-1.5 group/item">
                              <div className="mt-0.5 shrink-0">
                                <Checkbox
                                  id={itemId}
                                  defaultChecked={isChecked}
                                  className="border-[#d7e2c7] data-[state=checked]:bg-[#08482d] data-[state=checked]:border-[#08482d]"
                                />
                              </div>
                              <label
                                htmlFor={itemId}
                                className="cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70 select-text"
                              >
                                {content}
                              </label>
                            </div>
                          );
                        }
                        return <div key={i} className="w-full text-left">{line || <br />}</div>;
                      })}
                    </div>
                  ) : (
                    message.content
                  )}
                </div>

                {/* Action buttons for AI messages */}
                {message.role === 'assistant' && (
                  <div className="flex gap-1 mt-2 pt-2 border-t border-border/30">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard.writeText(message.content);
                        import('sonner').then(({ toast }) => {
                          toast.success('コピーしました', {
                            description: 'メッセージをクリップボードにコピーしました',
                          });
                        });
                      }}
                      className="text-xs px-2 py-1 rounded-md hover:bg-muted transition-colors flex items-center gap-1"
                      title="コピー"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                      コピー
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        // Import memoService dynamically to avoid circular deps
                        import('@/services/MemoService').then(async ({ memoService }) => {
                          if (user) {
                            await memoService.setUser(user.id);
                          }

                          const result = await memoService.createMemoFromChat(message.content);

                          import('sonner').then(({ toast }) => {
                            if (result) {
                              toast.success('メモに保存しました', {
                                description: 'メモ帳から確認できます',
                              });
                            } else {
                              toast.error('保存に失敗しました', {
                                description: 'ログイン状態を確認してください',
                              });
                            }
                          });
                        });
                      }}
                      className="text-xs px-2 py-1 rounded-md hover:bg-muted transition-colors flex items-center gap-1"
                      title="メモに保存"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      メモ保存
                    </button>
                  </div>
                )}
              </div>

              {/* Suggested Actions (Bot only) */}
              {message.role === 'assistant' && message.actions && message.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-1 justify-start">
                  {message.actions.map((action, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleActionClick(action)}
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-full border transition-colors flex items-center gap-1 font-medium",
                        isEmpathyMode
                          ? "bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100"
                          : "bg-[#edf3e3] text-[#08482d] border-[#d7e2c7] hover:bg-[#dae7c7]"
                      )}
                    >
                      {action}
                      <ChevronRight className="w-3 h-3 opacity-60" />
                    </button>
                  ))}
                </div>
              )}

              {/* Timestamp */}
              <span className="text-[10px] text-muted-foreground/60 px-1">
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}

          {isTyping && (
            <div className="flex self-start max-w-[85%] items-end gap-2">
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center",
                isEmpathyMode ? "bg-[#f2dedb]" : "bg-[#dae7c7]"
              )}>
                {isEmpathyMode
                  ? <Sparkles className="w-4 h-4 text-rose-400" />
                  : <Bot className="w-4 h-4 text-[#08482d]" />
                }
              </div>
              <div className="bg-white dark:bg-zinc-800 px-4 py-3 rounded-2xl rounded-tl-sm border border-border/50 shadow-sm">
                <div className="flex gap-1.5 h-4 items-center">
                  <div className={cn("w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:-0.3s]", isEmpathyMode ? "bg-[#7a4b47]" : "bg-[#08482d]")} />
                  <div className={cn("w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:-0.15s]", isEmpathyMode ? "bg-[#7a4b47]/70" : "bg-[#08482d]/70")} />
                  <div className={cn("w-1.5 h-1.5 rounded-full animate-bounce", isEmpathyMode ? "bg-[#7a4b47]" : "bg-[#08482d]")} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Persistent Event Menu */}
        <div className="relative">
          <div
            className="px-4 py-2.5 bg-[#f5f8ef] dark:bg-zinc-900 border-t border-[#e4ecd8] dark:border-zinc-800 overflow-x-auto z-10 relative"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: '#d7e2c7 transparent'
            }}
          >
            <div className="flex gap-1.5 pb-0.5 flex-nowrap">
              {[
                { id: 'marriage', label: '結婚', icon: Heart },
                { id: 'divorce', label: '離婚', icon: HeartCrack },
                { id: 'birth', label: '出産', icon: Baby },
                { id: 'exam', label: '受験', icon: GraduationCap },
                { id: 'job', label: '転職', icon: Briefcase },
                { id: 'startup', label: '起業', icon: Rocket },
                { id: 'homePurchase', label: '家', icon: Home },
                { id: 'moving', label: '引越し', icon: Truck },
                { id: 'care', label: '介護', icon: HandHeart },
                { id: 'finance', label: '家計', icon: Wallet },
                { id: 'inheritance', label: '相続', icon: Scale },
              ].map((event) => {
                const isActive = currentContext === event.id;
                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelectEvent?.(event.id)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors flex-shrink-0",
                      isActive
                        ? isEmpathyMode
                          ? "bg-[#7a4b47] text-[#f5f8ef] border-[#7a4b47]"
                          : "bg-[#08482d] text-[#f5f8ef] border-[#08482d]"
                        : "bg-white dark:bg-zinc-800 text-[#5e5e61] dark:text-slate-300 border-[#d7e2c7] dark:border-zinc-700 hover:bg-[#edf3e3] hover:text-[#08482d]"
                    )}
                  >
                    <event.icon className="w-3.5 h-3.5" />
                    {event.label}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Gradient overlays to indicate scrollability */}
          <div className="absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-[#f5f8ef] to-transparent dark:from-zinc-900 pointer-events-none z-20" />
          <div className="absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-[#f5f8ef] to-transparent dark:from-zinc-900 pointer-events-none z-20" />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white dark:bg-zinc-900 border-t border-border/50 pt-2">
          <div className="flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="メッセージを入力..."
              rows={1}
              className="flex-1 px-4 py-3 rounded-xl bg-[#f5f8ef] dark:bg-zinc-800 text-foreground placeholder:text-muted-foreground text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-[#08482d]/25 transition-shadow resize-none overflow-y-auto min-h-[44px]"
            />
            <Button
              size="icon"
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className={cn(
                "h-11 w-11 shrink-0 rounded-xl hover:opacity-90 transition-all shadow-md",
                isEmpathyMode
                  ? "bg-[#7a4b47] hover:bg-[#663e3a] shadow-[#7a4b47]/20"
                  : "bg-[#08482d] hover:bg-[#0c5c3a] shadow-[#08482d]/20"
              )}
            >
              <Send className="w-5 h-5 text-white" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

