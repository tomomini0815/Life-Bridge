import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { CurvedCarousel, CarouselEventItem } from './CurvedCarousel';
import { BrandLogoImg } from '@/components/ui/LifeBridgeLogo';

const HERO_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261021_093331_5998f443-1b9c-4b62-820c-8219c73c72c4.mp4';
const HERO_POSTER =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261021_093215_b7826239-e451-4e15-b42b-d6bcf9497a32.png';
const CLOUD_A =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261021_093216_44218665-b15e-4566-a2d4-2676ab03609d.png';
const CLOUD_B =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261021_093215_0f37c0c3-f82c-485b-87dd-5a35b75a8782.png';

const HERO_GLASS_SQUARES: Array<[number, number, number]> = [
  [3, 64, 0.2],
  [3, 71, 1.1],
  [6.5, 71, 2.0],
  [10, 71, 0.6],
  [3, 78, 2.7],
  [45.5, 76, 1.4],
  [49, 80, 0.4],
  [49, 76, 2.3],
  [52.5, 76, 1.8],
  [86, 58, 0.9],
  [86, 67, 2.5],
  [82, 76, 1.2],
  [89.5, 76, 0.3],
  [86, 84, 2.1],
];

interface MintHeroProps {
  onSelectEvent?: (event: any) => void;
  events?: any[];
}

