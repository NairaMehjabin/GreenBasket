'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AsciiCell {
  homeX: number;
  homeY: number;
  char: string;
  color: string;
  haloColor: string;
  isDense: boolean;
  delay: number;
}

const GLYPHS = [' ', '·', '△', '▽', '☆', '○', 'C', 'Z', 'N', '@', '#'];
const OFF_WHITE = '#FFFDF5';
const DISPLAY_WIDTH = 1200;
const CELL_SIZE = 7;
const CELL_FADE_MS = 130;
const MAX_SWEEP_DELAY_MS = 460;
const PUSH_RADIUS = 70;
const PUSH_RADIUS_SQ = PUSH_RADIUS * PUSH_RADIUS;

// Exact punchy color grading: deep shadows, high saturation, bright pop
function popColor(r: number, g: number, b: number): { ink: string; halo: string } {
  const gray = (r + g + b) / 3;
  const satBoost = 2.15;
  const sr = gray + (r - gray) * satBoost;
  const sg = gray + (g - gray) * satBoost;
  const sb = gray + (b - gray) * satBoost;

  const lift = (v: number) => {
    const clamped = Math.max(0, Math.min(255, v)) / 255;
    const curved = Math.pow(clamped, 0.68) * 0.98 + 0.06;
    return Math.min(255, Math.round(curved * 255));
  };

  const ir = lift(sr);
  const ig = lift(sg);
  const ib = lift(sb);

  const hr = Math.min(255, Math.round(ir * 0.22 + 255 * 0.78));
  const hg = Math.min(255, Math.round(ig * 0.22 + 253 * 0.78));
  const hb = Math.min(255, Math.round(ib * 0.22 + 245 * 0.78));

  return {
    ink: `rgb(${ir}, ${ig}, ${ib})`,
    halo: `rgb(${hr}, ${hg}, ${hb})`,
  };
}

