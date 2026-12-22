'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import type { Product } from './types/product';

interface GroceryCardProps {
  product: Product;
  index?: number;
  onAddToCart?: (product: Product) => void;
}

type GroceryShape = 'apple' | 'loaf' | 'bottle' | 'berry';

function resolveShape(category: string, index: number): GroceryShape {
  const cat = category.toLowerCase();
  if (cat.includes('bread') || cat.includes('bakery')) return 'loaf';
  if (cat.includes('drink') || cat.includes('dairy') || cat.includes('milk')) return 'bottle';
  if (cat.includes('fruit')) return index % 2 === 0 ? 'apple' : 'berry';
  const cycle: GroceryShape[] = ['apple', 'loaf', 'bottle', 'berry'];
  return cycle[index % cycle.length];
}

const SHAPE_CONFIG: Record<
  GroceryShape,
  {
    shellRadius: string;
    photoRadius: string;
    tintBg: string;
    borderColor: string;
    shadowColor: string;
  }
> = {
  apple: {
    shellRadius: 'rounded-[2.4rem_2.4rem_3.1rem_3.1rem]',
    photoRadius: 'rounded-[1.8rem_1.8rem_2.2rem_2.2rem]',
    tintBg: 'bg-[#FFFDF5]',
    borderColor: 'border-[#556B2F]',
    shadowColor: 'shadow-[0_10px_0_#e6ecd8]',
  },
  berry: {
    shellRadius: 'rounded-[2.9rem_2.9rem_2.4rem_2.4rem]',
    photoRadius: 'rounded-[2.2rem_2.2rem_1.6rem_1.6rem]',
    tintBg: 'bg-[#fff9f5]',
    borderColor: 'border-[#de5b2d]',
    shadowColor: 'shadow-[0_10px_0_#fae3d9]',
  },
  loaf: {
    shellRadius: 'rounded-t-[3.6rem] rounded-b-[1.9rem]',
    photoRadius: 'rounded-t-[2.8rem] rounded-b-[1.25rem]',
    tintBg: 'bg-[#fffcf2]',
    borderColor: 'border-[#d48b2a]',
    shadowColor: 'shadow-[0_10px_0_#f7ebd2]',
  },
  bottle: {
    shellRadius: 'rounded-t-[3.2rem] rounded-b-[2.2rem]',
    photoRadius: 'rounded-t-[2.4rem] rounded-b-[1.5rem]',
    tintBg: 'bg-[#f8fbf4]',
    borderColor: 'border-[#4f772d]',
    shadowColor: 'shadow-[0_10px_0_#e2edd8]',
  },
};

