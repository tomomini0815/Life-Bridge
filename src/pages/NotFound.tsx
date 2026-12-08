import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error('404 Error: User attempted to access non-existent route:', location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-[#f5f8ef] text-[#101410] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[28px] bg-white border border-[#d7e2c7] p-10 text-center space-y-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#08482d]">
          Error 404
        </p>
        <h1 className="text-4xl font-bold tracking-[-0.03em] text-[#101410]">
          ページが見つかりません
        </h1>
        <p className="text-sm text-[#5e5e61] leading-relaxed">
          お探しのページは移動または削除された可能性があります。
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="h-11 px-6 rounded-full bg-[#08482d] hover:bg-[#0c5c3a] text-[#f5f8ef] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            トップページへ戻る
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
