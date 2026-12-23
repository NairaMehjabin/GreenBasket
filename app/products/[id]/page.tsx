'use client';

import React, { Suspense, use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Package,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Store,
  AlertCircle,
} from 'lucide-react';
import type { Product } from '@/types/product';

interface PageProps {
  params: Promise<{ id: string }>;
}

const CART_STORAGE_KEY = 'greenbasket_cart_items';
const CART_UPDATED_EVENT = 'greenbasket-cart-updated';
const CART_OPEN_EVENT = 'greenbasket-cart-open';

interface StoredCartItem {
  _id: string;
  productId: string;
  name: string;
  storeName?: string;
  unit?: string;
  price: number;
  image: string;
  qty: number;
}

interface SessionUserInfo {
  role: string;
  storeName?: string;
}

const GLYPHS = [' ', '·', '△', '▽', '☆', '○', 'C', 'Z', 'N', '@', '#'];
const OFF_WHITE = '#FFFDF5';
const CELL_SIZE = 6;

interface TileConfig {
  src: string;
  width: number;
  tiltDeg: number;
  getPosition: (w: number, h: number, tileWidth: number, tileHeight: number) => {
    x: number;
    y: number;
  };
}

const GROCERY_TILE_CONFIGS: TileConfig[] = [
  {
    src: '/assets/strawberry-milk.png',
    width: 215,
    tiltDeg: -8.5,
    getPosition: () => ({ x: 12, y: 156 }),
  },
  {
    src: '/assets/cherry.png',
    width: 195,
    tiltDeg: 6.5,
    getPosition: (w) => ({
      x: Math.min(Math.max(240, w * 0.62), w - 215),
      y: 118,
    }),
  },
  {
    src: '/assets/spinach.png',
    width: 300,
    tiltDeg: -4.5,
    getPosition: (_w, h, _tw, th) => ({ x: 48, y: Math.max(148, h - th - 48) }),
  },
  {
    src: '/assets/pear.png',
    width: 300,
    tiltDeg: 7.5,
    getPosition: (w, h, tw, th) => ({
      x: Math.max(36, w - tw - 44),
      y: Math.max(148, h - th - 40),
    }),
  },
];

interface AsciiCell {
  x: number;
  y: number;
  char: string;
  color: string;
  haloColor: string;
  isDense: boolean;
}

interface AsciiTile {
  cells: AsciiCell[];
  width: number;
  height: number;
  baseTiltRad: number;
  swayAmpRad: number;
  swaySpeed: number;
  phase: number;
  getPosition: TileConfig['getPosition'];
}

function popColor(r: number, g: number, b: number): { ink: string; halo: string } {
  const gray = (r + g + b) / 3;
  const satBoost = 2.25;
  const sr = gray + (r - gray) * satBoost;
  const sg = gray + (g - gray) * satBoost;
  const sb = gray + (b - gray) * satBoost;

  const contrastLift = (v: number) => {
    const norm = Math.max(0, Math.min(255, v)) / 255;
    const sCurve =
      norm < 0.5
        ? Math.pow(norm * 2, 1.35) * 0.5
        : 1 - Math.pow((1 - norm) * 2, 1.35) * 0.5;
    const boosted = Math.max(0.03, Math.min(1, sCurve * 1.12 - 0.04));
    return Math.round(boosted * 255);
  };

  const ir = contrastLift(sr);
  const ig = contrastLift(sg);
  const ib = contrastLift(sb);

  const hr = Math.min(255, Math.round(ir * 0.14 + 255 * 0.86));
  const hg = Math.min(255, Math.round(ig * 0.14 + 253 * 0.86));
  const hb = Math.min(255, Math.round(ib * 0.14 + 245 * 0.86));

  return {
    ink: `rgb(${ir}, ${ig}, ${ib})`,
    halo: `rgb(${hr}, ${hg}, ${hb})`,
  };
}

