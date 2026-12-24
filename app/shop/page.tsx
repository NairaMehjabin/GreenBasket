'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Store,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Sparkles,
  Shuffle,
} from 'lucide-react';
import GroceryCard from '../components/GroceryCard';
import type { Product } from '../../types/product';
import type { CartItem } from '../components/Cart';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

const CART_STORAGE_KEY = 'greenbasket_cart_items';
const CART_UPDATED_EVENT = 'greenbasket-cart-updated';
const CART_OPEN_EVENT = 'greenbasket-cart-open';
const ORDER_PLACED_EVENT = 'greenbasket_order_placed';
const ORDER_UPDATED_EVENT = 'greenbasket_order_updated';

const DEFAULT_PAGE_SIZE = 9;
const PAGE_SIZE_OPTIONS = [6, 9, 12, 18] as const;

const GROCERY_CATEGORIES = [
  {
    key: 'vegetables',
    label: 'Vegetables',
    emoji: '🥬',
    aliases: ['vegetable', 'veggies', 'greens', 'produce'],
  },
  {
    key: 'fruits',
    label: 'Fruits',
    emoji: '🍓',
    aliases: ['fruit', 'fresh fruits', 'orchard'],
  },
  {
    key: 'dairy-eggs',
    label: 'Dairy & Milk',
    emoji: '🥛',
    aliases: ['dairy', 'milk', 'eggs', 'cheese', 'yogurt'],
  },
  {
    key: 'packaged-foods',
    label: 'Packaged Foods',
    emoji: '📦',
    aliases: ['packaged', 'packet foods', 'packet food', 'canned', 'instant', 'ready to eat'],
  },
  {
    key: 'bakery-bread',
    label: 'Bakery & Bread',
    emoji: '🍞',
    aliases: ['bakery', 'bread', 'loaves', 'pastry'],
  },
  {
    key: 'grains-staples',
    label: 'Grains & Staples',
    emoji: '🌾',
    aliases: ['grains', 'rice', 'flour', 'atta', 'lentils', 'pulses', 'pantry'],
  },
  {
    key: 'snacks-confectionery',
    label: 'Snacks & Confectionery',
    emoji: '🍪',
    aliases: ['snacks', 'biscuits', 'chips', 'chocolates'],
  },
  {
    key: 'beverages',
    label: 'Beverages',
    emoji: '🧃',
    aliases: ['drinks', 'juice', 'tea', 'coffee', 'water'],
  },
  {
    key: 'meat-seafood',
    label: 'Meat & Seafood',
    emoji: '🍗',
    aliases: ['meat', 'chicken', 'beef', 'fish', 'seafood'],
  },
  {
    key: 'oils-spices',
    label: 'Oils & Spices',
    emoji: '🫙',
    aliases: ['oil', 'oils', 'spices', 'masala', 'condiments'],
  },
  {
    key: 'frozen-foods',
    label: 'Frozen Foods',
    emoji: '🧊',
    aliases: ['frozen'],
  },
  {
    key: 'household-care',
    label: 'Household & Care',
    emoji: '🧼',
    aliases: ['household', 'cleaning', 'detergent', 'hygiene'],
  },
] as const;

type GroceryCategoryKey = (typeof GROCERY_CATEGORIES)[number]['key'];

const CATEGORY_ALIAS_MAP = new Map<string, GroceryCategoryKey>();
const CATEGORY_LABEL_MAP = new Map<string, string>();

for (const cat of GROCERY_CATEGORIES) {
  CATEGORY_LABEL_MAP.set(cat.key, cat.label);
  CATEGORY_ALIAS_MAP.set(cat.key, cat.key);
  CATEGORY_ALIAS_MAP.set(cat.label.toLowerCase(), cat.key);
  for (const alias of cat.aliases) {
    CATEGORY_ALIAS_MAP.set(alias.toLowerCase(), cat.key);
  }
}

