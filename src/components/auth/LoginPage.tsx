import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Mail, ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { BrandLogoImg } from '@/components/ui/LifeBridgeLogo';
import { AuthTabs } from '@/components/auth/AuthTabs';
import { DemoButton } from '@/components/landing/DemoButton';

const getErrorMessage = (error: any) => {
  const message = error.message.toLowerCase();
  if (message.includes('email not confirmed')) {
    return 'メールアドレスの確認が完了していません。\n登録時に入力したメールアドレスに届いている確認メール内のリンクをクリックしてください。';
  }
  if (message.includes('invalid login credentials')) {
    return 'メールアドレスまたはパスワードが間違っています。';
  }
  return '予期せぬエラーが発生しました。もう一度お試しください。';
};

export function LoginPage() {
  const { signInWithGoogle, signInWithEmail, resendVerificationEmail, user } = useAuth();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState<string>((location.state as { email?: string } | null)?.email ?? '');
  const [password, setPassword] = useState('');
  const [showResend, setShowResend] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error(error);
      toast.error('Googleログインに失敗しました');
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);
    setShowResend(false);
    try {
      await signInWithEmail(email, password);
      toast.success('ログインしました');
      navigate('/dashboard');
    } catch (error: any) {
      console.error(error);
      const errorMessage = getErrorMessage(error);
      toast.error('ログインに失敗しました', {
        description: errorMessage,
        duration: 5000,
      });
      if (error.message.toLowerCase().includes('email not confirmed')) {
        setShowResend(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (!email) return;
    setIsLoading(true);
    try {
      await resendVerificationEmail(email);
      toast.success('確認メールを再送信しました', {
        description: 'メールボックスを確認してください。迷惑メールフォルダもご確認ください。',
      });
      setShowResend(false);
    } catch (error) {
      console.error(error);
      toast.error('メールの再送信に失敗しました');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f8ef] text-[#101410] flex flex-col items-center justify-center p-5 [@media(max-height:860px)]:py-2">
      <div className="w-full max-w-[440px]">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5e5e61] hover:text-[#08482d] mb-6 [@media(max-height:860px)]:mb-2 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          トップページへ戻る
        </button>

        <div className="rounded-[28px] bg-white border border-[#d7e2c7] p-7 sm:p-9 space-y-7 [@media(max-height:860px)]:p-4 [@media(max-height:860px)]:space-y-3.5">
          <div className="text-center space-y-2 [@media(max-height:860px)]:space-y-1">
            <div className="inline-flex items-center justify-center gap-2.5 mb-1">
              <BrandLogoImg className="w-11 h-11 [@media(max-height:860px)]:w-8 [@media(max-height:860px)]:h-8 rounded-full shadow-md object-cover" />
              <span className="font-bold text-2xl [@media(max-height:860px)]:text-xl tracking-[-0.02em] text-[#08482d]">
                LifeBridge
              </span>
            </div>
            <h1 className="text-xl [@media(max-height:860px)]:text-lg font-bold text-[#101410] tracking-[-0.02em]">
              アカウントにログイン
            </h1>
            <p className="text-xs text-[#5e5e61] [@media(max-height:860px)]:hidden">
              あなた専用の手続きロードマップと給付金管理へ
            </p>
          </div>

          <AuthTabs active="login" email={email} />

          <div>
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="w-full h-11 rounded-full bg-white hover:bg-[#f5f8ef] border border-[#d7e2c7] text-sm font-semibold text-[#101410] inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#08482d]" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
              )}
              Googleでログイン
            </button>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[#e4ecd8]" />
            </div>
            <div className="relative flex justify-center text-[11px]">
              <span className="bg-white px-3 text-[#5e5e61]">
                またはメールアドレスでログイン
              </span>
            </div>
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4 [@media(max-height:860px)]:space-y-2.5">
            <div className="space-y-1.5 [@media(max-height:860px)]:space-y-1">
              <Label htmlFor="email" className="text-xs font-semibold text-[#101410]">
                メールアドレス
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="example@lifebridgeapp.jp"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11 rounded-xl bg-[#fafcf7] border-[#d7e2c7] focus:border-[#08482d]"
              />
            </div>

            <div className="space-y-1.5 [@media(max-height:860px)]:space-y-1">
              <Label htmlFor="password" className="text-xs font-semibold text-[#101410]">
                パスワード
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 rounded-xl bg-[#fafcf7] border-[#d7e2c7] focus:border-[#08482d]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center transition-colors disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ログイン'}
            </button>

            {showResend && (
              <button
                type="button"
                onClick={handleResendEmail}
                disabled={isLoading}
                className="w-full h-10 rounded-full bg-[#edf3e3] border border-[#d7e2c7] text-xs font-semibold text-[#08482d] inline-flex items-center justify-center gap-1.5 hover:bg-[#dae7c7] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                確認メールを再送信する
              </button>
            )}
          </form>

          <div className="space-y-4 [@media(max-height:860px)]:space-y-2.5">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[#e4ecd8]" />
              </div>
              <div className="relative flex justify-center text-[11px]">
                <span className="bg-white px-3 text-[#5e5e61]">
                  まずは試したい方は
                </span>
              </div>
            </div>

            <DemoButton
              id="demo-login-btn"
              className="w-full h-11 rounded-full bg-[#edf3e3] hover:bg-[#dae7c7] border border-dashed border-[#08482d]/45 text-sm font-semibold text-[#08482d] whitespace-nowrap transition-colors cursor-pointer"
            />
          </div>

          <div className="text-center text-xs text-[#5e5e61]">
            アカウントをお持ちでないですか？{' '}
            <Link to="/signup" className="text-[#08482d] font-semibold hover:underline">
              新規登録
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
