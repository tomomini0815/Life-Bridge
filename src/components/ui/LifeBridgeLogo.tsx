export function LifeBridgeLogo({ className = "w-10 h-10" }: { className?: string }) {
    return (
        <img
            src="/lb-logo.png?v=mint2"
            alt="LifeBridge Logo"
            className={`${className} rounded-xl shadow-md ring-1 ring-[#dae7c7]/45 flex-shrink-0`}
            style={{
                objectFit: 'cover',
                aspectRatio: '1 / 1',
            }}
        />
    );
}
