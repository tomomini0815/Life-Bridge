import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface DemoButtonProps {
  className?: string;
}

/**
 * LPからワンタップでデモログインしてダッシュボードへ遷移する副ボタン。
 * 既存のデモログイン（ログイン画面の「動作確認用デモログイン」）と同じ
 * signInAsGuest を使う。
 */
export const DemoButton: React.FC<DemoButtonProps> = ({ className }) => {
  const { signInAsGuest } = useAuth();
  const navigate = useNavigate();

  const handleClick = () => {
    signInAsGuest();
    navigate('/dashboard');
  };

  return (
    <button type="button" className={className} onClick={handleClick}>
      登録なしでデモを試す
    </button>
  );
};
