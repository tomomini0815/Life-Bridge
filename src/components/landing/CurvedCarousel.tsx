import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

export interface CarouselEventItem {
  id: string;
  title: string;
  tag: string;
  image: string;
}

export const CAROUSEL_ITEMS: CarouselEventItem[] = [
  {
    id: 'marriage',
    title: '結婚・入籍',
    tag: '助成金・名義変更',
    image: '/assets/images/marriage.png',
  },
  {
    id: 'birth',
    title: '出産・育児',
    tag: '一時金50万円〜',
    image: '/assets/images/birth.png',
  },
  {
    id: 'moving',
    title: '引越し・転居',
    tag: '14日以内の届出',
    image: '/assets/images/moving.png',
  },
  {
    id: 'job',
    title: '転職・退職',
    tag: '保険・年金・給付',
    image: '/assets/images/job.png',
  },
  {
    id: 'startup',
    title: '起業・開業',
    tag: '開業届・青色申告',
    image: '/assets/images/startup.png',
  },
  {
    id: 'homePurchase',
    title: 'マイホーム購入',
    tag: 'ローン控除・登記',
    image: '/assets/images/home_purchase_v2.png',
  },
  {
    id: 'care',
    title: '介護・福祉',
    tag: '介護保険・高額療養',
    image: '/assets/images/care_jp.png',
  },
  {
    id: 'divorce',
    title: '離婚・新生活',
    tag: '名義変更・手当',
    image: '/assets/images/divorce_v2.png',
  },
  {
    id: 'inheritance',
    title: '相続・手続き',
    tag: '10ヶ月期限管理',
    image: '/assets/images/inheritance_v2.png',
  },
  {
    id: 'exam',
    title: '進学・教育資金',
    tag: '奨学金・資金計画',
    image: '/assets/images/exam.jpg',
  },
];

// Designed line breaks for card text on narrow (mobile) cards.
// Fixed lines render identically on every device and font, instead
// of wrapping wherever the measured text width happens to fall.
// On desktop the lines flow inline as the original single line.
const CARD_TEXT_LINES: Record<string, string[]> = {
  '結婚・入籍': ['結婚・', '入籍'],
  '出産・育児': ['出産・', '育児'],
  '引越し・転居': ['引越し・', '転居'],
  '転職・退職': ['転職・', '退職'],
  '起業・開業': ['起業・', '開業'],
  'マイホーム購入': ['マイホーム', '購入'],
  '介護・福祉': ['介護・', '福祉'],
  '離婚・新生活': ['離婚・', '新生活'],
  '相続・手続き': ['相続・', '手続き'],
  '進学・教育資金': ['進学・', '教育資金'],
  '助成金・名義変更': ['助成金・', '名義変更'],
  '一時金50万円〜': ['一時金', '50万円〜'],
  '14日以内の届出': ['14日以内', 'の届出'],
  '保険・年金・給付': ['保険・', '年金・給付'],
  '開業届・青色申告': ['開業届・', '青色申告'],
  'ローン控除・登記': ['ローン', '控除・登記'],
  '介護保険・高額療養': ['介護保険・', '高額療養'],
  '名義変更・手当': ['名義変更・', '手当'],
  '10ヶ月期限管理': ['10ヶ月', '期限管理'],
  '奨学金・資金計画': ['奨学金・', '資金計画'],
};

function withBreaks(text: string): React.ReactNode {
  const lines = CARD_TEXT_LINES[text];
  if (!lines) return text;
  return lines.map((line, i) => (
    <span key={i} className="lb-card-line">
      {line}
    </span>
  ));
}

interface Point {
  x: number;
  y: number;
}

function roundedQuadPath(pts: [Point, Point, Point, Point], radius: number): string {
  const n = pts.length;
  const segments: string[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const len1 = Math.hypot(v1x, v1y) || 1;

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y) || 1;

    const r = Math.min(radius, len1 * 0.4, len2 * 0.4);
    const ax = curr.x + (v1x / len1) * r;
    const ay = curr.y + (v1y / len1) * r;
    const bx = curr.x + (v2x / len2) * r;
    const by = curr.y + (v2y / len2) * r;

    if (i === 0) {
      segments.push(`M ${ax.toFixed(2)} ${ay.toFixed(2)}`);
    } else {
      segments.push(`L ${ax.toFixed(2)} ${ay.toFixed(2)}`);
    }
    segments.push(`Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}`);
  }

  segments.push('Z');
  return `path('${segments.join(' ')}')`;
}

