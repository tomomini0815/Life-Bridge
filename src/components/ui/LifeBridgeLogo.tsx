const LOGO_SRC = '/lb-logo.svg?v=mono2';

export function LifeBridgeLogo({ className = "w-10 h-10" }: { className?: string }) {
    return (
        <img
            src={LOGO_SRC}
            alt="LifeBridge Logo"
            className={`${className} rounded-xl shadow-md ring-1 ring-[#dae7c7]/45 flex-shrink-0`}
            style={{
                objectFit: 'cover',
                aspectRatio: '1 / 1',
            }}
        />
    );
}

// 汎用ロゴ画像（LP・ログイン・サインアップ用）。className で形状・サイズを指定
export function BrandLogoImg({ className = "" }: { className?: string }) {
    return <img src={LOGO_SRC} alt="LifeBridge" className={className} />;
}
