'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';

export type VeggieSwatch = 'orange' | 'yellow' | 'green' | 'olive' | 'tomato';

interface OfferItem {
  label: string;
  marker?: 'flame' | 'star' | 'bolt' | 'dot';
  swatch: VeggieSwatch;
  href?: string;
}

interface OfferRibbonSliderProps {
  primaryOffers?: OfferItem[];
  secondaryOffers?: OfferItem[];
}

const SWATCH_STYLES: Record<
  VeggieSwatch,
  { bg: string; text: string; border: string; marker: string }
> = {
  orange: {
    bg: 'bg-[#e47a2e]',
    text: 'text-[#FFFDF5]',
    border: 'border-[#FFFDF5]/35',
    marker: 'text-[#fff3c4]',
  },
  yellow: {
    bg: 'bg-[#e5b83b]',
    text: 'text-[#2b2a16]',
    border: 'border-[#394d22]/20',
    marker: 'text-[#394d22]',
  },
  green: {
    bg: 'bg-[#4f772d]',
    text: 'text-[#FFFDF5]',
    border: 'border-[#eef3e2]/30',
    marker: 'text-[#e5b83b]',
  },
  olive: {
    bg: 'bg-[#556B2F]',
    text: 'text-[#FFFDF5]',
    border: 'border-[#eef3e2]/30',
    marker: 'text-[#fff3c4]',
  },
  tomato: {
    bg: 'bg-[#de5b2d]',
    text: 'text-[#FFFDF5]',
    border: 'border-[#FFFDF5]/35',
    marker: 'text-[#e5b83b]',
  },
};

const DEFAULT_PRIMARY: OfferItem[] = [
  { label: 'BUY 2 GET 1 FREE', marker: 'star', swatch: 'orange', href: '/shop?discount=true' },
  { label: 'FREE DELIVERY ৳999+', marker: 'bolt', swatch: 'green', href: '/shop' },
  { label: '30% OFF GREENS', marker: 'flame', swatch: 'yellow', href: '/shop?category=vegetables' },
  { label: 'COMBO BOX SAVE ৳250', marker: 'star', swatch: 'tomato', href: '/shop?discount=true' },
  { label: 'FIRST ORDER ৳150 OFF', marker: 'bolt', swatch: 'olive', href: '/shop?discount=true' },
  { label: 'DAWN FLASH 20% OFF', marker: 'flame', swatch: 'orange', href: '/shop?discount=true' },
];

const DEFAULT_SECONDARY: OfferItem[] = [
  { label: '2X BASKET POINTS', marker: 'bolt', swatch: 'yellow', href: '/shop' },
  { label: 'BEET & BERRY PACKS', marker: 'dot', swatch: 'green', href: '/shop?category=fruits' },
  { label: 'CARROT CRATE BUNDLE', marker: 'bolt', swatch: 'orange', href: '/shop?category=vegetables' },
  { label: 'FREE HERB WITH ৳500', marker: 'dot', swatch: 'olive', href: '/shop?category=herbs' },
  { label: 'PINK GUAVA 15% OFF', marker: 'bolt', swatch: 'yellow', href: '/shop?category=fruits' },
  { label: 'HEIRLOOM PAIRS ৳199', marker: 'dot', swatch: 'tomato', href: '/shop?discount=true' },
];

function MarkerIcon({
  marker = 'dot',
  className = '',
}: {
  marker?: OfferItem['marker'];
  className?: string;
}) {
  if (marker === 'flame') {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`h-3 w-3 shrink-0 fill-current sm:h-5 sm:w-5 ${className}`}
      >
        <path d="M13.5 2.5c.4 3.2-1.4 5.2-3.1 6.9-1.4 1.4-2.4 2.8-2.4 5 0 2.9 2.2 5.1 5 5.1 3.1 0 5.5-2.5 5.5-5.9 0-3.4-2.1-6.5-5-9.1z" />
      </svg>
    );
  }
  if (marker === 'star') {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`h-3 w-3 shrink-0 fill-current sm:h-5 sm:w-5 ${className}`}
      >
        <path d="M12 2.5l2.8 6.1 6.7.7-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.7L12 2.5z" />
      </svg>
    );
  }
  if (marker === 'bolt') {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 fill-current sm:h-3.5 sm:w-3.5 ${className}`}
      >
        <path d="M13.5 2L5 13h6l-.5 9L19 11h-6l.5-9z" />
      </svg>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`h-1 w-1 shrink-0 rounded-full bg-current sm:h-1.5 sm:w-1.5 ${className}`}
    />
  );
}

function SegmentedMarqueeTrack({
  items,
  reverse = false,
  duration = 26,
  variant,
}: {
  items: OfferItem[];
  reverse?: boolean;
  duration?: number;
  variant: 'primary' | 'secondary';
}) {
  const repeated = [...items, ...items, ...items];

  return (
    <div className="flex overflow-hidden select-none">
      <motion.div
        className="flex shrink-0 items-stretch"
        animate={{ x: reverse ? ['-33.333%', '0%'] : ['0%', '-33.333%'] }}
        transition={{
          x: {
            repeat: Infinity,
            repeatType: 'loop',
            duration,
            ease: 'linear',
          },
        }}
      >
        {repeated.map((item, idx) => {
          const style = SWATCH_STYLES[item.swatch];
          return (
            <Link
              key={`${item.label}-${idx}`}
              href={item.href ?? '/shop'}
              className={`flex items-center gap-2 border-r px-3.5 transition-opacity hover:opacity-90 sm:gap-4 sm:px-8 ${
                variant === 'primary'
                  ? 'py-1 sm:py-3'
                  : 'py-0.5 sm:py-2'
              } ${style.bg} ${style.text} ${style.border}`}
            >
              <MarkerIcon marker={item.marker} className={style.marker} />
              <span
                className={
                  variant === 'primary'
                    ? 'whitespace-nowrap text-xs font-black italic tracking-[0.04em] uppercase sm:text-3xl'
                    : 'whitespace-nowrap font-mono text-[9px] font-bold tracking-[0.16em] uppercase sm:text-xs sm:tracking-[0.24em]'
                }
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </motion.div>
    </div>
  );
}

export default function OfferRibbonSlider({
  primaryOffers = DEFAULT_PRIMARY,
  secondaryOffers = DEFAULT_SECONDARY,
}: OfferRibbonSliderProps) {
  return (
    <section
      aria-label="Current grocery offers"
      className="relative w-full overflow-x-clip py-3 sm:py-8"
    >
      <div className="-mx-12 flex rotate-[1.7deg] flex-col border-y border-[#394d22]/25 shadow-[0_8px_20px_rgba(57,77,34,0.12)] sm:-mx-16 sm:border-y-2">
        <SegmentedMarqueeTrack
          items={primaryOffers}
          duration={24}
          variant="primary"
        />

        <div className="h-[2px] w-full bg-[#FFFDF5] sm:h-[3px]" />

        <SegmentedMarqueeTrack
          items={secondaryOffers}
          reverse
          duration={32}
          variant="secondary"
        />
      </div>
    </section>
  );
}