interface CurvedCarouselProps {
  paused: boolean;
  reducedMotion: boolean;
  onCardClick?: (item: CarouselEventItem) => void;
}

const CARD_COUNT = CAROUSEL_ITEMS.length;
const PITCH = 196;
const CYCLE = CARD_COUNT * PITCH; // 1960u
const AUTO_SPEED = 50; // u per second (right -> left)
const STAGE_TOP_DESKTOP_U = 475;

export const CurvedCarousel: React.FC<CurvedCarouselProps> = ({
  paused,
  reducedMotion,
  onCardClick,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const stateRef = useRef({
    scrollOffset: 98, // Start centered nicely between cards
    velocity: 0,
    dragging: false,
    hasCapture: false,
    pointerId: -1,
    lastClientX: 0,
    lastTime: 0,
    dragDistance: 0,
    pressedItem: null as CarouselEventItem | null,
    scale: 1,
    isMobile: false,
  });

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    // Web Animations API clock for time-based motion
    let clockAnim: Animation | null = null;
    try {
      clockAnim = document.documentElement.animate(
        [{ opacity: 1 }, { opacity: 1 }],
        { duration: 1e9, fill: 'both' }
      );
    } catch {
      clockAnim = null;
    }

    const getNow = () => {
      if (clockAnim && typeof clockAnim.currentTime === 'number') {
        return clockAnim.currentTime;
      }
      return performance.now();
    };

    let lastFrameTime = getNow();
    let rafId = 0;

    const layoutCards = () => {
      const rect = track.getBoundingClientRect();
      if (rect.width === 0) return;

      const isMobile = window.innerWidth <= 820;
      // Desktop: 1440-unit width; Mobile: 600-unit scale.
      // Mobile cards keep the same portrait proportions as desktop
      // (170x280 units) instead of being squashed vertically.
      const scale = isMobile ? rect.width / 600 : rect.width / 1440;
      const heightScale = scale;
      const centerX = isMobile ? rect.width / 2 : 720 * scale;
      const normDenom = isMobile ? 350 : 706;

      stateRef.current.scale = scale;
      stateRef.current.isMobile = isMobile;

      const offset = stateRef.current.scrollOffset;
      const cornerRadius = 15 * (isMobile ? scale * 0.72 : scale);

      for (let i = 0; i < CARD_COUNT; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        let t = (((i * PITCH - offset) % CYCLE) + CYCLE) % CYCLE;
        if (t > CYCLE / 2) t -= CYCLE;

        // Cylindrical outward push keeps ~26u gap even at edges
        const tNorm = t / 706;
        const xU = 720 + t * (1 + 0.083 * tNorm * tNorm);
        const relXU = xU - 720;

        const xPx = centerX + relXU * scale;
        const d = Math.abs(relXU) / normDenom;
        const wU = 170 + 48 * d * d;
        const wPx = wU * scale;

        const xLPx = xPx - wPx / 2;
        const xRPx = xPx + wPx / 2;

        // Visibility culling outside frame bounds
        if (xRPx < -40 || xLPx > rect.width + 40) {
          el.style.visibility = 'hidden';
          continue;
        }
        el.style.visibility = 'visible';

        const qL = Math.abs(relXU - wU / 2) / normDenom;
        const qR = Math.abs(relXU + wU / 2) / normDenom;

        const hLU = 280 + 92 * Math.pow(qL, 2.6);
        const hRU = 280 + 92 * Math.pow(qR, 2.6);
        const maxHU = Math.max(hLU, hRU);

        const hLPx = hLU * heightScale;
        const hRPx = hRU * heightScale;
        const maxHPx = maxHU * heightScale;

        const cyPx = isMobile
          ? rect.height * 0.5 - 8 * d * d * heightScale
          : (687 - 12 * d * d - STAGE_TOP_DESKTOP_U) * scale;

        const topPx = cyPx - maxHPx / 2;

        el.style.width = `${wPx.toFixed(2)}px`;
        el.style.height = `${maxHPx.toFixed(2)}px`;
        el.style.transform = `translate3d(${xLPx.toFixed(2)}px, ${topPx.toFixed(2)}px, 0)`;

        const yTL = (maxHPx - hLPx) / 2;
        const yTR = (maxHPx - hRPx) / 2;
        const yBR = (maxHPx + hRPx) / 2;
        const yBL = (maxHPx + hLPx) / 2;

        el.style.clipPath = roundedQuadPath(
          [
            { x: 0, y: yTL },
            { x: wPx, y: yTR },
            { x: wPx, y: yBR },
            { x: 0, y: yBL },
          ],
          cornerRadius
        );
      }
    };

    const tick = () => {
      const now = getNow();
      const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0), 0.1);
      lastFrameTime = now;

      const s = stateRef.current;

      if (!s.dragging) {
        if (Math.abs(s.velocity) > 0.5) {
          s.scrollOffset += s.velocity * dt;
          // Decay ~95% per second
          s.velocity *= Math.pow(0.05, dt);
        } else {
          s.velocity = 0;
        }

        if (!pausedRef.current && !reducedRef.current) {
          // Smoothly blend back to steady auto-scroll
          s.scrollOffset += AUTO_SPEED * dt;
        }
      }

      layoutCards();
      rafId = requestAnimationFrame(tick);
    };

    layoutCards();
    rafId = requestAnimationFrame(tick);

    const onResize = () => layoutCards();
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      clockAnim?.cancel();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const s = stateRef.current;
    const cardEl = (e.target as HTMLElement | null)?.closest('[data-event-id]') as HTMLElement | null;
    const eventId = cardEl?.dataset.eventId;
    s.pressedItem = eventId ? CAROUSEL_ITEMS.find((it) => it.id === eventId) || null : null;
    s.dragging = true;
    s.hasCapture = false;
    s.pointerId = e.pointerId;
    s.lastClientX = e.clientX;
    s.lastTime = performance.now();
    s.velocity = 0;
    s.dragDistance = 0;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (!s.dragging || s.pointerId !== e.pointerId) return;

    const now = performance.now();
    const dxPx = e.clientX - s.lastClientX;
    const dt = Math.max((now - s.lastTime) / 1000, 0.001);

    s.dragDistance += Math.abs(dxPx);
    if (!s.hasCapture && s.dragDistance > 6) {
      e.currentTarget.setPointerCapture(e.pointerId);
      s.hasCapture = true;
    }

    const dxU = dxPx / (s.scale || 1);
    s.scrollOffset -= dxU;

    const instantVel = -dxU / dt;
    s.velocity = s.velocity * 0.55 + instantVel * 0.45;
    s.lastClientX = e.clientX;
    s.lastTime = now;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stateRef.current;
    if (!s.dragging || s.pointerId !== e.pointerId) return;
    const clickedItem = s.dragDistance < 8 ? s.pressedItem : null;
    s.dragging = false;
    s.hasCapture = false;
    s.pointerId = -1;
    s.pressedItem = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (clickedItem && e.type === 'pointerup') {
      onCardClick?.(clickedItem);
    }
  };

  return (
    <div className="lb-carousel-stage" aria-label="対応ライフイベント一覧カルーセル">
      <div
        ref={trackRef}
        className={`lb-carousel-track ${isDragging ? 'is-dragging' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {CAROUSEL_ITEMS.map((item, idx) => (
          <div
            key={item.id}
            data-event-id={item.id}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            className="lb-carousel-card"
            role="button"
            tabIndex={-1}
            aria-label={`${item.title}（${item.tag}）のAI相談を開く`}
          >
            <img
              src={item.image}
              alt={item.title}
              className="lb-carousel-card-img"
              loading={idx < 6 ? 'eager' : 'lazy'}
              draggable={false}
            />
            <div className="lb-carousel-card-scrim" />
            <div className="lb-carousel-card-footer">
              <span className="lb-card-play-pill" aria-hidden="true">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
              <div className="lb-card-meta">
                <div className="lb-card-title">{withBreaks(item.title)}</div>
                <div className="lb-card-tag">{withBreaks(item.tag)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