function GroceryCrown({ shape }: { shape: GroceryShape }) {
  if (shape === 'apple') {
    return (
      <svg
        viewBox="0 0 80 28"
        aria-hidden="true"
        className="pointer-events-none mx-auto -mb-1 h-7 w-20"
      >
        <path
          d="M40 26 C40 16, 43 9, 49 4"
          fill="none"
          stroke="#6b4423"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M41 16 C31 14, 24 8, 28 4 C34 2, 41 8, 41 16 Z"
          fill="#556B2F"
          stroke="#394d22"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (shape === 'berry') {
    return (
      <svg
        viewBox="0 0 80 28"
        aria-hidden="true"
        className="pointer-events-none mx-auto -mb-1 h-7 w-20"
      >
        <path
          d="M32 25 C34 15, 39 9, 44 4 M48 25 C46 15, 45 9, 44 4"
          fill="none"
          stroke="#4f772d"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M44 4 C51 3, 57 6, 55 11 C51 12, 46 9, 44 4 Z"
          fill="#e5b83b"
          stroke="#394d22"
          strokeWidth="1.4"
        />
      </svg>
    );
  }

  if (shape === 'loaf') {
    return (
      <div
        aria-hidden="true"
        className="mx-auto -mb-1.5 flex h-5 w-24 items-center justify-center gap-2 rounded-t-full border-2 border-b-0 border-[#d48b2a] bg-[#f5d08a]"
      >
        <span className="h-1 w-3 rotate-[-18deg] rounded-full bg-[#b96b18]/60" />
        <span className="h-1 w-3 rotate-[-18deg] rounded-full bg-[#b96b18]/60" />
        <span className="h-1 w-3 rotate-[-18deg] rounded-full bg-[#b96b18]/60" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mx-auto -mb-1.5 flex h-5 w-14 items-center justify-evenly rounded-t-xl border-2 border-b-0 border-[#394d22] bg-[#de5b2d] px-1.5"
    >
      <span className="h-2.5 w-[2px] rounded-full bg-[#FFFDF5]/70" />
      <span className="h-2.5 w-[2px] rounded-full bg-[#FFFDF5]/70" />
      <span className="h-2.5 w-[2px] rounded-full bg-[#FFFDF5]/70" />
      <span className="h-2.5 w-[2px] rounded-full bg-[#FFFDF5]/70" />
    </div>
  );
}

export default function GroceryCard({
  product,
  index = 0,
  onAddToCart,
}: GroceryCardProps) {
  const hasDiscount =
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;

  const discountPct = hasDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const isOut = Number(product.stock ?? 0) <= 0;
  const isLow = !isOut && product.stock <= 10;

  const shape = resolveShape(product.category, index);
  const cfg = SHAPE_CONFIG[shape];

  return (
    <motion.article
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20, delay: Math.min(index * 0.05, 0.25) }}
      whileHover={{ y: -6, scale: 1.015 }}
      className="group flex h-full flex-col pt-1"
    >
      <GroceryCrown shape={shape} />

      <div
        className={`relative flex flex-1 flex-col justify-between border-[2.5px] p-4 transition-shadow duration-300 ${cfg.shellRadius} ${cfg.tintBg} ${cfg.borderColor} ${cfg.shadowColor} group-hover:shadow-[0_14px_0_#d9e3c3]`}
      >
        {isOut && (
          <div
            aria-label="Out of stock"
            className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#FFFDF5]/60 backdrop-blur-[1px] ${cfg.shellRadius}`}
          >
            <span className="-rotate-6 rounded-xl border-[3px] border-[#9b2c2c] bg-[#9b2c2c] px-5 py-1.5 font-mono text-xs font-black tracking-[0.22em] text-[#FFFDF5] uppercase shadow-[4px_4px_0px_0px_#2b2a16]">
              OUT OF STOCK
            </span>
          </div>
        )}

        <div>
          <Link
            href={`/products/${product._id}`}
            className={`relative block aspect-[4/3] w-full overflow-hidden border-2 border-[#394d22]/20 bg-[#f3efe2] ${cfg.photoRadius}`}
          >
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />

            {hasDiscount && (
              <span className="absolute top-2.5 right-2.5 rounded-full border-2 border-[#FFFDF5] bg-[#de5b2d] px-2.5 py-0.5 font-mono text-[10px] font-black tracking-wider text-[#FFFDF5] uppercase shadow-sm">
                -{discountPct}%
              </span>
            )}

            <span className="absolute bottom-2.5 left-2.5 rounded-full border border-[#394d22]/30 bg-[#FFFDF5]/95 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[#556B2F] uppercase">
              {product.category}
            </span>
          </Link>

          <div className="mt-3.5 flex items-center justify-between gap-2 px-1">
            <span className="truncate font-mono text-[11px] font-semibold text-[#556B2F]/85">
              {product.storeName}
            </span>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                isOut
                  ? 'bg-[#de5b2d]/15 text-[#de5b2d]'
                  : isLow
                    ? 'bg-[#e5b83b]/35 text-[#2b2a16]'
                    : 'bg-[#4f772d]/15 text-[#394d22]'
              }`}
            >
              {isOut ? 'OUT OF STOCK' : isLow ? `${product.stock} left` : 'In stock'}
            </span>
          </div>

          <div className="mt-1.5 px-1">
            <Link href={`/products/${product._id}`} className="block">
              <h3 className="line-clamp-1 text-lg font-black tracking-tight text-[#2b2a16] transition-colors group-hover:text-[#de5b2d]">
                {product.name}
              </h3>
            </Link>
            <p className="font-mono text-xs text-[#556B2F]/75">{product.unit}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-full border border-[#394d22]/15 bg-[#FFFDF5] px-3.5 py-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-black text-[#2b2a16]">
              ৳{hasDiscount ? product.discountPrice : product.price}
            </span>
            {hasDiscount && (
              <span className="font-mono text-xs text-[#556B2F]/55 line-through">
                ৳{product.price}
              </span>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            disabled={isOut}
            onClick={() => onAddToCart?.(product)}
            className="cursor-pointer rounded-full bg-[#556B2F] px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#FFFDF5] uppercase transition-colors hover:bg-[#de5b2d] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isOut ? 'OUT OF STOCK' : '+ Cart'}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}