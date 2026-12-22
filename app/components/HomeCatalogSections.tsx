'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import GroceryCard from './GroceryCard';
import type { Product } from '@/types/product';
import type { CartItem } from './Cart';

interface HomeCatalogSectionsProps {
  onAddToCart?: (product: Product, qty?: number) => void;
  openCartOnAdd?: boolean;
}

const CART_STORAGE_KEY = 'greenbasket_cart_items';
const CART_UPDATED_EVENT = 'greenbasket-cart-updated';
const CART_OPEN_EVENT = 'greenbasket-cart-open';
const ORDER_PLACED_EVENT = 'greenbasket_order_placed';
const ORDER_UPDATED_EVENT = 'greenbasket_order_updated';

const GLYPHS = [' ', '·', '△', '▽', '☆', '○', 'C', 'Z', 'N', '@', '#'];
const CELL_SIZE = 6;
const CATALOG_CONTENT_WIDTH = 1152;
const GUTTER_MIN_VIEWPORT = 1280;

interface AsciiCell {
  x: number;
  y: number;
  char: string;
  color: string;
  haloColor: string;
  isDense: boolean;
}

interface CatalogTileConfig {
  src: string;
  width: number;
  tiltDeg: number;
  getPosition: (w: number, h: number, tileWidth: number, tileHeight: number) => {
    x: number;
    y: number;
  };
}

interface AsciiTile {
  cells: AsciiCell[];
  width: number;
  height: number;
  baseTiltRad: number;
  swayAmpRad: number;
  swaySpeed: number;
  phase: number;
  getPosition: CatalogTileConfig['getPosition'];
}

const CATALOG_ASCII_CONFIGS: CatalogTileConfig[] = [
  {
    src: '/assets/strawberry-milk.png',
    width: 175,
    tiltDeg: -8.5,
    getPosition: (w) => ({
      x: Math.max(8, (w - CATALOG_CONTENT_WIDTH) * 0.5 - 155),
      y: 76,
    }),
  },
  {
    src: '/assets/cherry.png',
    width: 165,
    tiltDeg: 6.5,
    getPosition: (w, h, tw, th) => ({
      x: Math.min(w - tw - 6, (w + CATALOG_CONTENT_WIDTH) * 0.5 - 12),
      y: Math.min(h - th - 180, Math.max(320, h * 0.42)),
    }),
  },
  {
    src: '/assets/spinach.png',
    width: 210,
    tiltDeg: -4.5,
    getPosition: (w, h, _tw, th) => ({
      x: Math.max(6, (w - CATALOG_CONTENT_WIDTH) * 0.5 - 185),
      y: Math.min(h - th - 40, Math.max(460, h * 0.52)),
    }),
  },
  {
    src: '/assets/pear.png',
    width: 215,
    tiltDeg: 7.5,
    getPosition: (w, h, tw, th) => ({
      x: Math.min(w - tw - 6, (w + CATALOG_CONTENT_WIDTH) * 0.5 - 24),
      y: Math.max(520, h - th - 96),
    }),
  },
];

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

function buildAsciiCellsFromImage(
  img: HTMLImageElement,
  targetWidth: number
): { cells: AsciiCell[]; width: number; height: number } {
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

function CatalogAsciiBackdrop() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    let tiles: AsciiTile[] = [];
    let cssWidth = window.innerWidth;
    let cssHeight = container.offsetHeight || 1200;

    const syncSize = () => {
      cssWidth = window.innerWidth;
      cssHeight = container.offsetHeight || 1200;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(cssHeight * dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);
    window.addEventListener('resize', syncSize);

    const draw = (now: number) => {
      if (cancelled) return;

      ctx.clearRect(0, 0, cssWidth, cssHeight);

      if (cssWidth >= GUTTER_MIN_VIEWPORT && tiles.length > 0) {
        ctx.font = '800 6.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.4;

        for (const tile of tiles) {
          const pos = tile.getPosition(cssWidth, cssHeight, tile.width, tile.height);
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
      CATALOG_ASCII_CONFIGS.map(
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
      resizeObserver.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 left-1/2 z-0 hidden w-screen -translate-x-1/2 overflow-visible select-none xl:block"
    >
      <canvas ref={canvasRef} className="block h-full w-full bg-transparent" />
    </div>
  );
}

function SkeletonGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[360px] animate-pulse rounded-[2.4rem] border-2 border-[#394d22]/20 bg-[#f4efe0] p-4"
        />
      ))}
    </div>
  );
}

