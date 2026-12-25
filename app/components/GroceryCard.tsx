'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Minus, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { authClient } from '../../lib/authClient';
import type { Product } from '../../types/product';

interface GroceryCardProps {
  product: Product;
  index?: number;
  reservedInCart?: number;
  onAddToCart?: (product: Product, qty?: number) => void;
  onAddQuantityToCart?: (product: Product, qty: number) => void;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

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
  reservedInCart = 0,
  onAddToCart,
  onAddQuantityToCart,
}: GroceryCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: sessionData } = authClient.useSession();

  const [hasBackendUser, setHasBackendUser] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!res.ok) {
          if (active) setHasBackendUser(false);
          return;
        }
        const data = await res.json().catch(() => null);
        if (active) setHasBackendUser(Boolean(data?.user));
      } catch {
        if (active) setHasBackendUser(false);
      }
    }

    checkAuth();

    const onAuthChanged = () => checkAuth();
    window.addEventListener('greenbasket-auth-changed', onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener('greenbasket-auth-changed', onAuthChanged);
    };
  }, [pathname, sessionData?.user?.id]);

  const isAuthenticated = Boolean(hasBackendUser || sessionData?.user);

  const redirectToSignIn = () => {
    const target = pathname && pathname.startsWith('/') ? pathname : '/shop';
    toast('Sign in to add items to your cart.', { icon: '🧺' });
    router.push(`/sign-in?redirect=${encodeURIComponent(target)}`);
  };

  const hasDiscount =
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;

  const unitPrice = hasDiscount ? product.discountPrice! : product.price;

  const discountPct = hasDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const dbStock = Math.max(0, Number(product.stock ?? 0));
  const reserved = Math.max(0, Number(reservedInCart || 0));
  const maxSelectable = Math.max(0, dbStock - reserved);

  const isOut = dbStock <= 0;
  const isCartCapped = !isOut && maxSelectable <= 0;
  const isLow = !isOut && dbStock <= 10;

  const [pickerOpen, setPickerOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [inputValue, setInputValue] = useState('1');

  useEffect(() => {
    if (!isAuthenticated || isOut || isCartCapped) {
      setPickerOpen(false);
      setQuantity(1);
      setInputValue('1');
    } else if (quantity > maxSelectable) {
      setQuantity(maxSelectable);
      setInputValue(String(maxSelectable));
    }
  }, [isAuthenticated, isOut, isCartCapped, maxSelectable, quantity]);

  const clampQty = (raw: number) => {
    if (maxSelectable <= 0) return 0;
    if (!Number.isFinite(raw) || raw < 1) return 1;
    return Math.min(maxSelectable, Math.floor(raw));
  };

  const updateQuantity = (nextQty: number) => {
    const clamped = clampQty(nextQty);
    setQuantity(clamped);
    setInputValue(String(clamped));
  };

  const handleOpenPicker = () => {
    if (!isAuthenticated) {
      redirectToSignIn();
      return;
    }
    if (isOut || isCartCapped) return;
    setQuantity(1);
    setInputValue('1');
    setPickerOpen(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/[^\d]/g, '');
    setInputValue(digitsOnly);

    if (!digitsOnly || maxSelectable <= 0) return;
    const parsed = parseInt(digitsOnly, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      const clamped = Math.min(maxSelectable, parsed);
      setQuantity(clamped);
      if (parsed > maxSelectable) {
        setInputValue(String(clamped));
      }
    }
  };

  const handleInputBlur = () => {
    if (maxSelectable <= 0) return;
    const parsed = parseInt(inputValue, 10);
    updateQuantity(Number.isFinite(parsed) && parsed >= 1 ? parsed : 1);
  };

  const handleConfirmAdd = () => {
    if (!isAuthenticated) {
      redirectToSignIn();
      return;
    }
    if (isOut || isCartCapped || maxSelectable <= 0) return;
    const finalQty = clampQty(parseInt(inputValue, 10) || quantity);
    if (finalQty <= 0) return;

    if (onAddQuantityToCart) {
      onAddQuantityToCart(product, finalQty);
    } else if (onAddToCart) {
      onAddToCart(product, finalQty);
    }

    setPickerOpen(false);
    setQuantity(1);
    setInputValue('1');
  };

  const lineTotal = unitPrice * quantity;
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
                  : isCartCapped
                    ? 'bg-[#394d22]/15 text-[#394d22]'
                    : isLow
                      ? 'bg-[#e5b83b]/35 text-[#2b2a16]'
                      : 'bg-[#4f772d]/15 text-[#394d22]'
              }`}
            >
              {isOut
                ? 'OUT OF STOCK'
                : isCartCapped
                  ? 'ALL IN CART'
                  : isLow
                    ? `${maxSelectable} left`
                    : 'In stock'}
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

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 rounded-full border border-[#394d22]/15 bg-[#FFFDF5] px-3.5 py-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-black text-[#2b2a16]">৳{unitPrice}</span>
              {hasDiscount && (
                <span className="font-mono text-xs text-[#556B2F]/55 line-through">
                  ৳{product.price}
                </span>
              )}
            </div>

            {!pickerOpen ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                disabled={isOut || (isAuthenticated && isCartCapped)}
                onClick={handleOpenPicker}
                className="cursor-pointer rounded-full bg-[#556B2F] px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[#FFFDF5] uppercase transition-colors hover:bg-[#de5b2d] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isOut
                  ? 'OUT OF STOCK'
                  : !isAuthenticated
                    ? 'Sign in to add'
                    : isCartCapped
                      ? 'IN CART'
                      : '+ Cart'}
              </motion.button>
            ) : (
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close amount controller"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#394d22]/20 bg-[#eef3e2] text-[#394d22] transition-colors hover:bg-[#de5b2d] hover:text-[#FFFDF5]"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <AnimatePresence initial={false}>
            {pickerOpen && isAuthenticated && !isOut && !isCartCapped && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="space-y-2.5 rounded-2xl border-2 border-[#394d22]/20 bg-[#eef3e2]/75 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center rounded-full border border-[#394d22]/25 bg-[#FFFDF5] p-0.5">
                      <button
                        type="button"
                        disabled={quantity <= 1}
                        onClick={() => updateQuantity(quantity - 1)}
                        aria-label="Decrease quantity"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#394d22] transition-colors hover:bg-[#eef3e2] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Minus size={13} />
                      </button>

                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`Quantity for ${product.name}`}
                        value={inputValue}
                        onChange={handleInputChange}
                        onBlur={handleInputBlur}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmAdd();
                          }
                        }}
                        className="w-12 bg-transparent text-center font-mono text-xs font-black text-[#2b2a16] outline-none"
                      />

                      <button
                        type="button"
                        disabled={quantity >= maxSelectable}
                        onClick={() => updateQuantity(quantity + 1)}
                        aria-label="Increase quantity"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#394d22] transition-colors hover:bg-[#eef3e2] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="block font-mono text-[9px] font-bold tracking-wider text-[#556B2F] uppercase">
                        Subtotal
                      </span>
                      <span className="font-mono text-sm font-black text-[#2b2a16]">
                        ৳{lineTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={handleConfirmAdd}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#de5b2d] px-4 py-2 font-mono text-[11px] font-bold tracking-[0.12em] text-[#FFFDF5] uppercase shadow-sm transition-colors hover:bg-[#556B2F]"
                  >
                    <Check size={13} />
                    <span>Add {quantity} to Cart · ৳{lineTotal.toLocaleString()}</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.article>
  );
}