function buildAsciiCellsFromImage(img: HTMLImageElement, targetWidth: number): {
  cells: AsciiCell[];
  width: number;
  height: number;
} {
  const aspect = img.height / img.width || 1;
  const width = targetWidth;
  const height = Math.max(90, Math.round(width * aspect));

  const cols = Math.floor(width / CELL_SIZE);
  const rows = Math.floor(height / CELL_SIZE);

  const offCanvas = document.createElement('canvas');
  offCanvas.width = cols;
  offCanvas.height = rows;
  const offCtx = offCanvas.getContext('2d');
  if (!offCtx) return { cells: [], width, height };

  offCtx.drawImage(img, 0, 0, cols, rows);
  const data = offCtx.getImageData(0, 0, cols, rows).data;

  const cells: AsciiCell[] = [];

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];

      if (a < 128) continue;
      if (r > 232 && g > 226 && b > 210) continue;

      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      const darkness = Math.pow(1 - brightness / 255, 0.85);
      const glyphIdx = Math.min(
        GLYPHS.length - 1,
        Math.max(1, Math.floor(darkness * GLYPHS.length))
      );

      const palette = popColor(r, g, b);
      cells.push({
        x: x * CELL_SIZE + CELL_SIZE / 2,
        y: y * CELL_SIZE + CELL_SIZE / 2,
        char: GLYPHS[glyphIdx],
        color: palette.ink,
        haloColor: palette.halo,
        isDense: glyphIdx >= 6,
      });
    }
  }

  return { cells, width, height };
}

function GroceryAsciiBgCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    let tiles: AsciiTile[] = [];

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      if (cancelled) return;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      if (tiles.length > 0) {
        ctx.font = '800 6.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.4;

        for (const tile of tiles) {
          const pos = tile.getPosition(w, h, tile.width, tile.height);
          const swayAngle =
            tile.baseTiltRad + Math.sin(now * tile.swaySpeed + tile.phase) * tile.swayAmpRad;
          const swayY = Math.cos(now * tile.swaySpeed * 0.85 + tile.phase) * 4;

          ctx.save();
          ctx.translate(pos.x + tile.width / 2, pos.y + tile.height / 2 + swayY);
          ctx.rotate(swayAngle);
          ctx.translate(-tile.width / 2, -tile.height / 2);

          for (let i = 0; i < tile.cells.length; i++) {
            const c = tile.cells[i];
            ctx.globalAlpha = 0.82;
            ctx.strokeStyle = c.haloColor;
            ctx.strokeText(c.char, c.x, c.y);

            ctx.globalAlpha = 0.96;
            ctx.fillStyle = c.color;
            ctx.fillText(c.char, c.x, c.y);

            if (c.isDense) {
              ctx.globalAlpha = 0.62;
              ctx.fillText(c.char, c.x + 0.5, c.y + 0.4);
            }
          }
          ctx.restore();
        }

        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    Promise.all(
      GROCERY_TILE_CONFIGS.map(
        (cfg, i) =>
          new Promise<AsciiTile | null>((resolve) => {
            const img = new Image();
            img.onload = () => {
              const built = buildAsciiCellsFromImage(img, cfg.width);
              if (built.cells.length === 0) return resolve(null);
              resolve({
                ...built,
                baseTiltRad: (cfg.tiltDeg * Math.PI) / 180,
                swayAmpRad: (1.6 * Math.PI) / 180,
                swaySpeed: 0.0011 + (i % 3) * 0.00022,
                phase: i * 1.45,
                getPosition: cfg.getPosition,
              });
            };
            img.onerror = () => resolve(null);
            img.src = cfg.src;
          })
      )
    ).then((results) => {
      if (cancelled) return;
      tiles = results.filter((r): r is AsciiTile => r !== null);
    });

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
      className="pointer-events-none fixed inset-0 z-0 select-none bg-transparent"
    />
  );
}

