import { useNavigate } from 'react-router-dom';

interface AuthTabsProps {
  /** 現在表示しているページ */
  active: 'login' | 'signup';
  /** 入力中のメールアドレス（タブ切替先へ引き継ぐ） */
  email?: string;
}

/**
 * ログイン／新規登録の切替タブ。
 * アプリのボタン仕様 3c「下線タブ（コンテンツの切替）」形式:
 * タブは隙間なく繋がり全体で1本の下線を共有し、選択中は深緑文字＋深緑下線。
 * どちらのページからでもワンタップで切り替えられ、入力中のメールアドレスを引き継ぐ。
 */
export function AuthTabs({ active, email }: AuthTabsProps) {
  const navigate = useNavigate();

  const tabs = [
    { key: 'login' as const, label: 'ログイン', path: '/login' },
    { key: 'signup' as const, label: '新規登録', path: '/signup' },
  ];

  return (
    <div className="flex border-b border-[#d7e2c7]" role="tablist" aria-label="ログインと新規登録の切り替え">
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => {
              if (!isActive) {
                navigate(tab.path, { state: email ? { email } : undefined });
              }
            }}
            className={`relative flex-1 h-11 px-2 py-0 rounded-none border-b-[2.5px] -mb-px text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap transition-colors ${
              isActive
                ? 'border-[#08482d] text-[#08482d] cursor-default'
                : 'border-transparent text-[#8a9186] hover:text-[#101410] cursor-pointer'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