export default function GreenBasketHero({
  imageSrc = '/assets/veggies.png',
  titleColor = '#556B2F',
}: {
  imageSrc?: string;
  titleColor?: string;
}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cellsRef = useRef<AsciiCell[]>([]);
  const startTimeRef = useRef<number>(0);
  const sweepEndTimeRef = useRef<number>(0);
  const displayHeightRef = useRef<number>(675);
  const mouseRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const isVisibleRef = useRef<boolean>(true);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [titleEntered, setTitleEntered] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animId = 0;
    let titleTimer = 0;
    let cancelled = false;

    setTitleEntered(false);

    const img = new Image();
    img.decoding = 'async';
    img.src = imageSrc;

    img.onerror = () => {
      if (!cancelled) setStatus('error');
    };

    img.onload = () => {
      if (cancelled) return;

      const aspect = img.height / img.width || 0.5625;
      const isCompact = window.innerWidth < 640;
      const targetWidth = isCompact ? 900 : DISPLAY_WIDTH;
      const cellSize = isCompact ? 8 : CELL_SIZE;
      const displayHeight = Math.round(targetWidth * aspect);
      displayHeightRef.current = displayHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = targetWidth * dpr;
      canvas.height = displayHeight * dpr;
      canvas.style.width = '100%';
      canvas.style.height = 'auto';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cols = Math.floor(targetWidth / cellSize);
      const rows = Math.floor(displayHeight / cellSize);

      const offCanvas = document.createElement('canvas');
      offCanvas.width = cols;
      offCanvas.height = rows;
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return;

      offCtx.drawImage(img, 0, 0, cols, rows);
      const data = offCtx.getImageData(0, 0, cols, rows).data;

      const rawDelayMax = cols * 1.1 + rows * 0.7 || 1;
      const delayScale = Math.min(1, MAX_SWEEP_DELAY_MS / rawDelayMax);

      const nextCells: AsciiCell[] = [];
      let maxDelay = 0;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const a = data[i + 3];
          if (a < 128) continue;

          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          if (r > 228 && g > 222 && b > 206) continue;

          const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
          const darkness = 1 - brightness / 255;
          const glyphIdx = Math.min(
            GLYPHS.length - 1,
            Math.max(1, Math.floor(darkness * GLYPHS.length))
          );

          const palette = popColor(r, g, b);
          const delay = (x * 1.1 + y * 0.7) * delayScale;
          if (delay > maxDelay) maxDelay = delay;

          nextCells.push({
            homeX: x * cellSize + cellSize / 2,
            homeY: y * cellSize + cellSize / 2,
            char: GLYPHS[glyphIdx],
            color: palette.ink,
            haloColor: palette.halo,
            isDense: glyphIdx >= 6,
            delay,
          });
        }
      }

      cellsRef.current = nextCells;
      const now0 = performance.now();
      startTimeRef.current = now0;
      sweepEndTimeRef.current = now0 + maxDelay + CELL_FADE_MS;
      setStatus('ready');

      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      titleTimer = window.setTimeout(
        () => {
          if (!cancelled) {
            requestAnimationFrame(() => {
              if (!cancelled) setTitleEntered(true);
            });
          }
        },
        reducedMotion ? 0 : Math.min(280, maxDelay + CELL_FADE_MS)
      );

      let lastRenderedSignature = '';

      const render = (now: number) => {
        if (cancelled) return;

        if (isVisibleRef.current) {
          const elapsed = now - startTimeRef.current;
          const cells = cellsRef.current;
          const mouse = mouseRef.current;
          const sweepDone = reducedMotion || now >= sweepEndTimeRef.current;

          const sig = sweepDone
            ? mouse.active
              ? `m:${Math.round(mouse.x / 6)},${Math.round(mouse.y / 6)}`
              : 'done'
            : `s:${Math.floor(elapsed / 16)}`;

          if (sig !== lastRenderedSignature) {
            lastRenderedSignature = sig;

            ctx.clearRect(0, 0, targetWidth, displayHeightRef.current);
            ctx.font = '800 7.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 2.3;

            for (let i = 0; i < cells.length; i++) {
              const c = cells[i];
              const progress = sweepDone
                ? 1
                : Math.min(1, Math.max(0, (elapsed - c.delay) / CELL_FADE_MS));
              if (progress <= 0) continue;

              const dropOffset = (1 - progress) * 10;

              let pushX = 0;
              let pushY = 0;
              if (mouse.active) {
                const dx = c.homeX - mouse.x;
                const dy = c.homeY - mouse.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < PUSH_RADIUS_SQ) {
                  const dist = Math.sqrt(distSq) || 1;
                  const force = (1 - dist / PUSH_RADIUS) * 14;
                  pushX = (dx / dist) * force;
                  pushY = (dy / dist) * force;
                }
              }

              const px = c.homeX + pushX;
              const py = c.homeY + dropOffset + pushY;

              ctx.globalAlpha = progress * 0.88;
              ctx.strokeStyle = c.haloColor;
              ctx.strokeText(c.char, px, py);

              ctx.globalAlpha = progress;
              ctx.fillStyle = c.color;
              ctx.fillText(c.char, px, py);

              if (c.isDense) {
                ctx.globalAlpha = progress * 0.62;
                ctx.fillText(c.char, px + 0.5, py + 0.4);
              }
            }

            ctx.globalAlpha = 1;
          }
        }

        animId = requestAnimationFrame(render);
      };

      animId = requestAnimationFrame(render);
    };

    return () => {
      cancelled = true;
      window.clearTimeout(titleTimer);
      if (animId) cancelAnimationFrame(animId);
    };
  }, [imageSrc]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (window.devicePixelRatio || 1) / rect.width;
    const scaleY = displayHeightRef.current / rect.height;
    mouseRef.current = {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      active: true,
    };
  };

  const handleMouseLeave = () => {
    mouseRef.current = { x: -9999, y: -9999, active: false };
  };

  return (
    <section
      ref={sectionRef}
      aria-label="GreenBasket Hero"
      style={{ backgroundColor: OFF_WHITE }}
      className="relative w-full overflow-x-clip pt-20 pb-8 sm:pt-24 lg:pt-28"
    >
      <style>{`
        @keyframes gbHeroFloat {
          0%, 100% { transform: translate3d(0, 0px, 0); }
          50% { transform: translate3d(0, -10px, 0); }
        }
        .gb-hero-float {
          animation: gbHeroFloat 4.2s ease-in-out infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .gb-hero-float { animation: none; }
        }
      `}</style>

      <div className="gb-hero-float relative mx-auto w-full max-w-[1440px]">
        {status === 'error' ? (
          <div className="relative z-10 flex min-h-[420px] items-center justify-center px-6 font-mono text-sm text-[#5c564b]">
            Could not load {imageSrc} — verify the file exists in public/assets/veggies.png
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative z-10 block h-auto w-full cursor-crosshair select-none bg-transparent"
          />
        )}

        {/* Snake-curvy Zawijasy title enters right after the ASCII sweep completes */}
        <svg
          viewBox="-1000 0 2000 540"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-20 h-auto w-[114%] max-w-none select-none overflow-visible"
          style={{
            opacity: titleEntered ? 1 : 0,
            transform: titleEntered
              ? 'translate3d(-50%, -50%, 0) scale(1)'
              : 'translate3d(-50%, calc(-50% + 14px), 0) scale(0.985)',
            transition:
              'opacity 380ms cubic-bezier(0.16, 1, 0.3, 1), transform 440ms cubic-bezier(0.16, 1, 0.3, 1)',
            willChange: 'opacity, transform',
          }}
        >
          <defs>
            <path
              id="greenbasket-snake-path"
              d="M -1020 270 C -760 70, -520 470, -260 270 C 0 70, 260 470, 520 270 C 780 70, 920 430, 1040 270"
              fill="none"
            />
          </defs>

          <text
            fill={titleColor}
            stroke={OFF_WHITE}
            strokeWidth="7"
            paintOrder="stroke fill"
            fontSize="184"
            letterSpacing="0.04em"
            style={{ fontFamily: 'var(--font-zawijasy), cursive' }}
          >
            <textPath
              href="#greenbasket-snake-path"
              startOffset="50%"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              GReeN BAsKeT
            </textPath>
          </text>
        </svg>
      </div>
    </section>
  );
}