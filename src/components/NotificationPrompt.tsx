import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { toast } from 'sonner';
import { subscriptionService } from '@/services/SubscriptionService';
import { enableNotificationsOneTap } from '@/services/NotificationSetup';

// Contextual one-tap enable prompt for the dashboard home.
//
// Native apps ask for notification permission at the moment of
// value, in one tap — they never send the user to a settings
// page to start. This card appears only when there is something
// worth notifying about (subscriptions exist) and permission has
// never been asked ('default'). One tap runs the whole chain
// (permission → registration → sync → test). Dismissing snoozes
// for 7 days; if permission was denied we never show it again —
// recovery steps live in the reminder page, not as a nag here.

const SNOOZE_KEY = 'lifebridge_notification_prompt_snoozed_until';
const SNOOZE_DAYS = 7;

function isSnoozed(): boolean {
  try {
    const until = localStorage.getItem(SNOOZE_KEY);
    return !!until && new Date(until).getTime() > Date.now();
  } catch {
    return false;
  }
}

export function NotificationPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const evaluate = () => {
      setVisible(
        'Notification' in window &&
          Notification.permission === 'default' &&
          subscriptionService.getSubscriptions().length > 0 &&
          !isSnoozed()
      );
    };
    evaluate();
    window.addEventListener('subscriptionsChanged', evaluate);
    window.addEventListener('focus', evaluate);
    return () => {
      window.removeEventListener('subscriptionsChanged', evaluate);
      window.removeEventListener('focus', evaluate);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      const until = new Date();
      until.setDate(until.getDate() + SNOOZE_DAYS);
      localStorage.setItem(SNOOZE_KEY, until.toISOString());
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const enable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await enableNotificationsOneTap();
      if (result.permission === 'granted' && result.testShown) {
        toast.success('通知をONにしました。大切な期限を、この端末へお知らせします');
        setVisible(false);
      } else if (result.permission === 'granted') {
        toast.success('通知をONにしました。お知らせは右上のベルからも確認できます');
        setVisible(false);
      } else if (result.permission === 'denied') {
        toast.error('通知が許可されませんでした。後から「サブスク・リマインダー管理」で設定できます');
        setVisible(false);
      } else {
        toast.error('通知を設定できませんでした。後から「サブスク・リマインダー管理」で設定できます');
        setVisible(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="通知のおすすめ"
      className="relative rounded-[18px] bg-[#edf3e3] dark:bg-emerald-950/30 border border-[#b9d19b] dark:border-emerald-900/50 px-4 py-3.5 sm:px-5 animate-fade-in"
    >
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-full bg-[#08482d] flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5 text-[#f5f8ef]" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm sm:text-[15px] font-bold text-[#101410] dark:text-slate-100">
            <span className="whitespace-nowrap">大切な期限を、</span>
            <span className="whitespace-nowrap">見落とさないように</span>
            <span className="whitespace-nowrap">しませんか？</span>
          </p>
          <p className="text-xs sm:text-sm text-[#5e5e61] dark:text-slate-400 mt-0.5">
            <span className="whitespace-nowrap">サブスクの支払日や</span>
            <span className="whitespace-nowrap">手続きの期限を、</span>
            <span className="whitespace-nowrap">アプリを閉じていても</span>
            <span className="whitespace-nowrap">通知でお知らせします。</span>
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={enable}
              disabled={busy}
              className="btn-main !h-10 !px-5 !text-sm"
            >
              {busy ? '設定しています…' : '通知をONにする'}
            </button>
            <button
              type="button"
              onClick={dismiss}
              disabled={busy}
              className="btn-sub !h-10 !px-4 !text-sm"
            >
              あとで
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="閉じる"
          className="w-8 h-8 -mr-1.5 -mt-1 rounded-full hover:bg-[#dae7c7]/70 dark:hover:bg-slate-800 flex items-center justify-center text-[#5e5e61] dark:text-slate-400 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
