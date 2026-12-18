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
  if (message.includes('user already registered')) {
    return 'このメールアドレスは既に登録されています。\nログイン画面からログインしてください。';
  }
  if (message.includes('password should be at least')) {
    return 'パスワードは6文字以上で設定してください。';
  }
  if (message.includes('invalid email')) {
    return '正しいメールアドレスを入力してください。';
  }
  return '登録中にエラーが発生しました。しばらく経ってから再度お試しください。';
};

export function SignupPage() {
  const { signInWithGoogle, signUp, user } = useAuth();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState<string>((location.state as { email?: string } | null)?.email ?? '');
  const [password, setPassword] = useState('');
  const [isVerificationSent, setIsVerificationSent] = useState(false);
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

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoading(true);
    try {
      const data = await signUp(email, password);
      if (data.session) {
        toast.success('登録完了！ログインしました。', {
          description: 'ダッシュボードへ移動します',
        });
        navigate('/dashboard');
      } else {
        setIsVerificationSent(true);
        toast.success('確認メールを送信しました', {
          description: 'メールボックスを確認し、承認リンクをクリックしてください。',
          duration: 10000,
        });
      }
    } catch (error: any) {
      console.error(error);
      toast.error('登録に失敗しました', {
        description: getErrorMessage(error),
        duration: 5000,
      });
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
              アカウントを作成
            </h1>
            <p className="text-xs text-[#5e5e61] [@media(max-height:860px)]:hidden">
              無料であなた専用の手続きロードマップを始めましょう
            </p>
          </div>

          <AuthTabs active="signup" email={email} />

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="w-full h-11 rounded-full bg-white hover:bg-[#f5f8ef] border border-[#d7e2c7] text-sm font-semibold text-[#101410] inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Googleで登録
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[#e4ecd8]" />
            </div>
            <div className="relative flex justify-center text-[11px]">
              <span className="bg-white px-3 text-[#5e5e61]">
                またはメールアドレスで登録
              </span>
            </div>
          </div>

          {isVerificationSent ? (
            <div className="bg-[#edf3e3] border border-[#d7e2c7] p-6 rounded-2xl space-y-4 text-center">
              <div className="inline-flex w-11 h-11 rounded-full bg-[#08482d] text-[#f5f8ef] items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div className="space-y-1.5 [@media(max-height:860px)]:space-y-1">
                <h3 className="text-base font-bold text-[#101410]">メールを確認してください</h3>
                <p className="text-xs text-[#5e5e61] leading-relaxed">
                  {email} 宛に確認メールを送信しました。
                  <br />
                  メール内のリンクをクリックするとアカウントが有効化されます。
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full h-10 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-xs font-semibold transition-colors"
              >
                ログイン画面へ戻る
              </button>
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4 [@media(max-height:860px)]:space-y-2.5">
              <div className="space-y-1.5 [@media(max-height:860px)]:space-y-1">
                <Label htmlFor="email" className="text-xs font-semibold text-[#101410]">
                  メールアドレス
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="example@lifebridge.com"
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
                  placeholder="8文字以上"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11 rounded-xl bg-[#fafcf7] border-[#d7e2c7] focus:border-[#08482d]"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                アカウント作成
              </button>
            </form>
          )}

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
              id="demo-signup-btn"
              className="w-full h-11 rounded-full bg-[#edf3e3] hover:bg-[#dae7c7] border border-dashed border-[#08482d]/45 text-sm font-semibold text-[#08482d] whitespace-nowrap transition-colors cursor-pointer"
            />
          </div>

          <div className="text-center text-xs text-[#5e5e61]">
            既にアカウントをお持ちですか？{' '}
            <Link to="/login" className="text-[#08482d] font-semibold hover:underline">
              ログイン
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