export const MintHero: React.FC<MintHeroProps> = ({ onSelectEvent, events = [] }) => {
  const navigate = useNavigate();
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const topbarRef = useRef<HTMLElement | null>(null);
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const line1Ref = useRef<HTMLSpanElement | null>(null);
  const line2Ref = useRef<HTMLSpanElement | null>(null);
  const sublineRef = useRef<HTMLParagraphElement | null>(null);
  const carouselWrapRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const noteRightRef = useRef<HTMLDivElement | null>(null);
  const noteBottomRef = useRef<HTMLDivElement | null>(null);
  const strokeRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // One-time Web Animations entrance sequence (skipped under prefers-reduced-motion)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const animations: Animation[] = [];
    const run = (
      el: Element | null,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions
    ) => {
      if (!el || typeof el.animate !== 'function') return;
      animations.push(el.animate(keyframes, { fill: 'both', ...options }));
    };

    const easeOutExpo = 'cubic-bezier(0.16, 1, 0.3, 1)';
    const easeBack = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

    // 1. Nav drops in
    run(
      topbarRef.current,
      [
        { opacity: 0, transform: 'translateY(-14px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 520, delay: 40, easing: easeOutExpo }
    );

    // 2. Badge pops
    run(
      badgeRef.current,
      [
        { opacity: 0, transform: 'scale(0.86)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 480, delay: 140, easing: easeBack }
    );

    // 3. Headline lines rise out of blur
    run(
      line1Ref.current,
      [
        { opacity: 0, transform: 'translateY(22px)', filter: 'blur(8px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' },
      ],
      { duration: 640, delay: 220, easing: easeOutExpo }
    );
    run(
      line2Ref.current,
      [
        { opacity: 0, transform: 'translateY(24px)', filter: 'blur(8px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' },
      ],
      { duration: 680, delay: 320, easing: easeOutExpo }
    );

    // 4. Subline rises
    run(
      sublineRef.current,
      [
        { opacity: 0, transform: 'translateY(16px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 600, delay: 440, easing: easeOutExpo }
    );

    // 5. Card row rises in
    run(
      carouselWrapRef.current,
      [
        { opacity: 0, transform: 'translateY(28px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 760, delay: 500, easing: easeOutExpo }
    );

    // 6. Button scales in
    run(
      ctaRef.current,
      [
        { opacity: 0, transform: 'scale(0.9)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 520, delay: 680, easing: easeBack }
    );

    // 7. Doodle strokes draw themselves in
    strokeRefs.current.forEach((path, idx) => {
      if (!path) return;
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      run(
        path,
        [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
        {
          duration: 620,
          delay: 780 + idx * 90,
          easing: easeOutExpo,
        }
      );
    });

    // 8. Handwritten notes fade in
    run(
      noteRightRef.current,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 480, delay: 900, easing: 'ease-out' }
    );
    run(
      noteBottomRef.current,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 480, delay: 980, easing: 'ease-out' }
    );

    return () => {
      animations.forEach((a) => a.cancel());
    };
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleCardSelect = (item: CarouselEventItem) => {
    const matched = events.find((e) => e.id === item.id);
    if (onSelectEvent) {
      onSelectEvent(matched || { id: item.id, title: item.title });
    } else {
      navigate('/login');
    }
  };

  return (
    <section className="lb-hero-viewport" aria-label="LifeBridge ヒーロー">
      {/* Watercolor cherry-blossom & drifting clouds backdrop */}
      <div className="lb-hero-bg-layer" aria-hidden="true">
        <div className="lb-hero-media">
          {reducedMotion ? (
            <img src={HERO_POSTER} alt="" />
          ) : (
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              poster={HERO_POSTER}
              src={HERO_VIDEO}
            />
          )}
        </div>
        <div className="lb-hero-veil" />

        <div className="lb-cloud-l">
          <img src={CLOUD_A} alt="" className="lb-drift-a w-full h-auto" />
        </div>
        <div className="lb-cloud-r">
          <img src={CLOUD_B} alt="" className="lb-drift-b w-full h-auto" />
        </div>

        {/* Subtle flickering frosted glass squares */}
        {HERO_GLASS_SQUARES.map(([x, y, delay], idx) => {
          const isCenter = x > 40 && x < 60;
          return (
            <div
              key={`${x}-${y}`}
              className={`lb-glass-sq ${idx % 2 === 1 ? 'hidden md:block' : ''}`}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                width: isCenter ? 'clamp(26px, 3.2vw, 42px)' : 'clamp(34px, 5vw, 68px)',
                animationDelay: `${delay}s`,
              }}
            />
          );
        })}
      </div>

      <div className="lb-hero-frame" style={{ zIndex: 5 }}>
        {/* Top bar */}
        <header ref={topbarRef} className="lb-topbar">
          <button
            type="button"
            className="lb-logo-link"
            onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
            aria-label="LifeBridge トップへ"
          >
            <BrandLogoImg className="lb-logo-img" />
            <span className="lb-logo-text">LifeBridge</span>
          </button>

          <nav className="lb-nav" aria-label="メインナビゲーション">
            <button type="button" className="lb-nav-link" onClick={() => scrollToSection('life-events')}>
              ライフイベント
            </button>
            <button type="button" className="lb-nav-link" onClick={() => scrollToSection('how-it-works')}>
              使い方
            </button>
            <button type="button" className="lb-nav-link" onClick={() => scrollToSection('features')}>
              提供価値
            </button>
            <button type="button" className="lb-nav-link" onClick={() => scrollToSection('faq')}>
              よくある質問
            </button>
            <button type="button" className="lb-nav-link" onClick={() => navigate('/help')}>
              お問い合わせ
            </button>
          </nav>

          <div className="lb-auth-actions">
            <button
              type="button"
              className="lb-btn-login"
              onClick={() => navigate('/login')}
            >
              ログイン
            </button>
            <button
              type="button"
              className="lb-btn-signup"
              onClick={() => navigate('/signup')}
            >
              ログイン/新規登録
            </button>
          </div>
        </header>

        {/* Mint badge */}
        <div className="lb-badge-wrap">
          <div ref={badgeRef} className="lb-badge">
            10以上のライフイベント・給付金手続きをAIが一括ナビ
          </div>
        </div>

        {/* Headline */}
        <h1 className="lb-headline">
          <span ref={line1Ref} className="lb-headline-line lb-headline-line-1">
            人生の転機を、
          </span>
          <span ref={line2Ref} className="lb-headline-line lb-headline-line-2">
            迷わず進める。
          </span>
        </h1>

        {/* Subline */}
        <p ref={sublineRef} className="lb-subline">
          <span className="lb-subline-line">結婚・出産・引越し・転職・起業などの複雑な行政手続きを、</span>
          <span className="lb-subline-line">AIがあなた専用のロードマップに瞬時に整理。</span>
          <span className="lb-subline-line">受け取れる給付金も、大切な期限も、もう見落としません。</span>
        </p>

        {/* "//" doodle at (263, 377) */}
        <svg
          className="lb-doodle-slashes"
          viewBox="0 0 46 44"
          fill="none"
          aria-hidden="true"
        >
          <path
            ref={(el) => {
              strokeRefs.current[0] = el;
            }}
            d="M17 6C14 16 11 26 7 38"
            stroke="#08482D"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            ref={(el) => {
              strokeRefs.current[1] = el;
            }}
            d="M34 8C30.5 18 27 28 23.5 39"
            stroke="#08482D"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>

        {/* Handwritten right note (rotated 16deg) */}
        <div ref={noteRightRef} className="lb-note-right" aria-hidden="true">
          Select &amp; go
          <br />
          選ぶだけでOK
        </div>

        {/* Long curving arrow starting BELOW the note down to the cards */}
        <svg
          className="lb-arrow-right"
          viewBox="0 0 110 145"
          fill="none"
          aria-hidden="true"
        >
          <path
            ref={(el) => {
              strokeRefs.current[2] = el;
            }}
            d="M84 8C96 42 86 92 42 128"
            stroke="#08482D"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            ref={(el) => {
              strokeRefs.current[3] = el;
            }}
            d="M44 114L39 131L57 129"
            stroke="#08482D"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Curved cylinder carousel */}
        <div ref={carouselWrapRef} className="lb-carousel-anim-wrap">
          <CurvedCarousel
            paused={paused}
            reducedMotion={reducedMotion}
            onCardClick={handleCardSelect}
          />
        </div>

        {/* Bottom CTA inside dashed outline ring */}
        <div className="lb-cta-wrap">
          <div ref={ctaRef} className="lb-cta-ring">
            <button
              type="button"
              className="lb-cta-btn"
              onClick={() => navigate('/login')}
            >
              ロードマップを作る
              <ArrowRight style={{ width: '1em', height: '1em' }} />
            </button>
          </div>
        </div>

        {/* Handwritten "Zero cost" note */}
        <div ref={noteBottomRef} className="lb-note-bottom" aria-hidden="true">
          Zero cost ・ 完全無料
        </div>

        {/* Small arrow pointing to the CTA button (desktop) */}
        <svg
          className="lb-arrow-bottom"
          viewBox="0 0 64 40"
          fill="none"
          aria-hidden="true"
        >
          <path
            ref={(el) => {
              strokeRefs.current[4] = el;
            }}
            d="M6 26C22 30 38 24 54 14"
            stroke="#08482D"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            ref={(el) => {
              strokeRefs.current[5] = el;
            }}
            d="M43 11L56 13L50 24"
            stroke="#08482D"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Accessible Pause / Play toggle (WCAG 2.2.2) */}
        {!reducedMotion && (
          <button
            type="button"
            className="lb-carousel-pause-btn"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'カルーセルの自動スクロールを再生' : 'カルーセルの自動スクロールを一時停止'}
          >
            {paused ? (
              <>
                <Play style={{ width: '1em', height: '1em' }} />
                再生
              </>
            ) : (
              <>
                <Pause style={{ width: '1em', height: '1em' }} />
                一時停止
              </>
            )}
          </button>
        )}
      </div>
    </section>
  );
};