function ProductDetailLoadingScreen() {
  return (
    <div
      style={{ backgroundColor: OFF_WHITE }}
      className="relative flex min-h-screen flex-col items-center justify-center px-6 pt-36 text-[#2b2a16] sm:pt-44"
    >
      <GroceryAsciiBgCanvas />
      <motion.div
        animate={{
          rotate: [0, -10, 10, -6, 6, 0],
          scale: [1, 1.12, 0.94, 1.08, 1],
          y: [0, -12, 2, -8, 0],
        }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        className="relative z-10 flex flex-col items-center"
      >
        <Loader2 className="mb-3 h-9 w-9 animate-spin text-[#556B2F]" />
        <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#556B2F]/80 uppercase">
          Opening crate details...
        </p>
      </motion.div>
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

function extractStoreName(raw: Record<string, unknown>): string {
  const candidates = [raw.storeName, raw.assignedStore, raw.assignedStoreName, raw.store];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return c.trim();
  }
  return '';
}

function extractProduct(data: unknown): Product | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as { product?: Product; data?: Product };
  if (obj.product && typeof obj.product === 'object') return obj.product;
  if (obj.data && typeof obj.data === 'object') return obj.data;
  if ('_id' in obj && 'name' in obj) return obj as unknown as Product;
  return null;
}

function ProductDetailContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const pathname = usePathname();

  const [mounted, setMounted] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUserInfo | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [addingToCart, setAddingToCart] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const springX = useSpring(tiltX, { stiffness: 260, damping: 18 });
  const springY = useSpring(tiltY, { stiffness: 260, damping: 18 });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !id) return;

    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
    const token = getAuthToken();
    const target = pathname || `/products/${id}`;
    const signInHref = `/sign-in?redirect=${encodeURIComponent(target)}`;

    let cancelled = false;

    async function verifySession() {
      if (!apiBase) {
        if (!token) {
          router.replace(signInHref);
          return;
        }
        if (!cancelled) setAuthChecked(true);
        return;
      }

      try {
        const headers: HeadersInit = token
          ? { Authorization: `Bearer ${token}` }
          : {};

        const res = await fetch(`${apiBase}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
          headers,
        });

        if (res.ok) {
          const data = await res.json().catch(() => null);
          const rawUser = (data?.user || data) as Record<string, unknown> | null;
          if (!cancelled && rawUser) {
            setSessionUser({
              role: String(rawUser.role || 'customer').toLowerCase(),
              storeName: extractStoreName(rawUser) || undefined,
            });
          }
          if (!cancelled) setAuthChecked(true);
          return;
        }

        if (res.status === 401 && !cancelled) {
          router.replace(signInHref);
          return;
        }
      } catch {
        // Fallback to local token if /api/auth/me is temporarily unreachable
      }

      if (!cancelled) {
        if (!token) {
          router.replace(signInHref);
        } else {
          setAuthChecked(true);
        }
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [mounted, id, pathname, router]);

  useEffect(() => {
    if (!mounted || !authChecked || !id) return;

    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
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

        const res = await fetch(`${apiBase}/api/products/${encodeURIComponent(id)}`, {
          cache: 'no-store',
          credentials: 'include',
        });
        const data = await res.json().catch(() => null);
        const parsedProduct = extractProduct(data);

        if (!res.ok || !parsedProduct) {
          throw new Error(
            (data as { message?: string } | null)?.message ||
              `Product not found (${res.status})`
          );
        }

        if (!cancelled) {
          setProduct(parsedProduct);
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

  const isStoreManager =
    sessionUser?.role === 'manager' || sessionUser?.role === 'store_manager';
  const ownsThisStore =
    Boolean(isStoreManager) &&
    Boolean(sessionUser?.storeName) &&
    Boolean(product?.storeName) &&
    sessionUser!.storeName!.trim().toLowerCase() === product!.storeName.trim().toLowerCase();
  const blocksOwnStorePurchase = Boolean(
    isStoreManager && (ownsThisStore || !sessionUser?.storeName)
  );

  const handleCrateMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    tiltY.set(px * 14);
    tiltX.set(-py * 14);
  };

  const handleCrateLeave = () => {
    tiltX.set(0);
    tiltY.set(0);
  };

  const handleAddToCart = async () => {
    if (!product || product.stock <= 0) return;

    if (blocksOwnStorePurchase) {
      toast.error('Store managers cannot buy products from their own assigned store.');
      return;
    }

    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
    const token = getAuthToken();
    const signInHref = `/sign-in?redirect=${encodeURIComponent(pathname || `/products/${id}`)}`;

    try {
      setAddingToCart(true);
      setBurstKey((k) => k + 1);
      const qty = 1;
      const effectivePrice =
        typeof product.discountPrice === 'number' &&
        product.discountPrice > 0 &&
        product.discountPrice < product.price
          ? product.discountPrice
          : product.price;

      const cartItem: StoredCartItem = {
        _id: product._id,
        productId: product._id,
        name: product.name,
        storeName: product.storeName,
        unit: product.unit,
        price: effectivePrice,
        image: product.imageUrl || '/assets/spinach.png',
        qty,
      };

      if (apiBase) {
        const headers: HeadersInit = {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };

        const res = await fetch(`${apiBase}/api/cart/items`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ productId: product._id, quantity: qty, item: cartItem }),
        });

        if (res.status === 401) {
          router.replace(signInHref);
          return;
        }

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.message || 'Failed to add item to cart.');
        }
      }

      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const existing: StoredCartItem[] = Array.isArray(parsed) ? parsed : [];
      const idx = existing.findIndex(
        (item) => (item._id || item.productId) === product._id
      );

      if (idx > -1) {
        existing[idx] = {
          ...existing[idx],
          ...cartItem,
          qty: Math.min(product.stock, (existing[idx].qty || 1) + qty),
        };
      } else {
        existing.push(cartItem);
      }

      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(existing));
      window.dispatchEvent(new Event(CART_UPDATED_EVENT));
      window.dispatchEvent(new Event(CART_OPEN_EVENT));

      toast.success(`Added ${product.name} to cart.`);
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
      <div
        style={{ backgroundColor: OFF_WHITE }}
        className="relative flex min-h-screen flex-col items-center justify-center px-6 pt-36 text-center text-[#2b2a16] sm:pt-44"
      >
        <GroceryAsciiBgCanvas />
        <motion.div
          initial={{ opacity: 0, scale: 0.75, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 18 }}
          className="relative z-10 max-w-md rounded-[2.2rem] border-2 border-[#394d22]/25 bg-[#FFFDF5] p-8 shadow-[0_10px_0_#e6ecd8]"
        >
          <motion.div
            animate={{ rotate: [-8, 8, -8] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="mx-auto mb-3 w-fit"
          >
            <AlertCircle className="h-9 w-9 text-[#de5b2d]" />
          </motion.div>
          <h1 className="text-2xl font-black">Grocery not found</h1>
          <p className="mt-2 font-mono text-xs text-[#556B2F]">
            {error || 'This item is no longer available in the catalog.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <motion.div whileHover={{ scale: 1.08, rotate: -2 }} whileTap={{ scale: 0.92 }}>
              <Link
                href="/"
                className="inline-block rounded-full border-2 border-[#394d22] px-5 py-2 font-mono text-xs font-bold uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
              >
                Home
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.08, rotate: 2 }} whileTap={{ scale: 0.92 }}>
              <Link
                href="/shop"
                className="inline-block rounded-full bg-[#de5b2d] px-5 py-2 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#556B2F]"
              >
                Shop
              </Link>
            </motion.div>
          </div>
        </motion.div>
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
    <div
      style={{ backgroundColor: OFF_WHITE }}
      className="relative flex min-h-screen flex-col overflow-x-clip pt-36 pb-20 text-[#2b2a16] sm:pt-44"
    >
      <GroceryAsciiBgCanvas />

      {/* Top Action Bar */}
      <motion.div
        initial={{ opacity: 0, y: -24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 20 }}
        className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 sm:px-6"
      >
        <Link
          href="/shop"
          className="group inline-flex items-center gap-2.5 font-mono text-xs font-bold tracking-wider uppercase"
        >
          <motion.span
            whileHover={{ x: -5, rotate: -14, scale: 1.12 }}
            whileTap={{ scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 460, damping: 16 }}
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#394d22] bg-[#FFFDF5] transition group-hover:bg-[#556B2F] group-hover:text-[#FFFDF5]"
          >
            <ArrowLeft className="h-4 w-4" />
          </motion.span>
          <span className="rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-4 py-1.5 transition group-hover:-translate-y-0.5">
            Back to Shop
          </span>
        </Link>

        <motion.span
          animate={{ rotate: [-2, 2.5, -2], y: [0, -3, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          className="rounded-full border-2 border-[#394d22] bg-[#e5b83b]/35 px-4 py-1 font-mono text-[11px] font-bold tracking-wider text-[#2b2a16] uppercase"
        >
          {product.category}
        </motion.span>
      </motion.div>

      {/* Main Split Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-grow px-4 py-8 sm:px-6 md:py-12">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
          <motion.div
            initial={{ opacity: 0, y: 48, scale: 0.88, rotate: -5 }}
            animate={{ opacity: 1, y: [0, -7, 0], scale: 1, rotate: 0 }}
            transition={{
              opacity: { duration: 0.45 },
              scale: { type: 'spring', stiffness: 250, damping: 17 },
              rotate: { type: 'spring', stiffness: 250, damping: 17 },
              y: { duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.5 },
            }}
            style={{
              perspective: 900,
              rotateX: springX,
              rotateY: springY,
            }}
            onMouseMove={handleCrateMove}
            onMouseLeave={handleCrateLeave}
          >
            <div className="rounded-[2.4rem] border-[2.5px] border-[#556B2F] bg-[#FFFDF5] p-4 shadow-[0_14px_0_#e6ecd8] sm:p-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.8rem] border-2 border-[#394d22]/20 bg-[#f3efe2]">
                <motion.img
                  key={activeImage}
                  src={activeImage}
                  alt={product.name}
                  initial={{ scale: 1.22, rotate: 3, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  whileHover={{ scale: 1.07 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 20 }}
                  className="h-full w-full object-cover"
                />
                {hasDiscount && (
                  <motion.span
                    initial={{ scale: 0, rotate: -28 }}
                    animate={{
                      scale: [1, 1.12, 1],
                      rotate: [-4, 7, -4],
                    }}
                    transition={{
                      scale: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
                      rotate: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                    }}
                    className="absolute top-3 right-3 rounded-full border-2 border-[#FFFDF5] bg-[#de5b2d] px-3.5 py-1 font-mono text-xs font-black text-[#FFFDF5] uppercase shadow-md"
                  >
                    -{discountPct}% OFF
                  </motion.span>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1">
                  {gallery.map((imgUrl, idx) => (
                    <motion.button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      whileHover={{ y: -3, scale: 1.06 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-2xl border-2 transition ${
                        idx === activeImageIndex
                          ? 'border-[#556B2F]'
                          : 'border-[#394d22]/20 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt={`View ${idx + 1}`} className="h-full w-full object-cover" />
                    </motion.button>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#394d22]/25 pt-3.5">
                <span className="font-mono text-xs font-bold tracking-wider text-[#556B2F] uppercase">
                  Price per {product.unit}
                </span>
                <motion.div
                  key={burstKey}
                  initial={{ scale: 1 }}
                  animate={burstKey > 0 ? { scale: [1, 1.25, 0.95, 1.06, 1] } : undefined}
                  transition={{ duration: 0.55 }}
                  className="flex items-baseline gap-2"
                >
                  <span className="text-2xl font-black text-[#2b2a16]">
                    ৳{hasDiscount ? product.discountPrice : product.price}
                  </span>
                  {hasDiscount && (
                    <span className="font-mono text-sm text-[#556B2F]/60 line-through">
                      ৳{product.price}
                    </span>
                  )}
                </motion.div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.09, delayChildren: 0.1 },
              },
            }}
            className="space-y-5 md:space-y-6"
          >
            <div>
              <motion.div
                variants={{
                  hidden: { opacity: 0, x: -24, rotate: -6 },
                  visible: {
                    opacity: 1,
                    x: 0,
                    rotate: 0,
                    transition: { type: 'spring', stiffness: 360, damping: 18 },
                  },
                }}
                whileHover={{ scale: 1.08, rotate: 2 }}
                className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#556B2F]/35 bg-[#e6ecd8]/70 px-3.5 py-1 font-mono text-[10px] font-bold tracking-wider text-[#394d22] uppercase"
              >
                <motion.span
                  animate={{ rotate: [0, 25, -20, 0], scale: [1, 1.25, 1] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Sparkles className="h-3 w-3 text-[#de5b2d]" />
                </motion.span>
                <span>{product.category}</span>
              </motion.div>

              <motion.h1
                variants={{
                  hidden: { opacity: 0, y: 28, skewY: 3 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    skewY: 0,
                    transition: { type: 'spring', stiffness: 280, damping: 20 },
                  },
                }}
                className="text-4xl font-black tracking-tight text-[#2b2a16] sm:text-5xl"
              >
                {product.name}
              </motion.h1>

              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 16 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
                }}
                className="mt-3 flex flex-wrap items-center gap-2.5 font-mono text-xs font-semibold"
              >
                <motion.span
                  whileHover={{ y: -3, rotate: -2 }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-1.5 text-[#556B2F]"
                >
                  <Package className="h-3.5 w-3.5 text-[#de5b2d]" />
                  Unit: {product.unit}
                </motion.span>
                <motion.span
                  whileHover={{ y: -3, rotate: 2 }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 ${
                    isOut
                      ? 'border-[#de5b2d]/40 bg-[#de5b2d]/10 text-[#de5b2d]'
                      : isLow
                        ? 'border-[#e5b83b] bg-[#e5b83b]/30 text-[#2b2a16]'
                        : 'border-[#556B2F]/35 bg-[#4f772d]/10 text-[#394d22]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isOut
                    ? 'Out of Stock'
                    : isLow
                      ? `Low Stock (${product.stock} left)`
                      : `In Stock (${product.stock})`}
                </motion.span>
              </motion.div>
            </div>

            <motion.p
              variants={{
                hidden: { opacity: 0, y: 16 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
              }}
              className="text-base leading-relaxed text-[#2b2a16]/85 sm:text-lg"
            >
              {product.description || 'Freshly stocked grocery item ready for home delivery.'}
            </motion.p>

            <motion.div
              variants={{
                hidden: { opacity: 0, scale: 0.94, y: 18 },
                visible: {
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  transition: { type: 'spring', stiffness: 300, damping: 20 },
                },
              }}
              whileHover={{ y: -4, rotate: -0.6 }}
              className="flex items-center justify-between gap-4 rounded-[1.5rem] border-2 border-[#394d22]/25 bg-[#f4f7ee] p-4"
            >
              <div className="flex items-center gap-3">
                <motion.div
                  whileHover={{ rotate: [0, -12, 12, 0] }}
                  transition={{ duration: 0.5 }}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5] text-[#556B2F]"
                >
                  <Store className="h-5 w-5" />
                </motion.div>
                <div>
                  <span className="block font-mono text-[10px] font-bold tracking-[0.18em] text-[#556B2F] uppercase">
                    Fulfilled By
                  </span>
                  <p className="text-sm font-black text-[#2b2a16]">{product.storeName}</p>
                </div>
              </div>
              <motion.div whileHover={{ scale: 1.07 }} whileTap={{ scale: 0.93 }}>
                <Link
                  href={`/shop?storeId=${encodeURIComponent(product.storeId)}`}
                  className="inline-block rounded-full border border-[#394d22] bg-[#FFFDF5] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                >
                  More from store
                </Link>
              </motion.div>
            </motion.div>

            <motion.div
              variants={{
                hidden: { opacity: 0, y: 24, scale: 0.92 },
                visible: {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: { type: 'spring', stiffness: 320, damping: 18 },
                },
              }}
              className="relative pt-1"
            >
              {blocksOwnStorePurchase ? (
                <div className="rounded-[1.5rem] border-2 border-[#de5b2d]/40 bg-[#fef9ec] p-4 text-xs text-[#92400e]">
                  <p className="flex items-center gap-1.5 font-mono text-[11px] font-black uppercase">
                    <ShieldAlert className="h-4 w-4 text-[#de5b2d]" />
                    Purchasing Disabled for Store Manager
                  </p>
                  <p className="mt-1">
                    You cannot buy products from your own assigned store ({product.storeName}).
                  </p>
                </div>
              ) : (
                <>
                  <AnimatePresence>
                    {burstKey > 0 && (
                      <motion.div
                        key={`burst-${burstKey}`}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-center"
                      >
                        {[
                          { x: -110, y: -42, rot: -45, color: '#de5b2d' },
                          { x: 115, y: -48, rot: 55, color: '#e5b83b' },
                          { x: -75, y: -68, rot: -25, color: '#556B2F' },
                          { x: 80, y: -66, rot: 35, color: '#de5b2d' },
                          { x: 0, y: -76, rot: 0, color: '#4f772d' },
                        ].map((p, i) => (
                          <motion.span
                            key={i}
                            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
                            animate={{
                              x: p.x,
                              y: p.y,
                              scale: [0.4, 1.4, 0],
                              opacity: [1, 1, 0],
                              rotate: p.rot,
                            }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.68, ease: 'easeOut' }}
                            style={{ backgroundColor: p.color }}
                            className="absolute h-3 w-3 rounded-full"
                          />
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <motion.button
                    type="button"
                    disabled={isOut || addingToCart}
                    onClick={handleAddToCart}
                    whileHover={isOut || addingToCart ? undefined : { y: -5, scale: 1.025, rotate: -0.8 }}
                    whileTap={isOut || addingToCart ? undefined : { scale: 0.92, rotate: 1 }}
                    transition={{ type: 'spring', stiffness: 480, damping: 16 }}
                    className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-2 border-[#394d22] bg-[#556B2F] px-6 py-4 font-mono text-xs font-black tracking-[0.16em] text-[#FFFDF5] uppercase shadow-[0_6px_0_#394d22] transition-colors hover:bg-[#de5b2d] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {addingToCart ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Adding...</span>
                      </>
                    ) : (
                      <>
                        <motion.span
                          animate={isOut ? undefined : { rotate: [0, -14, 14, 0] }}
                          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                        >
                          <ShoppingBag className="h-4 w-4" />
                        </motion.span>
                        <span>{isOut ? 'Out of Stock' : 'Add to Cart'}</span>
                      </>
                    )}
                  </motion.button>
                </>
              )}
            </motion.div>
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