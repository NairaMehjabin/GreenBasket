'use client';

import React, { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  AlertCircle,
} from 'lucide-react';
import type { Product } from '@/types/product';

interface PageProps {
  params: Promise<{ id: string }>;
}

const CART_UPDATED_EVENT = 'greenbasket:cart-updated';

function ProductDetailLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDF5] px-6 pt-28 text-[#2b2a16]">
      <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#556B2F]" />
      <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#556B2F]/75 uppercase">
        Opening crate details...
      </p>
    </div>
  );
}

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  const keys = ['greenbasket_token', 'token', 'auth_token', 'accessToken'];
  for (const key of keys) {
    const val = window.localStorage.getItem(key);
    if (val && val.trim()) {
      return val.replace(/^Bearer\s+/i, '').trim();
    }
  }
  return null;
}

function ProductDetailContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const pathname = usePathname();

  const [mounted, setMounted] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Requirement: if not logged in, redirect to Login and return to this Product Details page
  useEffect(() => {
    if (!mounted || !id) return;

    const apiBase = process.env.NEXT_PUBLIC_API_URL;
    const token = getAuthToken();

    if (!token) {
      const target = pathname || `/products/${id}`;
      router.replace(`/login?redirect=${encodeURIComponent(target)}`);
      return;
    }

    let cancelled = false;

    async function verifySession() {
      if (!apiBase) {
        if (!cancelled) setAuthChecked(true);
        return;
      }

      try {
        const res = await fetch(`${apiBase}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 && !cancelled) {
          const target = pathname || `/products/${id}`;
          router.replace(`/login?redirect=${encodeURIComponent(target)}`);
          return;
        }
      } catch {
        // Keep local token fallback if /api/auth/me is still being wired
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [mounted, id, pathname, router]);

  useEffect(() => {
    if (!mounted || !authChecked || !id) return;

    const apiBase = process.env.NEXT_PUBLIC_API_URL;
    if (!apiBase) {
      setError('NEXT_PUBLIC_API_URL is not configured.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadProduct() {
      try {
        setLoading(true);
        setError(null);
        setActiveImageIndex(0);
        setQuantity(1);

        const res = await fetch(`${apiBase}/api/products/${encodeURIComponent(id)}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.product) {
          throw new Error(data?.message || `Product not found (${res.status})`);
        }

        if (!cancelled) {
          setProduct(data.product as Product);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Could not load product.';
          setError(msg);
          toast.error(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProduct();
    return () => {
      cancelled = true;
    };
  }, [mounted, authChecked, id]);

  const handleAddToCart = async () => {
    if (!product || product.stock <= 0) return;
    const apiBase = process.env.NEXT_PUBLIC_API_URL;
    const token = getAuthToken();

    if (!token) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || `/products/${id}`)}`);
      return;
    }

    try {
      setAddingToCart(true);
      const qty = Math.min(Math.max(1, quantity), product.stock);

      if (apiBase) {
        const res = await fetch(`${apiBase}/api/cart/items`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productId: product._id, quantity: qty }),
        });

        if (res.status === 401) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname || `/products/${id}`)}`);
          return;
        }

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.message || 'Failed to add item to cart.');
        }
      }

      // Sync navbar cart count immediately
      const raw = window.localStorage.getItem('greenbasket_cart');
      const existing: Array<{ productId: string; quantity: number }> = raw ? JSON.parse(raw) : [];
      const idx = existing.findIndex((item) => item.productId === product._id);
      if (idx > -1) {
        existing[idx].quantity = Math.min(product.stock, existing[idx].quantity + qty);
      } else {
        existing.push({ productId: product._id, quantity: qty });
      }
      window.localStorage.setItem('greenbasket_cart', JSON.stringify(existing));
      window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: existing }));

      toast.success(`Added ${qty} × ${product.name} to cart.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add to cart.');
    } finally {
      setAddingToCart(false);
    }
  };

  if (!mounted || !authChecked || loading) {
    return <ProductDetailLoadingScreen />;
  }

  if (error || !product) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDF5] px-6 pt-28 text-center text-[#2b2a16]">
        <div className="max-w-md rounded-[2rem] border-2 border-[#394d22]/25 bg-[#FFFDF5] p-8 shadow-[0_10px_0_#e6ecd8]">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-[#de5b2d]" />
          <h1 className="text-2xl font-black">Grocery not found</h1>
          <p className="mt-2 font-mono text-xs text-[#556B2F]">
            {error || 'This item is no longer available in the catalog.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/"
              className="rounded-full border-2 border-[#394d22] px-5 py-2 font-mono text-xs font-bold uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
            >
              Home
            </Link>
            <Link
              href="/shop"
              className="rounded-full bg-[#de5b2d] px-5 py-2 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#556B2F]"
            >
              Shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const gallery = [product.imageUrl].filter(Boolean);
  const activeImage = gallery[activeImageIndex] || product.imageUrl;

  const hasDiscount =
    typeof product.discountPrice === 'number' &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;

  const discountPct = hasDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const isOut = product.stock <= 0;
  const isLow = product.stock > 0 && product.stock <= 10;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#FFFDF5] pt-24 pb-20 text-[#2b2a16] sm:pt-28">
      {/* Subtle Riso Grid + Soft Harvest Glows */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(57, 77, 34, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(57, 77, 34, 0.045) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
          className="absolute inset-0"
        />
        <div
          style={{
            background: 'radial-gradient(circle, rgba(229, 184, 59, 0.22) 0%, transparent 72%)',
          }}
          className="absolute -top-24 -left-24 h-96 w-96 rounded-full blur-3xl"
        />
        <div
          style={{
            background: 'radial-gradient(circle, rgba(222, 91, 45, 0.16) 0%, transparent 72%)',
          }}
          className="absolute top-1/3 -right-24 h-[420px] w-[420px] rounded-full blur-3xl"
        />
      </div>

      {/* Top Action Bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/shop"
          className="group inline-flex items-center gap-2.5 font-mono text-xs font-bold tracking-wider uppercase"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#394d22] bg-[#FFFDF5] transition group-hover:bg-[#556B2F] group-hover:text-[#FFFDF5]">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span className="rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-4 py-1.5">
            Back to Shop
          </span>
        </Link>

        <span className="rounded-full border-2 border-[#394d22] bg-[#e5b83b]/35 px-4 py-1 font-mono text-[11px] font-bold tracking-wider text-[#2b2a16] uppercase">
          {product.category}
        </span>
      </div>

      {/* Main Split Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-grow px-4 py-8 sm:px-6 md:py-12">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
          {/* Left Visual Crate */}
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="rounded-[2.4rem] border-[2.5px] border-[#556B2F] bg-[#FFFDF5] p-4 shadow-[0_12px_0_#e6ecd8] sm:p-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.8rem] border-2 border-[#394d22]/20 bg-[#f3efe2]">
                <img
                  src={activeImage}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
                {hasDiscount && (
                  <span className="absolute top-3 right-3 rounded-full border-2 border-[#FFFDF5] bg-[#de5b2d] px-3 py-1 font-mono text-xs font-black text-[#FFFDF5] uppercase">
                    -{discountPct}% OFF
                  </span>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1">
                  {gallery.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-2xl border-2 transition ${
                        idx === activeImageIndex
                          ? 'border-[#556B2F]'
                          : 'border-[#394d22]/20 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt={`View ${idx + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#394d22]/25 pt-3.5">
                <span className="font-mono text-xs font-bold tracking-wider text-[#556B2F] uppercase">
                  Price per {product.unit}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-[#2b2a16]">
                    ৳{hasDiscount ? product.discountPrice : product.price}
                  </span>
                  {hasDiscount && (
                    <span className="font-mono text-sm text-[#556B2F]/60 line-through">
                      ৳{product.price}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Info & Cart Actions */}
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-5 md:space-y-6"
          >
            <div>
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#556B2F]/35 bg-[#e6ecd8]/70 px-3.5 py-1 font-mono text-[10px] font-bold tracking-wider text-[#394d22] uppercase">
                <Sparkles className="h-3 w-3 text-[#de5b2d]" />
                <span>{product.category}</span>
              </div>

              <h1 className="text-4xl font-black tracking-tight text-[#2b2a16] sm:text-5xl">
                {product.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-2.5 font-mono text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-1.5 text-[#556B2F]">
                  <Package className="h-3.5 w-3.5 text-[#de5b2d]" />
                  Unit: {product.unit}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 ${
                    isOut
                      ? 'border-[#de5b2d]/40 bg-[#de5b2d]/10 text-[#de5b2d]'
                      : isLow
                        ? 'border-[#e5b83b] bg-[#e5b83b]/30 text-[#2b2a16]'
                        : 'border-[#556B2F]/35 bg-[#4f772d]/10 text-[#394d22]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isOut ? 'Out of Stock' : isLow ? `Low Stock (${product.stock} left)` : `In Stock (${product.stock})`}
                </span>
              </div>
            </div>

            <p className="text-base leading-relaxed text-[#2b2a16]/85 sm:text-lg">
              {product.description || 'Freshly stocked grocery item ready for home delivery.'}
            </p>

            {/* Store Info Card */}
            <div className="flex items-center justify-between gap-4 rounded-[1.5rem] border-2 border-[#394d22]/25 bg-[#f4f7ee] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] text-[#556B2F]">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <span className="block font-mono text-[10px] font-bold tracking-[0.18em] text-[#556B2F] uppercase">
                    Fulfilled By
                  </span>
                  <p className="text-sm font-black text-[#2b2a16]">{product.storeName}</p>
                </div>
              </div>
              <Link
                href={`/shop?storeId=${encodeURIComponent(product.storeId)}`}
                className="rounded-full border border-[#394d22] bg-[#FFFDF5] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
              >
                More from store
              </Link>
            </div>

            {/* Quantity + Add to Cart */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-2 py-1.5">
                <button
                  type="button"
                  disabled={isOut || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#394d22] transition hover:bg-[#e6ecd8] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm font-black">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={isOut || quantity >= product.stock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#394d22] transition hover:bg-[#e6ecd8] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOut || addingToCart}
                onClick={handleAddToCart}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#394d22] bg-[#556B2F] px-6 py-3.5 font-mono text-xs font-black tracking-[0.14em] text-[#FFFDF5] uppercase shadow-[0_4px_0_#394d22] transition hover:-translate-y-0.5 hover:bg-[#de5b2d] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {addingToCart ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Adding...</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    <span>{isOut ? 'Out of Stock' : 'Add to Cart'}</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

export default function ProductDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<ProductDetailLoadingScreen />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}