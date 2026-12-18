import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface DemoButtonProps {
  className?: string;
  id?: string;
}

/**
 * ワンタップでデモログインしてダッシュボードへ遷移する副ボタン。
 * LP下部CTAとログイン／新規登録ページで共通に使う（signInAsGuest）。
 */
export const DemoButton: React.FC<DemoButtonProps> = ({ className, id }) => {
  const { signInAsGuest } = useAuth();
  const navigate = useNavigate();

  const handleClick = () => {
    signInAsGuest();
    navigate('/dashboard');
  };

  return (
    <button type="button" id={id} className={className} onClick={handleClick}>
      登録なしでデモを試す
    </button>
  );
};