function normalizeCategory(raw?: string | null): GroceryCategoryKey {
  if (!raw) return 'packaged-foods';

  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (CATEGORY_ALIAS_MAP.has(slug)) return CATEGORY_ALIAS_MAP.get(slug)!;

  const spaced = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (CATEGORY_ALIAS_MAP.has(spaced)) return CATEGORY_ALIAS_MAP.get(spaced)!;

  if (slug.includes('veg') || slug.includes('spinach') || slug.includes('leafy')) return 'vegetables';
  if (slug.includes('fruit') || slug.includes('berry') || slug.includes('citrus')) return 'fruits';
  if (slug.includes('milk') || slug.includes('dairy') || slug.includes('egg')) return 'dairy-eggs';
  if (slug.includes('pack') || slug.includes('noodle') || slug.includes('instant')) return 'packaged-foods';
  if (slug.includes('bread') || slug.includes('bak')) return 'bakery-bread';
  if (slug.includes('rice') || slug.includes('grain') || slug.includes('lentil')) return 'grains-staples';
  if (slug.includes('snack') || slug.includes('chip') || slug.includes('biscuit')) return 'snacks-confectionery';
  if (slug.includes('drink') || slug.includes('tea') || slug.includes('juice')) return 'beverages';
  if (slug.includes('meat') || slug.includes('fish') || slug.includes('chicken')) return 'meat-seafood';
  if (slug.includes('oil') || slug.includes('spice')) return 'oils-spices';
  if (slug.includes('froz')) return 'frozen-foods';
  if (slug.includes('house') || slug.includes('clean') || slug.includes('hygiene')) return 'household-care';

  return 'packaged-foods';
}

type SortOption =
  | 'shuffled'
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'name_asc'
  | 'name_desc';

const SORT_OPTIONS: { value: SortOption; label: string; emoji: string }[] = [
  { value: 'shuffled', label: 'Shuffled (Reload)', emoji: '🎲' },
  { value: 'newest', label: 'Newest → Oldest', emoji: '✨' },
  { value: 'oldest', label: 'Oldest → Newest', emoji: '🕰️' },
  { value: 'price_asc', label: 'Price: Min → Max', emoji: '📈' },
  { value: 'price_desc', label: 'Price: Max → Min', emoji: '📉' },
  { value: 'name_asc', label: 'Name: A → Z', emoji: '🔤' },
  { value: 'name_desc', label: 'Name: Z → A', emoji: '🔡' },
];

type ExtendedProduct = Product & {
  discountPrice?: number | null;
  discountedPrice?: number | null;
  salePrice?: number | null;
  imageUrl?: string;
  images?: string[];
  managerName?: string;
  storeManager?: string;
  createdAt?: string;
};

interface CuteDropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  count?: number;
  mutedZero?: boolean;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildPaginationItems(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);

  return pages;
}