function getEffectivePrice(product: Product): number {
  const p = product as Product & {
    discountPrice?: number;
    discountedPrice?: number;
    salePrice?: number;
  };
  const candidate = p.discountPrice ?? p.discountedPrice ?? p.salePrice;
  if (typeof candidate === 'number' && candidate > 0 && candidate < product.price) {
    return candidate;
  }
  return product.price;
}

function getProductImage(product: Product): string {
  const p = product as Product & { images?: string[]; imageUrl?: string };
  return product.image || p.imageUrl || p.images?.[0] || '/assets/logo.png';
}

function readCartFromStorage(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function HomeCatalogSections({
  onAddToCart,
  openCartOnAdd = false,
}: HomeCatalogSectionsProps) {
  const [featured, setFeatured] = useState<Product[]>([]);
  const [offers, setOffers] = useState<Product[]>([]);
  const [cartQtyMap, setCartQtyMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const syncCartQtyMap = useCallback(() => {
    const items = readCartFromStorage();
    const map: Record<string, number> = {};
    for (const item of items) {
      const id = item._id || item.productId;
      if (!id) continue;
      map[id] = (map[id] || 0) + Math.max(0, Number(item.qty) || 0);
    }
    setCartQtyMap(map);
  }, []);

  const loadCatalog = useCallback(async (showSpinner = false) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!baseUrl) {
      setError('NEXT_PUBLIC_API_URL is not configured.');
      setLoading(false);
      return;
    }

    try {
      if (showSpinner) setLoading(true);
      setError(null);

      const [featuredRes, offersRes] = await Promise.all([
        fetch(`${baseUrl}/api/products?featured=true&limit=6`, { cache: 'no-store' }),
        fetch(`${baseUrl}/api/products?discounted=true&limit=6`, { cache: 'no-store' }),
      ]);

      if (!featuredRes.ok || !offersRes.ok) {
        throw new Error('Could not load products from GreenBasket API.');
      }

      const [featuredData, offersData] = await Promise.all([
        featuredRes.json(),
        offersRes.json(),
      ]);

      setFeatured(featuredData.products ?? []);
      setOffers(offersData.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch groceries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncCartQtyMap();
    void loadCatalog(true);

    let timerId: number | null = null;
    const defer = (fn: () => void) => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(fn, 0);
    };

    const onCartChanged = () => defer(() => syncCartQtyMap());
    const onOrderChanged = () =>
      defer(() => {
        syncCartQtyMap();
        void loadCatalog(false);
      });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        defer(() => {
          syncCartQtyMap();
          void loadCatalog(false);
        });
      }
    };

    window.addEventListener(CART_UPDATED_EVENT, onCartChanged);
    window.addEventListener('storage', onCartChanged);
    window.addEventListener(ORDER_PLACED_EVENT, onOrderChanged);
    window.addEventListener(ORDER_UPDATED_EVENT, onOrderChanged);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener(CART_UPDATED_EVENT, onCartChanged);
      window.removeEventListener('storage', onCartChanged);
      window.removeEventListener(ORDER_PLACED_EVENT, onOrderChanged);
      window.removeEventListener(ORDER_UPDATED_EVENT, onOrderChanged);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadCatalog, syncCartQtyMap]);

  const handleAddToCart = useCallback(
    (product: Product, qty = 1) => {
      const dbStock = Math.max(0, Number(product.stock ?? 0));
      if (dbStock <= 0) {
        toast.error(`${product.name} is out of stock.`);
        return;
      }

      const current = readCartFromStorage();
      const existingIndex = current.findIndex(
        (item) => item._id === product._id || item.productId === product._id
      );

      const existingQty = existingIndex >= 0 ? Math.max(0, Number(current[existingIndex].qty) || 0) : 0;
      const remaining = Math.max(0, dbStock - existingQty);
      if (remaining <= 0) {
        toast.error(`You already have all available ${product.name} in your cart.`);
        return;
      }

      const addQty = Math.min(Math.max(1, Math.floor(qty)), remaining);
      const unitPrice = getEffectivePrice(product);
      const image = getProductImage(product);

      const next: CartItem[] =
        existingIndex >= 0
          ? current.map((item, idx) =>
              idx === existingIndex ? { ...item, qty: item.qty + addQty } : item
            )
          : [
              ...current,
              {
                _id: product._id,
                productId: product._id,
                name: product.name,
                storeName: product.storeName,
                unit: product.unit,
                price: unitPrice,
                image,
                qty: addQty,
              },
            ];

      try {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        syncCartQtyMap();
        window.dispatchEvent(new Event(CART_UPDATED_EVENT));
        if (openCartOnAdd) {
          window.dispatchEvent(new Event(CART_OPEN_EVENT));
        }
      } catch {
        toast.error('Could not save item to cart storage.');
        return;
      }

      onAddToCart?.(product, addQty);
      toast.success(`Added ${addQty} × ${product.name} to GreenBasket`);
    },
    [onAddToCart, openCartOnAdd, syncCartQtyMap]
  );

  const firstFeaturedHref = featured[0] ? `/products/${featured[0]._id}` : '/shop';
  const firstOfferHref = offers[0] ? `/products/${offers[0]._id}` : '/shop';

  return (
    <div className="relative mx-auto max-w-6xl space-y-20 px-4 py-12 sm:px-6">
      <CatalogAsciiBackdrop />

      {/* Featured Products */}
      <section aria-labelledby="featured-heading" className="relative z-10">
        <div className="mb-8 border-b-2 border-[#394d22] pb-3">
          <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#de5b2d] uppercase">
            Fresh Crate Selection
          </p>
          <h2
            id="featured-heading"
            className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
          >
            Featured Products
          </h2>
        </div>

        {loading ? (
          <SkeletonGrid count={6} />
        ) : error ? (
          <div className="rounded-3xl border-2 border-[#de5b2d] bg-[#FFFDF5] p-6 font-mono text-sm text-[#de5b2d]">
            {error}
          </div>
        ) : featured.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#394d22]/40 bg-[#FFFDF5] p-8 text-center font-mono text-sm text-[#556B2F]">
            No featured groceries available right now.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((product, idx) => (
                <GroceryCard
                  key={product._id}
                  product={product}
                  index={idx}
                  reservedInCart={cartQtyMap[product._id] || 0}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>

            <div className="mt-10 flex flex-col items-center">
              <span aria-hidden="true" className="h-4 w-[2px] bg-[#394d22]" />
              <Link
                href={firstFeaturedHref}
                style={{
                  clipPath: 'polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)',
                }}
                className="group inline-flex items-center gap-2.5 bg-[#556B2F] px-8 py-3 font-mono text-xs font-bold tracking-[0.18em] text-[#FFFDF5] uppercase transition-all duration-200 hover:-rotate-1 hover:bg-[#de5b2d]"
              >
                <span>Shop All Groceries</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </div>
          </>
        )}
      </section>

      {/* Special Offers */}
      <section aria-labelledby="offers-heading" className="relative z-10 pb-30">
        <div className="mb-8 border-b-2 border-[#de5b2d] pb-3">
          <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#4f772d] uppercase">
            Marked Down Today
          </p>
          <h2
            id="offers-heading"
            className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
          >
            Special Offers
          </h2>
        </div>

        {loading ? (
          <SkeletonGrid count={3} />
        ) : error ? null : offers.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#394d22]/40 bg-[#FFFDF5] p-8 text-center font-mono text-sm text-[#556B2F]">
            No active discounts right now.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {offers.map((product, idx) => (
                <GroceryCard
                  key={product._id}
                  product={product}
                  index={idx}
                  reservedInCart={cartQtyMap[product._id] || 0}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>

            <div className="mt-10 flex flex-col items-center">
              <span aria-hidden="true" className="h-4 w-[2px] bg-[#394d22]" />
              <Link
                href={firstOfferHref}
                style={{
                  clipPath: 'polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)',
                }}
                className="group inline-flex items-center gap-2.5 bg-[#de5b2d] px-8 py-3 font-mono text-xs font-bold tracking-[0.18em] text-[#FFFDF5] uppercase transition-all duration-200 hover:rotate-1 hover:bg-[#556B2F]"
              >
                <span>Shop Now</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}