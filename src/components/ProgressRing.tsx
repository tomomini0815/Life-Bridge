import { cn } from '@/lib/utils';

interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  variant?: 'default' | 'white';
}

export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 8,
  className,
  variant = 'default'
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  const isWhite = variant === 'white';

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isWhite ? "rgba(255,255,255,0.2)" : "#dae7c7"}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isWhite ? "#f5f8ef" : "#08482d"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn(
          "font-bold leading-none flex items-baseline tracking-[-0.03em]",
          size <= 64 ? "text-sm" : size <= 84 ? "text-base" : "text-2xl",
          isWhite ? "text-[#f5f8ef]" : "text-[#101410] dark:text-slate-100"
        )}>
          {Math.round(progress)}
          <span className={size <= 84 ? "text-[0.65em] ml-0.5 font-semibold" : "text-sm ml-0.5 font-semibold"}>%</span>
        </span>
        {size >= 68 && (
          <span className={cn(
            size <= 84 ? "text-[9px] mt-0.5" : "text-[11px] mt-1",
            isWhite ? "text-[#dae7c7]" : "text-[#5e5e61] dark:text-slate-400",
            "leading-none font-medium"
          )}>完了</span>
        )}
      </div>
    </div>
  );
}
