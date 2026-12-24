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

interface StoreProfileMeta {
  profileId: string;
  storeName: string;
  photoUrl: string;
}

const GLYPHS = [' ', '·', '△', '▽', '☆', '○', 'C', 'Z', 'N', '@', '#'];
const OFF_WHITE = '#FFFDF5';

interface TileConfig {
  src: string;
  widthRatio: number;
  minWidth: number;
  maxWidth: number;
  minViewportWidth: number;
  tiltDeg: number;
  getPosition: (w: number, h: number, tileWidth: number, tileHeight: number) => {
    x: number;
    y: number;
  };
}

const GROCERY_TILE_CONFIGS: TileConfig[] = [
  {
    src: '/assets/strawberry-milk.png',
    widthRatio: 0.14,
    minWidth: 110,
    maxWidth: 210,
    minViewportWidth: 640,
    tiltDeg: -8.5,
    getPosition: (_w, h, _tw, th) => ({
      x: 12,
      y: Math.max(132, Math.min(180, h * 0.22)),
    }),
  },
  {
    src: '/assets/cherry.png',
    widthRatio: 0.13,
    minWidth: 105,
    maxWidth: 190,
    minViewportWidth: 768,
    tiltDeg: 6.5,
    getPosition: (w, h, tw) => ({
      x: Math.max(16, Math.min(w * 0.76, w - tw - 16)),
      y: Math.max(120, h * 0.16),
    }),
  },
  {
    src: '/assets/spinach.png',
    widthRatio: 0.2,
    minWidth: 140,
    maxWidth: 290,
    minViewportWidth: 640,
    tiltDeg: -4.5,
    getPosition: (_w, h, _tw, th) => ({
      x: 18,
      y: Math.max(150, h - th - 28),
    }),
  },
  {
    src: '/assets/pear.png',
    widthRatio: 0.2,
    minWidth: 140,
    maxWidth: 290,
    minViewportWidth: 1024,
    tiltDeg: 7.5,
    getPosition: (w, h, tw, th) => ({
      x: Math.max(18, w - tw - 24),
      y: Math.max(150, h - th - 24),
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
  cellSize: number;
  minViewportWidth: number;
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

function getResponsiveTileWidth(cfg: TileConfig, viewportWidth: number): number {
  const scaled = Math.round(viewportWidth * cfg.widthRatio);
  return Math.max(cfg.minWidth, Math.min(cfg.maxWidth, scaled));
}

function getResponsiveCellSize(viewportWidth: number): number {
  if (viewportWidth < 1024) return 8;
  if (viewportWidth < 1440) return 7;
  return 6;
}

function buildAsciiCellsFromImage(
  img: HTMLImageElement,
  targetWidth: number,
  cellSize: number
): { cells: AsciiCell[]; width: number; height: number } {
  const aspect = img.height / img.width || 1;
  const width = targetWidth;
  const height = Math.max(72, Math.round(width * aspect));

  const cols = Math.max(8, Math.floor(width / cellSize));
  const rows = Math.max(8, Math.floor(height / cellSize));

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
        x: x * cellSize + cellSize / 2,
        y: y * cellSize + cellSize / 2,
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

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cancelled = false;
    let rafId = 0;
    let tiles: AsciiTile[] = [];
    let loadedImages: Array<{ img: HTMLImageElement; cfg: TileConfig; index: number }> = [];
    let currentBucket = '';

    const getBreakpointBucket = (w: number) =>
      w < 640 ? 'xs' : w < 768 ? 'sm' : w < 1024 ? 'md' : w < 1440 ? 'lg' : 'xl';

    const rebuildTilesForViewport = (w: number) => {
      const bucket = getBreakpointBucket(w);
      if (bucket === currentBucket && tiles.length > 0) return;
      currentBucket = bucket;

      const cellSize = getResponsiveCellSize(w);
      tiles = loadedImages
        .map(({ img, cfg, index }) => {
          const targetWidth = getResponsiveTileWidth(cfg, w);
          const built = buildAsciiCellsFromImage(img, targetWidth, cellSize);
          if (built.cells.length === 0) return null;
          return {
            ...built,
            cellSize,
            minViewportWidth: cfg.minViewportWidth,
            baseTiltRad: (cfg.tiltDeg * Math.PI) / 180,
            swayAmpRad: prefersReducedMotion ? 0 : (1.5 * Math.PI) / 180,
            swaySpeed: 0.0011 + (index % 3) * 0.00022,
            phase: index * 1.45,
            getPosition: cfg.getPosition,
          };
        })
        .filter((t): t is AsciiTile => t !== null);
    };

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      rebuildTilesForViewport(w);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      if (cancelled) return;
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      if (tiles.length > 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';

        for (const tile of tiles) {
          if (w < tile.minViewportWidth) continue;

          const pos = tile.getPosition(w, h, tile.width, tile.height);
          const swayAngle = prefersReducedMotion
            ? tile.baseTiltRad
            : tile.baseTiltRad + Math.sin(now * tile.swaySpeed + tile.phase) * tile.swayAmpRad;
          const swayY = prefersReducedMotion
            ? 0
            : Math.cos(now * tile.swaySpeed * 0.85 + tile.phase) * 3.5;

          const fontPx = Math.max(5.5, Math.min(7, tile.cellSize * 0.96));
          ctx.font = `800 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
          ctx.lineWidth = Math.max(1.6, fontPx * 0.36);

          ctx.save();
          ctx.translate(pos.x + tile.width / 2, pos.y + tile.height / 2 + swayY);
          ctx.rotate(swayAngle);
          ctx.translate(-tile.width / 2, -tile.height / 2);

          for (let i = 0; i < tile.cells.length; i++) {
            const c = tile.cells[i];
            ctx.globalAlpha = 0.72;
            ctx.strokeStyle = c.haloColor;
            ctx.strokeText(c.char, c.x, c.y);

            ctx.globalAlpha = 0.88;
            ctx.fillStyle = c.color;
            ctx.fillText(c.char, c.x, c.y);
          }
          ctx.restore();
        }

        ctx.globalAlpha = 1;
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    Promise.all(
      GROCERY_TILE_CONFIGS.map(
        (cfg, index) =>
          new Promise<{ img: HTMLImageElement; cfg: TileConfig; index: number } | null>(
            (resolve) => {
              const img = new Image();
              img.onload = () => resolve({ img, cfg, index });
              img.onerror = () => resolve(null);
              img.src = cfg.src;
            }
          )
      )
    ).then((results) => {
      if (cancelled) return;
      loadedImages = results.filter(
        (r): r is { img: HTMLImageElement; cfg: TileConfig; index: number } => r !== null
      );
      currentBucket = '';
      rebuildTilesForViewport(window.innerWidth);
      if (prefersReducedMotion) {
        draw(performance.now());
      }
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
      className="pointer-events-none fixed inset-0 z-0 select-none bg-transparent opacity-65 sm:opacity-85"
    />
  );
}

function ProductDetailLoadingScreen() {
  return (
    <div
      style={{ backgroundColor: OFF_WHITE }}
      className="relative flex min-h-screen flex-col items-center justify-center px-4 pt-28 text-[#2b2a16] sm:px-6 sm:pt-36"
    >
      <GroceryAsciiBgCanvas />
      <motion.div
        animate={{ y: [0, -8, 0] }}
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

function buildDicebearAvatar(seed: string): string {
  return `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(
    seed || 'GreenBasketStore'
  )}`;
}

function ProductDetailContent({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const pathname = usePathname();

  const [mounted, setMounted] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUserInfo | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [storeMeta, setStoreMeta] = useState<StoreProfileMeta | null>(null);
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
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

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

        const rawProd = (data?.product || data?.data || parsedProduct) as Record<string, unknown>;
        const directManagerId =
          typeof rawProd.managerId === 'string' && rawProd.managerId.trim()
            ? rawProd.managerId.trim()
            : typeof rawProd.ownerId === 'string' && rawProd.ownerId.trim()
              ? rawProd.ownerId.trim()
              : '';

        const storeName = String(parsedProduct.storeName || 'GreenBasket Flagship').trim();

        // Resolve exact store profile ID + PFP for /profile/manager/[id]
        const lookupCandidates = [
          directManagerId
            ? `${apiBase}/api/auth/user/${encodeURIComponent(directManagerId)}`
            : null,
          storeName
            ? `${apiBase}/api/auth/manager-by-store?storeName=${encodeURIComponent(storeName)}`
            : null,
          parsedProduct.storeId
            ? `${apiBase}/api/auth/user/${encodeURIComponent(parsedProduct.storeId)}`
            : null,
        ].filter((u): u is string => Boolean(u));

        let resolvedMeta: StoreProfileMeta | null = null;
        for (const url of lookupCandidates) {
          try {
            const metaRes = await fetch(url, { credentials: 'include' });
            if (!metaRes.ok) continue;
            const metaJson = await metaRes.json().catch(() => null);
            const u = (metaJson?.user || metaJson?.data || metaJson) as Record<
              string,
              unknown
            > | null;
            const profileId = String(u?.id || u?._id || u?.authUserId || '').trim();
            if (profileId) {
              const photoUrl = String(u?.photoUrl || u?.image || '').trim();
              resolvedMeta = {
                profileId,
                storeName: String(u?.storeName || storeName).trim(),
                photoUrl,
              };
              break;
            }
          } catch {
            // Try next candidate
          }
        }

        if (!cancelled) {
          setStoreMeta(
            resolvedMeta || {
              profileId: directManagerId || parsedProduct.storeId || storeName,
              storeName,
              photoUrl: '',
            }
          );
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
    tiltY.set(px * 12);
    tiltX.set(-py * 12);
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
        className="relative flex min-h-screen flex-col items-center justify-center px-4 pt-28 text-center text-[#2b2a16] sm:px-6 sm:pt-36"
      >
        <GroceryAsciiBgCanvas />
        <motion.div
          initial={{ opacity: 0, scale: 0.9, rotate: -3 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 20 }}
          className="relative z-10 w-full max-w-md rounded-[2.2rem] border-2 border-[#394d22]/25 bg-[#FFFDF5] p-6 shadow-[0_10px_0_#e6ecd8] sm:p-8"
        >
          <AlertCircle className="mx-auto mb-3 h-9 w-9 text-[#de5b2d]" />
          <h1 className="text-2xl font-black">Grocery not found</h1>
          <p className="mt-2 font-mono text-xs text-[#556B2F]">
            {error || 'This item is no longer available in the catalog.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-block rounded-full border-2 border-[#394d22] px-5 py-2 font-mono text-xs font-bold uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
            >
              Home
            </Link>
            <Link
              href="/shop"
              className="inline-block rounded-full bg-[#de5b2d] px-5 py-2 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#556B2F]"
            >
              Shop
            </Link>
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

  const storeProfileHref = `/profile/manager/${encodeURIComponent(
    storeMeta?.profileId || product.storeId || product.storeName
  )}`;
  const storePfpSrc =
    storeMeta?.photoUrl && !storeMeta.photoUrl.includes('ui-avatars.com')
      ? storeMeta.photoUrl
      : buildDicebearAvatar(product.storeName);

  return (
    <div
      style={{ backgroundColor: OFF_WHITE }}
      className="relative flex min-h-screen flex-col overflow-x-clip pt-28 pb-16 text-[#2b2a16] sm:pt-36 sm:pb-20"
    >
      <GroceryAsciiBgCanvas />

      {/* Top Action Bar */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6"
      >
        <Link
          href="/shop"
          className="group inline-flex items-center gap-2 font-mono text-xs font-bold tracking-wider uppercase"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#394d22] bg-[#FFFDF5] transition group-hover:bg-[#556B2F] group-hover:text-[#FFFDF5]">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span className="rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-3.5 py-1.5 transition group-hover:-translate-y-0.5 sm:px-4">
            Back to Shop
          </span>
        </Link>

        <span className="max-w-full truncate rounded-full border-2 border-[#394d22] bg-[#e5b83b]/35 px-3.5 py-1 font-mono text-[11px] font-bold tracking-wider text-[#2b2a16] uppercase sm:px-4">
          {product.category}
        </span>
      </motion.div>

      {/* Main Split Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-grow px-4 py-6 sm:px-6 md:py-12">
        <div className="grid items-center gap-8 md:grid-cols-2 md:gap-12 lg:gap-14">
          {/* Image Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            style={{
              perspective: 900,
              rotateX: springX,
              rotateY: springY,
            }}
            onMouseMove={handleCrateMove}
            onMouseLeave={handleCrateLeave}
            className="min-w-0"
          >
            <div className="rounded-[2rem] border-[2.5px] border-[#556B2F] bg-[#FFFDF5]/95 p-3.5 shadow-[0_12px_0_#e6ecd8] backdrop-blur-[2px] sm:rounded-[2.4rem] sm:p-5">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.5rem] border-2 border-[#394d22]/20 bg-[#f3efe2] sm:rounded-[1.8rem]">
                <motion.img
                  key={activeImage}
                  src={activeImage}
                  alt={product.name}
                  initial={{ scale: 1.08, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  whileHover={{ scale: 1.05 }}
                  transition={{ duration: 0.35 }}
                  className="h-full w-full object-cover"
                />
                {hasDiscount && (
                  <span className="absolute top-3 right-3 rounded-full border-2 border-[#FFFDF5] bg-[#de5b2d] px-3 py-1 font-mono text-[11px] font-black text-[#FFFDF5] uppercase shadow-md sm:px-3.5 sm:text-xs">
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
                      <img
                        src={imgUrl}
                        alt={`View ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#394d22]/25 pt-3.5">
                <span className="font-mono text-xs font-bold tracking-wider text-[#556B2F] uppercase">
                  Price per {product.unit}
                </span>
                <motion.div
                  key={burstKey}
                  initial={{ scale: 1 }}
                  animate={burstKey > 0 ? { scale: [1, 1.2, 0.96, 1.05, 1] } : undefined}
                  transition={{ duration: 0.45 }}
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

          {/* Details Column */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="min-w-0 space-y-5 md:space-y-6"
          >
            <div>
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#556B2F]/35 bg-[#e6ecd8]/75 px-3.5 py-1 font-mono text-[10px] font-bold tracking-wider text-[#394d22] uppercase">
                <Sparkles className="h-3 w-3 text-[#de5b2d]" />
                <span>{product.category}</span>
              </div>

              <h1 className="text-3xl font-black tracking-tight break-words text-[#2b2a16] sm:text-4xl lg:text-5xl">
                {product.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs font-semibold">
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
                  {isOut
                    ? 'Out of Stock'
                    : isLow
                      ? `Low Stock (${product.stock} left)`
                      : `In Stock (${product.stock})`}
                </span>
              </div>
            </div>

            <p className="text-base leading-relaxed text-[#2b2a16]/85 sm:text-lg">
              {product.description || 'Freshly stocked grocery item ready for home delivery.'}
            </p>

            {/* Store Profile Card -> /profile/manager/[id] with exact store PFP */}
            <Link
              href={storeProfileHref}
              className="group flex flex-col gap-3 rounded-[1.5rem] border-2 border-[#394d22]/25 bg-[#f4f7ee]/95 p-4 transition hover:-translate-y-0.5 hover:border-[#556B2F] sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-[#394d22] bg-[#FFFDF5]">
                  <img
                    src={storePfpSrc}
                    alt={`${product.storeName} profile`}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = buildDicebearAvatar(product.storeName);
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <span className="flex items-center gap-1 font-mono text-[10px] font-bold tracking-[0.18em] text-[#556B2F] uppercase">
                    <Store className="h-3 w-3 text-[#de5b2d]" />
                    Store Profile
                  </span>
                  <p className="truncate text-sm font-black text-[#2b2a16] group-hover:text-[#556B2F]">
                    {product.storeName}
                  </p>
                </div>
              </div>
              <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-[#394d22] bg-[#FFFDF5] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#394d22] uppercase transition group-hover:bg-[#556B2F] group-hover:text-[#FFFDF5]">
                Visit Store
              </span>
            </Link>

            {/* Add to Cart */}
            <div className="relative pt-1">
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
                          { x: -90, y: -38, rot: -45, color: '#de5b2d' },
                          { x: 95, y: -42, rot: 55, color: '#e5b83b' },
                          { x: -65, y: -60, rot: -25, color: '#556B2F' },
                          { x: 70, y: -58, rot: 35, color: '#de5b2d' },
                        ].map((p, i) => (
                          <motion.span
                            key={i}
                            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: 0 }}
                            animate={{
                              x: p.x,
                              y: p.y,
                              scale: [0.4, 1.3, 0],
                              opacity: [1, 1, 0],
                              rotate: p.rot,
                            }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.6, ease: 'easeOut' }}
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
                    whileHover={isOut || addingToCart ? undefined : { y: -3, scale: 1.015 }}
                    whileTap={isOut || addingToCart ? undefined : { scale: 0.96 }}
                    className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-2 border-[#394d22] bg-[#556B2F] px-6 py-4 font-mono text-xs font-black tracking-[0.16em] text-[#FFFDF5] uppercase shadow-[0_6px_0_#394d22] transition-colors hover:bg-[#de5b2d] disabled:cursor-not-allowed disabled:opacity-45"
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
                  </motion.button>
                </>
              )}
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