function CuteDropdown({
  value,
  onChange,
  options,
  ariaLabel,
  menuHeaderTitle,
  menuHeaderBadge,
  className = '',
  menuMinWidthClass = 'min-w-[240px]',
  alignRight = false,
}: {
  value: string;
  onChange: (next: string) => void;
  options: CuteDropdownOption[];
  ariaLabel: string;
  menuHeaderTitle: string;
  menuHeaderBadge?: string;
  className?: string;
  menuMinWidthClass?: string;
  alignRight?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeOption = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={wrapperRef} className={`relative ${open ? 'z-50' : 'z-10'} ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 font-mono text-xs font-black transition-all ${
          open
            ? 'border-[#394d22] bg-[#FFFDF5] text-[#2b2a16] shadow-[3px_3px_0px_0px_#de5b2d]'
            : 'border-[#394d22]/35 bg-[#FFFDF5] text-[#2b2a16] hover:border-[#556B2F]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {activeOption?.icon && (
            <span aria-hidden="true" className="shrink-0 text-sm">
              {activeOption.icon}
            </span>
          )}
          <span className="truncate">{activeOption?.label ?? 'Select'}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {typeof activeOption?.count === 'number' && (
            <span className="rounded-full bg-[#eef3e2] px-1.5 py-0.5 text-[10px] text-[#556B2F]">
              {activeOption.count}
            </span>
          )}
          <ChevronDown
            size={14}
            className={`text-[#394d22] transition-transform duration-200 ${
              open ? 'rotate-180 text-[#de5b2d]' : ''
            }`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-[calc(100%+8px)] ${
            alignRight ? 'right-0' : 'left-0'
          } z-50 w-full ${menuMinWidthClass} max-w-[92vw] overflow-hidden rounded-[1.5rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] shadow-[6px_6px_0px_0px_#394d22]`}
        >
          <div className="flex items-center justify-between border-b-2 border-dashed border-[#394d22]/25 bg-[#eef3e2] px-3.5 py-2 font-mono text-[10px] font-black tracking-wider text-[#556B2F] uppercase">
            <span className="flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#de5b2d]" />
              {menuHeaderTitle}
            </span>
            {menuHeaderBadge && <span>{menuHeaderBadge}</span>}
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5">
            {options.map((opt) => {
              const selected = opt.value === value;
              const isZeroMuted = opt.mutedZero && (opt.count ?? 0) === 0;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`mb-0.5 flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left font-mono text-xs font-bold transition last:mb-0 ${
                    selected
                      ? 'bg-[#556B2F] text-[#FFFDF5]'
                      : 'text-[#2b2a16] hover:bg-[#eef3e2]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {opt.icon && (
                      <span aria-hidden="true" className="shrink-0 text-sm">
                        {opt.icon}
                      </span>
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {typeof opt.count === 'number' && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${
                          selected
                            ? 'bg-[#FFFDF5]/20 text-[#FFFDF5]'
                            : isZeroMuted
                              ? 'bg-[#f4efe0] text-[#394d22]/55'
                              : 'bg-[#eef3e2] text-[#394d22]'
                        }`}
                      >
                        {opt.count}
                      </span>
                    )}
                    {selected && <Check size={14} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function getEffectivePrice(product: ExtendedProduct): number {
  const candidate =
    product.discountPrice ?? product.discountedPrice ?? product.salePrice;
  if (
    typeof candidate === 'number' &&
    Number.isFinite(candidate) &&
    candidate > 0 &&
    candidate < product.price
  ) {
    return candidate;
  }
  return Number(product.price) || 0;
}

function hasOffer(product: ExtendedProduct): boolean {
  const candidate =
    product.discountPrice ?? product.discountedPrice ?? product.salePrice;
  return (
    typeof candidate === 'number' &&
    Number.isFinite(candidate) &&
    candidate > 0 &&
    candidate < product.price
  );
}

function getStoreLabel(product: ExtendedProduct): string {
  return (product.storeName || 'GreenBasket Flagship').trim();
}

function getProductImage(product: ExtendedProduct): string {
  return (
    product.image ||
    product.imageUrl ||
    product.images?.[0] ||
    '/assets/logo.png'
  );
}

function getCreatedTimestamp(product: ExtendedProduct): number {
  if (product.createdAt) {
    const parsed = new Date(product.createdAt).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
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

export default function ShopPage() {
  const [products, setProducts] = useState<ExtendedProduct[]>([]);
  const [shuffleOrder, setShuffleOrder] = useState<Record<string, number>>({});
  const [cartQtyMap, setCartQtyMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GroceryCategoryKey>('all');
  const [selectedStore, setSelectedStore] = useState('all');
  const [storeSearch, setStoreSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [offersOnly, setOffersOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('shuffled');

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const gridTopRef = useRef<HTMLDivElement | null>(null);

  const applyFreshShuffle = useCallback((items: ExtendedProduct[]) => {
    const shuffled = shuffleArray(items);
    const rankMap: Record<string, number> = {};
    shuffled.forEach((item, idx) => {
      rankMap[item._id] = idx;
    });
    setShuffleOrder(rankMap);
  }, []);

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

  const loadProducts = useCallback(
    async (showSpinner = false, reshuffle = false) => {
      try {
        if (showSpinner) setLoading(true);
        setError(null);

        const res = await fetch(`${API_BASE_URL}/api/products?limit=200&sort=newest`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error('Could not load groceries from GreenBasket API.');
        }

        const data = await res.json();
        const list: ExtendedProduct[] = Array.isArray(data.products) ? data.products : [];
        setProducts(list);
        if (reshuffle) {
          applyFreshShuffle(list);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch products.');
      } finally {
        setLoading(false);
      }
    },
    [applyFreshShuffle]
  );

  useEffect(() => {
    syncCartQtyMap();
    void loadProducts(true, true);

    let timerId: number | null = null;
    const defer = (fn: () => void) => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(fn, 0);
    };

    const onCartChanged = () => defer(() => syncCartQtyMap());
    const onOrderChanged = () =>
      defer(() => {
        syncCartQtyMap();
        void loadProducts(false, false);
      });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        defer(() => {
          syncCartQtyMap();
          void loadProducts(false, false);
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
  }, [loadProducts, syncCartQtyMap]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = normalizeCategory(p.category);
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  const storeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const label = getStoreLabel(p);
      if (label) counts.set(label, (counts.get(label) || 0) + 1);
    }
    return counts;
  }, [products]);

  const categoryOptions = useMemo<CuteDropdownOption[]>(
    () => [
      {
        value: 'all',
        label: 'All Categories',
        icon: '🧺',
        count: products.length,
      },
      ...GROCERY_CATEGORIES.map((cat) => ({
        value: cat.key,
        label: cat.label,
        icon: cat.emoji,
        count: categoryCounts[cat.key] || 0,
        mutedZero: true,
      })),
    ],
    [categoryCounts, products.length]
  );

  const storeOptions = useMemo<CuteDropdownOption[]>(() => {
    const sorted = Array.from(storeCounts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
    return [
      {
        value: 'all',
        label: 'All Stores',
        icon: '🏪',
        count: products.length,
      },
      ...sorted.map(([name, count]) => ({
        value: name,
        label: name,
        icon: '🌿',
        count,
      })),
    ];
  }, [storeCounts, products.length]);

  const sortOptions = useMemo<CuteDropdownOption[]>(
    () =>
      SORT_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
        icon: opt.emoji,
      })),
    []
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sq = storeSearch.trim().toLowerCase();
    const min = minPrice.trim() !== '' ? Number(minPrice) : null;
    const max = maxPrice.trim() !== '' ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      const canonicalCat = normalizeCategory(p.category);
      if (selectedCategory !== 'all' && canonicalCat !== selectedCategory) {
        return false;
      }

      const storeLabel = getStoreLabel(p);
      if (selectedStore !== 'all' && storeLabel !== selectedStore) {
        return false;
      }

      if (sq && !storeLabel.toLowerCase().includes(sq)) {
        return false;
      }

      if (q) {
        const catLabel = (CATEGORY_LABEL_MAP.get(canonicalCat) || '').toLowerCase();
        const matchesName =
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          catLabel.includes(q) ||
          canonicalCat.includes(q) ||
          storeLabel.toLowerCase().includes(q);
        if (!matchesName) return false;
      }

      if (offersOnly && !hasOffer(p)) {
        return false;
      }

      const stock = Math.max(0, Number(p.stock ?? 0));
      if (inStockOnly && stock <= 0) {
        return false;
      }

      const effectivePrice = getEffectivePrice(p);
      if (min !== null && Number.isFinite(min) && effectivePrice < min) {
        return false;
      }
      if (max !== null && Number.isFinite(max) && effectivePrice > max) {
        return false;
      }

      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return getEffectivePrice(a) - getEffectivePrice(b);
        case 'price_desc':
          return getEffectivePrice(b) - getEffectivePrice(a);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'oldest':
          return getCreatedTimestamp(a) - getCreatedTimestamp(b);
        case 'newest':
          return getCreatedTimestamp(b) - getCreatedTimestamp(a);
        case 'shuffled':
        default:
          return (shuffleOrder[a._id] ?? 0) - (shuffleOrder[b._id] ?? 0);
      }
    });

    return list;
  }, [
    products,
    selectedCategory,
    selectedStore,
    storeSearch,
    searchQuery,
    offersOnly,
    inStockOnly,
    minPrice,
    maxPrice,
    sortBy,
    shuffleOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safePage, pageSize]);

  const paginationItems = useMemo(
    () => buildPaginationItems(safePage, totalPages),
    [safePage, totalPages]
  );

  // Reset to page 1 when filters/search/sort/pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    selectedCategory,
    selectedStore,
    storeSearch,
    minPrice,
    maxPrice,
    offersOnly,
    inStockOnly,
    sortBy,
    pageSize,
  ]);

  const goToPage = useCallback(
    (page: number) => {
      const clamped = Math.max(1, Math.min(totalPages, page));
      setCurrentPage(clamped);
      gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [totalPages]
  );

  const handleManualShuffle = useCallback(() => {
    setSortBy('shuffled');
    applyFreshShuffle(products);
    setCurrentPage(1);
    toast.success('Shuffled pantry catalog');
  }, [applyFreshShuffle, products]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedStore('all');
    setStoreSearch('');
    setMinPrice('');
    setMaxPrice('');
    setOffersOnly(false);
    setInStockOnly(false);
    setSortBy('shuffled');
    setPageSize(DEFAULT_PAGE_SIZE);
    setCurrentPage(1);
  };

  const handleAddToCart = useCallback(
    (product: Product, qty = 1) => {
      const ext = product as ExtendedProduct;
      const dbStock = Math.max(0, Number(ext.stock ?? 0));
      if (dbStock <= 0) {
        toast.error(`${ext.name} is out of stock.`);
        return;
      }

      const current = readCartFromStorage();
      const idx = current.findIndex(
        (item) => item._id === ext._id || item.productId === ext._id
      );
      const existingQty = idx >= 0 ? Math.max(0, Number(current[idx].qty) || 0) : 0;
      const remaining = Math.max(0, dbStock - existingQty);
      if (remaining <= 0) {
        toast.error(`You already have all available ${ext.name} in your cart.`);
        return;
      }

      const addQty = Math.min(Math.max(1, Math.floor(qty)), remaining);
      const next: CartItem[] =
        idx >= 0
          ? current.map((item, i) =>
              i === idx ? { ...item, qty: item.qty + addQty } : item
            )
          : [
              ...current,
              {
                _id: ext._id,
                productId: ext._id,
                name: ext.name,
                storeName: ext.storeName,
                unit: ext.unit,
                price: getEffectivePrice(ext),
                image: getProductImage(ext),
                qty: addQty,
              },
            ];

      try {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        syncCartQtyMap();
        window.dispatchEvent(new Event(CART_UPDATED_EVENT));
        window.dispatchEvent(new Event(CART_OPEN_EVENT));
      } catch {
        toast.error('Could not save item to cart storage.');
        return;
      }

      toast.success(`Added ${addQty} × ${ext.name} to GreenBasket`);
    },
    [syncCartQtyMap]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'all' ||
    selectedStore !== 'all' ||
    Boolean(storeSearch.trim()) ||
    minPrice.trim() !== '' ||
    maxPrice.trim() !== '' ||
    offersOnly ||
    inStockOnly ||
    sortBy !== 'shuffled';

  const startIdx = filteredProducts.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(filteredProducts.length, safePage * pageSize);

  return (
    <main className="min-h-screen bg-[#FFFDF5] pt-36 pb-28 text-[#2b2a16] sm:pt-40 md:pt-44">
      <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#394d22] pb-4">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#de5b2d] uppercase">
              Full Pantry Catalog
            </p>
            <h1 className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl">
              GreenBasket Shop
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleManualShuffle}
              disabled={loading || products.length < 2}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-3 py-1 font-mono text-xs font-bold text-[#394d22] transition hover:bg-[#eef3e2] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shuffle size={13} className="text-[#de5b2d]" />
              Shuffle
            </button>
            <span className="rounded-full border border-[#394d22]/25 bg-[#eef3e2] px-3 py-1 font-mono text-xs font-bold text-[#394d22]">
              {loading ? 'Loading…' : `${filteredProducts.length} / ${products.length} items`}
            </span>
            <Link
              href="/"
              className="font-mono text-xs font-bold text-[#556B2F] underline hover:text-[#de5b2d]"
            >
              Home
            </Link>
          </div>
        </header>

        <section
          aria-label="Catalog filters"
          className="relative z-20 space-y-4 overflow-visible rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#eef3e2] p-5 shadow-[6px_6px_0px_0px_#394d22]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-black tracking-wider text-[#394d22] uppercase">
              <SlidersHorizontal size={15} className="text-[#de5b2d]" />
              <span>Filter &amp; Sort Groceries</span>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#394d22]/30 bg-[#FFFDF5] px-3 py-1 font-mono text-[11px] font-bold text-[#394d22] transition hover:border-[#de5b2d] hover:text-[#de5b2d]"
              >
                <RotateCcw size={12} />
                Reset Filters
              </button>
            )}
          </div>

          {/* Row 1: Name Search, Store Search, Cute Sort Dropdown */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <label className="relative md:col-span-5">
              <span className="sr-only">Search by product name</span>
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#556B2F]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by item name, store, notes..."
                className="w-full rounded-2xl border-2 border-[#394d22]/35 bg-[#FFFDF5] py-2.5 pr-3 pl-9 font-sans text-xs font-semibold text-[#2b2a16] placeholder-[#394d22]/45 focus:border-[#556B2F] focus:outline-none"
              />
            </label>

            <label className="relative md:col-span-4">
              <span className="sr-only">Search by store name</span>
              <Store
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#de5b2d]"
              />
              <input
                type="text"
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                placeholder="Search by store name..."
                className="w-full rounded-2xl border-2 border-[#394d22]/35 bg-[#FFFDF5] py-2.5 pr-3 pl-9 font-sans text-xs font-semibold text-[#2b2a16] placeholder-[#394d22]/45 focus:border-[#556B2F] focus:outline-none"
              />
            </label>

            <CuteDropdown
              value={sortBy}
              onChange={(next) => setSortBy(next as SortOption)}
              options={sortOptions}
              ariaLabel="Sort products"
              menuHeaderTitle="Sort Order"
              menuHeaderBadge={`${SORT_OPTIONS.length} modes`}
              className="md:col-span-3"
              menuMinWidthClass="min-w-[220px]"
              alignRight
            />
          </div>

          {/* Row 2: Cute Category Dropdown, Cute Store Dropdown, Min/Max Price, Toggles */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <CuteDropdown
              value={selectedCategory}
              onChange={(next) =>
                setSelectedCategory(next as 'all' | GroceryCategoryKey)
              }
              options={categoryOptions}
              ariaLabel="Filter by category"
              menuHeaderTitle="Pantry Aisles"
              menuHeaderBadge={`${GROCERY_CATEGORIES.length} types`}
              className="lg:col-span-2"
              menuMinWidthClass="min-w-[260px]"
            />

            <CuteDropdown
              value={selectedStore}
              onChange={setSelectedStore}
              options={storeOptions}
              ariaLabel="Filter by store"
              menuHeaderTitle="Stores"
              menuHeaderBadge={`${Math.max(0, storeOptions.length - 1)} shops`}
              className="lg:col-span-2"
              menuMinWidthClass="min-w-[250px]"
            />

            <div className="flex items-center gap-1.5 lg:col-span-1">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ৳"
                aria-label="Minimum price"
                className="w-full rounded-2xl border-2 border-[#394d22]/35 bg-[#FFFDF5] px-2.5 py-2.5 font-mono text-xs font-bold text-[#2b2a16] placeholder-[#394d22]/45 focus:border-[#556B2F] focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ৳"
                aria-label="Maximum price"
                className="w-full rounded-2xl border-2 border-[#394d22]/35 bg-[#FFFDF5] px-2.5 py-2.5 font-mono text-xs font-bold text-[#2b2a16] placeholder-[#394d22]/45 focus:border-[#556B2F] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 lg:col-span-1">
              <button
                type="button"
                onClick={() => setOffersOnly((prev) => !prev)}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-2xl border-2 px-2.5 py-2.5 font-mono text-[11px] font-black uppercase transition ${
                  offersOnly
                    ? 'border-[#de5b2d] bg-[#de5b2d] text-[#FFFDF5]'
                    : 'border-[#394d22]/35 bg-[#FFFDF5] text-[#394d22]'
                }`}
              >
                <Tag size={12} />
                Offers
              </button>
              <button
                type="button"
                onClick={() => setInStockOnly((prev) => !prev)}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center rounded-2xl border-2 px-2.5 py-2.5 font-mono text-[11px] font-black uppercase transition ${
                  inStockOnly
                    ? 'border-[#394d22] bg-[#556B2F] text-[#FFFDF5]'
                    : 'border-[#394d22]/35 bg-[#FFFDF5] text-[#394d22]'
                }`}
              >
                Stock
              </button>
            </div>
          </div>
        </section>

        <div ref={gridTopRef} className="scroll-mt-40" />

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[360px] animate-pulse rounded-[2.4rem] border-2 border-[#394d22]/20 bg-[#f4efe0] p-4"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-3xl border-2 border-[#de5b2d] bg-[#FFFDF5] p-6 font-mono text-sm text-[#de5b2d]">
            {error}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="space-y-4 rounded-3xl border-2 border-dashed border-[#394d22]/40 bg-[#eef3e2] p-10 text-center">
            <p className="font-mono text-sm font-bold text-[#394d22]">
              No groceries match your current filters.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
            >
              <RotateCcw size={13} />
              Clear All Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedProducts.map((product, idx) => (
                <GroceryCard
                  key={product._id}
                  product={product}
                  index={idx}
                  reservedInCart={cartQtyMap[product._id] || 0}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>

            <nav
              aria-label="Catalog pagination"
              className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] border-2 border-[#394d22] bg-[#eef3e2] px-5 py-3.5 shadow-[4px_4px_0px_0px_#394d22]"
            >
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs font-bold text-[#394d22]">
                <span>
                  Showing {startIdx}–{endIdx} of {filteredProducts.length}
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] text-[#556B2F]">Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="cursor-pointer rounded-xl border-2 border-[#394d22]/35 bg-[#FFFDF5] px-2 py-1 font-mono text-xs font-black text-[#2b2a16] focus:border-[#556B2F] focus:outline-none"
                  >
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => goToPage(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#394d22] bg-[#FFFDF5] px-3 py-1.5 font-mono text-xs font-black text-[#394d22] transition hover:bg-[#556B2F] hover:text-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                  Prev
                </button>

                {paginationItems.map((item, i) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${i}`}
                      className="px-2 font-mono text-xs font-black text-[#556B2F]"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => goToPage(item)}
                      aria-current={item === safePage ? 'page' : undefined}
                      className={`h-8 min-w-8 cursor-pointer rounded-xl border-2 px-2.5 font-mono text-xs font-black transition ${
                        item === safePage
                          ? 'border-[#394d22] bg-[#de5b2d] text-[#FFFDF5]'
                          : 'border-[#394d22]/30 bg-[#FFFDF5] text-[#2b2a16] hover:border-[#556B2F] hover:bg-[#FFFDF5]'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => goToPage(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Next page"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#394d22] bg-[#FFFDF5] px-3 py-1.5 font-mono text-xs font-black text-[#394d22] transition hover:bg-[#556B2F] hover:text-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </nav>
          </>
        )}
      </div>
    </main>
  );
}