'use client';

import React, { useEffect, useRef } from 'react';

const ASCII_RAMP = ' .:-=+*#%@';

const GROCERY_ASSETS = [
  '/assets/strawberry-milk.png',
  '/assets/cherry.png',
  '/assets/pear.png',
  '/assets/spinach.png',
];

type ProceduralKind = 'carton' | 'cherry' | 'pear' | 'leaf';

function proceduralGroceryAscii(kind: ProceduralKind, cols = 38, rows = 20): string[] {
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cols, rows);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;

  if (kind === 'carton') {
    ctx.beginPath();
    ctx.moveTo(cols * 0.24, rows * 0.28);
    ctx.lineTo(cols * 0.5, rows * 0.08);
    ctx.lineTo(cols * 0.76, rows * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeRect(cols * 0.24, rows * 0.28, cols * 0.52, rows * 0.62);
    ctx.fillRect(cols * 0.34, rows * 0.45, cols * 0.32, rows * 0.2);
  } else if (kind === 'cherry') {
    ctx.beginPath();
    ctx.arc(cols * 0.34, rows * 0.72, rows * 0.22, 0, Math.PI * 2);
    ctx.arc(cols * 0.68, rows * 0.68, rows * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cols * 0.36, rows * 0.56);
    ctx.quadraticCurveTo(cols * 0.55, rows * 0.1, cols * 0.7, rows * 0.52);
    ctx.stroke();
  } else if (kind === 'pear') {
    ctx.beginPath();
    ctx.ellipse(cols * 0.5, rows * 0.68, cols * 0.24, rows * 0.25, 0, 0, Math.PI * 2);
    ctx.ellipse(cols * 0.5, rows * 0.34, cols * 0.13, rows * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cols * 0.5, rows * 0.16);
    ctx.lineTo(cols * 0.56, rows * 0.05);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(cols * 0.5, rows * 0.52, cols * 0.38, rows * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cols * 0.22, rows * 0.72);
    ctx.lineTo(cols * 0.76, rows * 0.32);
    ctx.stroke();
  }

  return pixelsToAscii(ctx.getImageData(0, 0, cols, rows).data, cols, rows);
}

function pixelsToAscii(data: Uint8ClampedArray, cols: number, rows: number): string[] {
  const lines: string[] = [];
  for (let y = 0; y < rows; y++) {
    let row = '';
    let hasInk = false;
    for (let x = 0; x < cols; x++) {
      const idx = (y * cols + x) * 4;
      const alpha = data[idx + 3] / 255;
      const lum =
        (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      const effectiveLum = lum * alpha + (1 - alpha);
      const darkness = 1 - effectiveLum;

      if (darkness < 0.08) {
        row += ' ';
      } else {
        hasInk = true;
        const rampIdx = Math.min(
          ASCII_RAMP.length - 1,
          Math.max(1, Math.floor(darkness * (ASCII_RAMP.length - 1)))
        );
        row += ASCII_RAMP[rampIdx];
      }
    }
    if (hasInk) lines.push(row);
  }
  return lines;
}

function imageToAscii(img: HTMLImageElement, cols = 42, rows = 22): string[] {
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cols, rows);
  ctx.drawImage(img, 0, 0, cols, rows);

  const lines = pixelsToAscii(ctx.getImageData(0, 0, cols, rows).data, cols, rows);
  const nonSpace = lines.join('').replace(/\s/g, '').length;
  return nonSpace > 24 ? lines : [];
}

interface SpriteLayer {
  lines: string[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  tint: string;
  scale: number;
}

export default function CanvasAsciiBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let cancelled = false;

    const tints = [
      'rgba(85, 107, 47, 0.52)',
      'rgba(222, 91, 45, 0.48)',
      'rgba(57, 77, 34, 0.46)',
      'rgba(196, 148, 24, 0.50)',
    ];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const kinds: ProceduralKind[] = ['carton', 'cherry', 'pear', 'leaf'];

    const buildSprites = (glyphSets: string[][]): SpriteLayer[] => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const count = 10;

      return Array.from({ length: count }, (_, i) => ({
        lines: glyphSets[i % glyphSets.length],
        x: ((i * 277) % Math.max(220, w - 180)) + 20,
        y: ((i * 211) % Math.max(220, h - 180)) + 110,
        vx: (i % 2 === 0 ? 1 : -1) * (0.24 + (i % 3) * 0.08),
        vy: (i % 3 === 0 ? -1 : 1) * (0.14 + (i % 2) * 0.06),
        phase: i * 1.15,
        tint: tints[i % tints.length],
        scale: i % 3 === 0 ? 1.25 : 1,
      }));
    };

    const fallbackSets = kinds.map((k) => proceduralGroceryAscii(k));
    let sprites = buildSprites(fallbackSets);

    Promise.all(
      GROCERY_ASSETS.map(
        (src, i) =>
          new Promise<string[]>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const lines = imageToAscii(img, 42, 22);
              resolve(lines.length ? lines : fallbackSets[i % fallbackSets.length]);
            };
            img.onerror = () => {
              console.warn(`[CanvasAsciiBackdrop] Failed to load ${src}, using fallback.`);
              resolve(fallbackSets[i % fallbackSets.length]);
            };
            img.src = src;
          })
      )
    ).then((loaded) => {
      if (!cancelled && loaded.length > 0) {
        sprites = buildSprites(loaded);
      }
    });

    const render = (time: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;

      // Solid #FFFDF5 background
      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(0, 0, w, h);

      const baseFontSize = 15;
      const charAdvance = 9.2;
      const lineHeight = 15.5;
      ctx.textBaseline = 'top';

      for (const s of sprites) {
        s.x += s.vx;
        s.y += s.vy + Math.sin(time * 0.0016 + s.phase) * 0.25;

        const fontSize = baseFontSize * s.scale;
        const adv = charAdvance * s.scale;
        const lh = lineHeight * s.scale;

        const maxCols = Math.max(...s.lines.map((l) => l.length), 10);
        const blockW = maxCols * adv;
        const blockH = s.lines.length * lh;

        if (s.x > w + 80) s.x = -blockW;
        if (s.x < -blockW - 80) s.x = w + 60;
        if (s.y > h + 80) s.y = -blockH;
        if (s.y < -blockH - 80) s.y = h + 60;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(Math.sin(time * 0.0011 + s.phase) * 0.12);
        ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
        ctx.fillStyle = s.tint;

        for (let r = 0; r < s.lines.length; r++) {
          const line = s.lines[r];
          for (let c = 0; c < line.length; c++) {
            const ch = line[c];
            if (ch === ' ') continue;
            const wave = Math.sin(time * 0.005 + s.phase + r * 0.45 + c * 0.22);
            const drawChar = wave > 0.82 ? '@' : wave < -0.84 ? '+' : ch;
            ctx.fillText(drawChar, c * adv, r * lh);
          }
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ backgroundColor: '#FFFDF5' }}
      className="pointer-events-none fixed inset-0 z-0 select-none"
    />
  );
}