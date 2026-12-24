'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  LayoutDashboard,
  Store,
  PlusCircle,
  PackageCheck,
  Receipt,
  UserCircle2,
  LogOut,
  Menu,
  X,
  Sparkles,
  Loader2,
  Home,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Ban,
  AlertTriangle,
  Boxes,
  TrendingUp,
  Eye,
  Upload,
  ChevronDown,
  Check,
  ImageOff,
  ExternalLink,
  ShieldAlert,
  Lock,
} from 'lucide-react';
import { authClient } from '@/lib/authClient';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

type ManagerTab = 'overview' | 'store' | 'add' | 'orders' | 'transactions';

const GROCERY_CATEGORIES = [
  { key: 'vegetables', label: 'Vegetables', emoji: '🥬', aliases: ['vegetable', 'veggies', 'greens', 'produce'] },
  { key: 'fruits', label: 'Fruits', emoji: '🍓', aliases: ['fruit', 'fresh fruits', 'orchard'] },
  { key: 'dairy-eggs', label: 'Dairy & Milk', emoji: '🥛', aliases: ['dairy', 'milk', 'eggs', 'cheese', 'yogurt'] },
  { key: 'packaged-foods', label: 'Packaged Foods', emoji: '📦', aliases: ['packaged', 'packet foods', 'canned', 'instant', 'ready to eat'] },
  { key: 'bakery-bread', label: 'Bakery & Bread', emoji: '🍞', aliases: ['bakery', 'bread', 'loaves', 'pastry'] },
  { key: 'grains-staples', label: 'Grains & Staples', emoji: '🌾', aliases: ['grains', 'rice', 'flour', 'atta', 'lentils', 'pulses', 'pantry'] },
  { key: 'snacks-confectionery', label: 'Snacks & Confectionery', emoji: '🍪', aliases: ['snacks', 'biscuits', 'chips', 'chocolates'] },
  { key: 'beverages', label: 'Beverages', emoji: '🧃', aliases: ['drinks', 'juice', 'tea', 'coffee', 'water'] },
  { key: 'meat-seafood', label: 'Meat & Seafood', emoji: '🍗', aliases: ['meat', 'chicken', 'beef', 'fish', 'seafood'] },
  { key: 'oils-spices', label: 'Oils & Spices', emoji: '🫙', aliases: ['oil', 'oils', 'spices', 'masala', 'condiments'] },
  { key: 'frozen-foods', label: 'Frozen Foods', emoji: '🧊', aliases: ['frozen'] },
  { key: 'household-care', label: 'Household & Care', emoji: '🧼', aliases: ['household', 'cleaning', 'detergent', 'hygiene'] },
] as const;

type GroceryCategoryKey = (typeof GROCERY_CATEGORIES)[number]['key'];

const CATEGORY_ALIAS_MAP = new Map<string, GroceryCategoryKey>();
const CATEGORY_META_MAP = new Map<GroceryCategoryKey, { label: string; emoji: string }>();

for (const cat of GROCERY_CATEGORIES) {
  CATEGORY_META_MAP.set(cat.key, { label: cat.label, emoji: cat.emoji });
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

interface CuteDropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  count?: number;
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
  disabled = false,
}: {
  value: string;
  onChange: (next: string) => void;
  options: CuteDropdownOption[];
  ariaLabel: string;
  menuHeaderTitle: string;
  menuHeaderBadge?: string;
  className?: string;
  menuMinWidthClass?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || disabled) return;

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
  }, [open, disabled]);

  const activeOption = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <button
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={!disabled && open}
        aria-label={ariaLabel}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 font-mono text-xs font-bold transition-all ${
          disabled
            ? 'cursor-not-allowed border-[#394d22]/15 bg-[#eef3e2]/55 text-[#2b2a16]/50'
            : open
              ? 'cursor-pointer border-[#556B2F] bg-[#FFFDF5] text-[#2b2a16] ring-2 ring-[#556B2F]/20'
              : 'cursor-pointer border-[#394d22]/20 bg-[#FFFDF5] text-[#2b2a16] hover:border-[#556B2F]/50'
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
          {disabled ? (
            <Lock size={13} className="text-[#2b2a16]/45" />
          ) : (
            <ChevronDown
              size={14}
              className={`text-[#394d22] transition-transform duration-200 ${
                open ? 'rotate-180 text-[#de5b2d]' : ''
              }`}
            />
          )}
        </span>
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-[calc(100%+8px)] right-0 z-50 w-full ${menuMinWidthClass} overflow-hidden rounded-3xl border border-[#394d22]/20 bg-[#FFFDF5]/95 shadow-xl backdrop-blur-md`}
        >
          <div className="flex items-center justify-between border-b border-dashed border-[#394d22]/20 bg-[#eef3e2]/75 px-3.5 py-2 font-mono text-[10px] font-bold tracking-wider text-[#556B2F] uppercase">
            <span className="flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#de5b2d]" />
              {menuHeaderTitle}
            </span>
            {menuHeaderBadge && <span>{menuHeaderBadge}</span>}
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5">
            {options.map((opt) => {
              const selected = opt.value === value;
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

interface ManagerProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  storeName?: string;
  image?: string | null;
}

interface ProductItem {
  _id: string;
  name: string;
  description?: string;
  category: string;
  storeName: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  imageUrl: string;
  isFeatured?: boolean;
}

interface OrderItemLine {
  productId?: string;
  name: string;
  qty: number;
  price: number;
}

type OrderDecisionKey = 'pending' | 'approved' | 'approved_payment_due' | 'disapproved' | 'cancelled';

interface StoreOrder {
  _id: string;
  orderId: string;
  userName?: string;
  userEmail?: string;
  customerPhone?: string;
  storeName?: string;
  items: OrderItemLine[];
  total: number;
  paymentMethod?: string;
  paymentStatus?: string;
  approvalStatus?: string;
  orderStatus: string;
  displayStatus?: 'approved' | 'approved_payment_due' | 'rejected';
  address: string;
  createdAt?: string;
}

interface StoreTransaction {
  _id: string;
  transactionId: string;
  orderId: string;
  customerName?: string;
  customerEmail?: string;
  storeName?: string;
  paymentMethod: 'stripe' | 'cod';
  amount: number;
  status: string;
  createdAt?: string;
}

function getOrderDecisionKey(order: StoreOrder): OrderDecisionKey {
  if (order.orderStatus === 'cancelled') return 'cancelled';
  if (order.approvalStatus === 'disapproved' || order.orderStatus === 'disapproved') {
    return 'disapproved';
  }
  const isApproved =
    order.approvalStatus === 'approved' ||
    order.orderStatus === 'approved' ||
    order.orderStatus === 'confirmed' ||
    order.orderStatus === 'preparing' ||
    order.orderStatus === 'ready_for_delivery' ||
    order.orderStatus === 'out_for_delivery' ||
    order.orderStatus === 'delivered';

  if (isApproved) {
    if (order.paymentMethod !== 'cod' && order.paymentStatus !== 'paid') {
      return 'approved_payment_due';
    }
    return 'approved';
  }
  return 'pending';
}

function getOrderStatusLabel(key: OrderDecisionKey): string {
  switch (key) {
    case 'approved':
      return 'Approved';
    case 'approved_payment_due':
      return 'Approved — Payment Due';
    case 'disapproved':
      return 'Rejected';
    case 'cancelled':
      return 'Cancelled by Customer';
    default:
      return 'Pending Review';
  }
}

const ORDER_DROPDOWN_OPTIONS: CuteDropdownOption[] = [
  { value: 'approved', label: 'Approved', icon: '✅' },
  { value: 'approved_payment_due', label: 'Approved — Payment Due', icon: '⏳' },
  { value: 'disapproved', label: 'Rejected', icon: '❌' },
];

const ORDER_FILTER_TABS: Array<{ key: 'all' | 'approved' | 'approved_payment_due' | 'rejected'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'approved', label: 'Approved' },
  { key: 'approved_payment_due', label: 'Approved — Payment Due' },
  { key: 'rejected', label: 'Rejected' },
];

const CHART_COLORS = ['#556B2F', '#de5b2d', '#b45309', '#394d22', '#9b2c2c'];

function formatDate(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function stockBadge(stock: number) {
  if (stock <= 0) {
    return { label: 'Out of Stock', cls: 'border-[#9b2c2c]/25 bg-[#fef2f2] text-[#9b2c2c]' };
  }
  if (stock <= 10) {
    return { label: `Low (${stock})`, cls: 'border-[#b45309]/25 bg-[#fef9ec] text-[#92400e]' };
  }
  return { label: `In Stock (${stock})`, cls: 'border-[#556B2F]/30 bg-[#eef3e2] text-[#394d22]' };
}

export default function ManagerDashboardPage() {
  const router = useRouter();
  const { data: sessionData, isPending: sessionPending } = authClient.useSession();

  const [tab, setTab] = useState<ManagerTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState<ManagerProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [orderCounts, setOrderCounts] = useState<Record<string, number>>({});
  const [transactions, setTransactions] = useState<StoreTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [productSearch, setProductSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | 'approved' | 'approved_payment_due' | 'rejected'>('all');
  const [txnFilter, setTxnFilter] = useState('all');

  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [productToDelete, setProductToDelete] = useState<ProductItem | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<StoreOrder | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GroceryCategoryKey>('vegetables');
  const [storeName, setStoreName] = useState('GreenBasket Flagship');
  const [unit, setUnit] = useState('1 kg');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stock, setStock] = useState('25');
  const [imageUrl, setImageUrl] = useState('');
  const [imageLoadError, setImageLoadError] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [submittingProduct, setSubmittingProduct] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const categoryOptions = useMemo<CuteDropdownOption[]>(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      const key = normalizeCategory(p.category);
      counts[key] = (counts[key] || 0) + 1;
    }
    return GROCERY_CATEGORIES.map((cat) => ({
      value: cat.key,
      label: cat.label,
      icon: cat.emoji,
      count: counts[cat.key] || 0,
    }));
  }, [products]);

  useEffect(() => {
    setImageLoadError(false);
  }, [imageUrl]);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.user) {
            const u = data.user as Record<string, unknown>;
            const resolvedStore = String(
              u.storeName || u.assignedStore || 'GreenBasket Flagship'
            );
            setProfile({
              id: String(u.id || u._id || ''),
              name: String(u.name || 'Store Manager'),
              email: String(u.email || ''),
              role: String(u.role || 'store_manager').toLowerCase(),
              storeName: resolvedStore,
              image: typeof u.image === 'string' ? u.image : null,
            });
            setStoreName(resolvedStore);
            return;
          }
        }
        if (sessionData?.user) {
          const u = sessionData.user as unknown as Record<string, unknown>;
          const resolvedStore = String(u.storeName || 'GreenBasket Flagship');
          setProfile({
            id: String(u.id || ''),
            name: String(u.name || 'Store Manager'),
            email: String(u.email || ''),
            role: String(u.role || 'store_manager').toLowerCase(),
            storeName: resolvedStore,
            image: typeof u.image === 'string' ? u.image : null,
          });
          setStoreName(resolvedStore);
        } else {
          setProfile(null);
        }
      } catch {
        if (active) setProfile(null);
      } finally {
        if (active) setAuthChecked(true);
      }
    }
    void loadSession();
    return () => {
      active = false;
    };
  }, [sessionData?.user]);

  const fetchManagerData = useCallback(async () => {
    if (!authChecked && sessionPending) return;
    if (!profile) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const storeQuery = profile.storeName
        ? `storeName=${encodeURIComponent(profile.storeName)}`
        : '';

      const [prodRes, ordRes, txnRes] = await Promise.all([
        fetch(`${API_BASE}/api/products?limit=200${storeQuery ? `&${storeQuery}` : ''}`, {
          cache: 'no-store',
          credentials: 'include',
        }),
        fetch(`${API_BASE}/api/orders/manager?${storeQuery}`, {
          cache: 'no-store',
          credentials: 'include',
        }),
        fetch(
          `${API_BASE}/api/transactions/manager?${storeQuery}${
            txnFilter !== 'all' ? `&status=${encodeURIComponent(txnFilter)}` : ''
          }`,
          { cache: 'no-store', credentials: 'include' }
        ),
      ]);

      if (prodRes.ok) {
        const pData = await prodRes.json().catch(() => null);
        setProducts(Array.isArray(pData?.products) ? pData.products : []);
      }
      if (ordRes.ok) {
        const oData = await ordRes.json().catch(() => null);
        setOrders(Array.isArray(oData?.orders) ? oData.orders : []);
        setOrderCounts(oData?.counts && typeof oData.counts === 'object' ? oData.counts : {});
      }
      if (txnRes.ok) {
        const tData = await txnRes.json().catch(() => null);
        setTransactions(Array.isArray(tData?.transactions) ? tData.transactions : []);
      }
    } catch {
      toast.error('Failed to load store manager data.');
    } finally {
      setLoading(false);
    }
  }, [authChecked, profile, sessionPending, txnFilter]);

  useEffect(() => {
    void fetchManagerData();
  }, [fetchManagerData]);

  const inventoryStats = useMemo(() => {
    let available = 0;
    let lowStock = 0;
    let outOfStock = 0;

    for (const p of products) {
      const s = Number(p.stock || 0);
      if (s <= 0) outOfStock += 1;
      else if (s <= 10) lowStock += 1;
      else available += 1;
    }

    const pendingOrders = orders.filter((o) => o.orderStatus === 'pending').length;
    const completedOrders = orders.filter((o) => o.orderStatus === 'delivered').length;
    const totalSales = orders
      .filter((o) => o.paymentStatus === 'paid' || o.orderStatus === 'delivered')
      .reduce((sum, o) => sum + Number(o.total || 0), 0);

    return {
      totalProducts: products.length,
      available,
      lowStock,
      outOfStock,
      totalOrders: orderCounts.all ?? orders.length,
      pendingOrders,
      completedOrders,
      totalSales,
    };
  }, [products, orders, orderCounts]);

  const chartData = useMemo(
    () => [
      { name: 'Total SKU', value: inventoryStats.totalProducts },
      { name: 'Low Stock', value: inventoryStats.lowStock },
      { name: 'Out Stock', value: inventoryStats.outOfStock },
      { name: 'Pending', value: inventoryStats.pendingOrders },
      { name: 'Delivered', value: inventoryStats.completedOrders },
    ],
    [inventoryStats]
  );

  const visibleProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.storeName.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const visibleOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => {
      const key = getOrderDecisionKey(o);
      if (orderFilter === 'rejected') return key === 'disapproved' || key === 'cancelled';
      return key === orderFilter;
    });
  }, [orders, orderFilter]);

  const resetForm = () => {
    setEditingProduct(null);
    setName('');
    setDescription('');
    setCategory('vegetables');
    setStoreName(profile?.storeName || 'GreenBasket Flagship');
    setUnit('1 kg');
    setPrice('');
    setDiscountPrice('');
    setStock('25');
    setImageUrl('');
    setImageLoadError(false);
    setIsFeatured(false);
  };

  const openEditModal = (product: ProductItem) => {
    setEditingProduct(product);
    setName(product.name);
    setDescription(product.description || '');
    setCategory(normalizeCategory(product.category));
    setStoreName(product.storeName);
    setUnit(product.unit);
    setPrice(String(product.price));
    setDiscountPrice(product.discountPrice ? String(product.discountPrice) : '');
    setStock(String(product.stock));
    setImageUrl(product.imageUrl);
    setImageLoadError(false);
    setIsFeatured(Boolean(product.isFeatured));
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !imageUrl.trim() || !price) {
      toast.error('Please fill product name, image, and price.');
      return;
    }

    try {
      setSubmittingProduct(true);
      const res = await fetch(`${API_BASE}/api/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category,
          storeName: profile?.storeName || storeName.trim(),
          unit: unit.trim() || '1 kg',
          price: Number(price),
          discountPrice: discountPrice ? Number(discountPrice) : null,
          stock: Math.max(0, Number(stock || 0)),
          imageUrl: imageUrl.trim(),
          isFeatured,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Failed to add product.');
      }
      toast.success(`${name.trim()} added to ${profile?.storeName || 'store'}!`);
      resetForm();
      setTab('store');
      void fetchManagerData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSubmittingProduct(false);
    }
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    try {
      setSubmittingProduct(true);
      const res = await fetch(`${API_BASE}/api/products/${editingProduct._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category,
          unit: unit.trim(),
          price: Number(price),
          discountPrice: discountPrice ? Number(discountPrice) : null,
          stock: Math.max(0, Number(stock || 0)),
          imageUrl: imageUrl.trim(),
          isFeatured,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Failed to update product.');
      }
      toast.success('Product updated.');
      resetForm();
      void fetchManagerData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSubmittingProduct(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!productToDelete) return;
    try {
      const res = await fetch(`${API_BASE}/api/products/${productToDelete._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Failed to delete product.');
      }
      toast.success(`Deleted ${productToDelete.name}.`);
      setProductToDelete(null);
      void fetchManagerData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleOrderDecisionChange = async (order: StoreOrder, nextChoice: string) => {
    if (order.orderStatus === 'cancelled') {
      toast.error('Cancelled orders cannot be reopened by a manager.');
      return;
    }

    const backendStatus =
      nextChoice === 'approved_payment_due' ? 'approved' : nextChoice;

    try {
      setUpdatingOrderId(order._id);
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(order._id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ orderStatus: backendStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Could not update order status.');
      }
      const label =
        nextChoice === 'approved_payment_due'
          ? 'Approved — Payment Due'
          : nextChoice === 'disapproved'
            ? 'Rejected'
            : 'Approved';
      toast.success(`${order.orderId} → ${label}`);
      void fetchManagerData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
      await authClient.signOut();
    } finally {
      router.replace('/sign-in');
      router.refresh();
    }
  };

  const displayName = profile?.name || 'Store Manager';
  const displayEmail = profile?.email || 'manager@greenbasket.app';
  const profileHref = profile?.id ? `/profile/manager/${encodeURIComponent(profile.id)}` : '/profile/manager';

  if (authChecked && !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 pt-36 text-[#2b2a16]">
        <div className="max-w-sm rounded-3xl border border-[#394d22]/20 bg-[#eef3e2]/70 p-8 text-center backdrop-blur-sm">
          <Store className="mx-auto mb-3 h-8 w-8 text-[#556B2F]" />
          <h1 className="text-xl font-black">Store Manager Sign In Required</h1>
          <p className="mt-1.5 text-xs text-[#2b2a16]/70">
            Manage your assigned store catalog, incoming orders, and receipts after signing in.
          </p>
          <Link
            href="/sign-in?redirect=/dashboard/manager"
            className="mt-5 inline-flex rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const activeCategoryMeta = CATEGORY_META_MAP.get(category);
  const previewPrice = Number(price) || 0;
  const previewDiscount =
    discountPrice && Number(discountPrice) > 0 && Number(discountPrice) < previewPrice
      ? Number(discountPrice)
      : null;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#FFFDF5] pt-36 pb-16 text-[#2b2a16] sm:pt-40">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <div
          style={{
            backgroundImage: 'radial-gradient(rgba(57, 77, 34, 0.14) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
          className="absolute inset-0"
        />
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#eef3e2]/80 blur-3xl" />
        <div className="absolute right-[-80px] bottom-12 h-96 w-96 rounded-full bg-[#de5b2d]/10 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/85 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#de5b2d]" />
            <span className="font-mono text-xs font-bold tracking-wider uppercase">
              Store Manager Hub
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-1.5 text-xs font-semibold"
          >
            {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>{sidebarOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <aside
            className={`${
              sidebarOpen ? 'block' : 'hidden'
            } space-y-4 lg:sticky lg:top-40 lg:col-span-3 lg:block`}
          >
            <div className="rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5 shadow-[0_6px_24px_rgba(57,77,34,0.06)] backdrop-blur-md">
              <div className="flex items-center gap-3 border-b border-dashed border-[#394d22]/20 pb-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#556B2F]/35 bg-[#eef3e2]">
                  {profile?.image ? (
                    <img
                      src={profile.image}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-mono text-sm font-black text-[#394d22]">
                      {displayName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold">{displayName}</p>
                  <p className="truncate text-[11px] text-[#2b2a16]/65">{displayEmail}</p>
                  <span className="mt-1 inline-flex max-w-full items-center gap-1 truncate rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#556B2F] uppercase">
                    <Store className="h-2.5 w-2.5 shrink-0 text-[#de5b2d]" />
                    <span className="truncate">{profile?.storeName || 'GreenBasket Flagship'}</span>
                  </span>
                </div>
              </div>

              <nav aria-label="Store Manager Dashboard" className="mt-4 space-y-1">
                {(
                  [
                    ['overview', 'Overview', LayoutDashboard],
                    ['store', 'My Store', Store],
                    ['add', 'Add Product', PlusCircle],
                    ['orders', 'Manage Orders', PackageCheck],
                    ['transactions', 'Transactions', Receipt],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTab(key);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                      tab === key
                        ? 'bg-[#556B2F] text-[#FFFDF5]'
                        : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </span>
                    {key === 'orders' && inventoryStats.pendingOrders > 0 && (
                      <span className="rounded-full bg-[#de5b2d] px-2 py-0.5 font-mono text-[10px] text-[#FFFDF5]">
                        {inventoryStats.pendingOrders}
                      </span>
                    )}
                    {key === 'store' && products.length > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          tab === 'store'
                            ? 'bg-[#FFFDF5] text-[#394d22]'
                            : 'bg-[#eef3e2] text-[#394d22]'
                        }`}
                      >
                        {products.length}
                      </span>
                    )}
                  </button>
                ))}

                <Link
                  href={profileHref}
                  onClick={() => setSidebarOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <UserCircle2 className="h-4 w-4 text-[#556B2F]" />
                  <span>Manager Profile</span>
                </Link>
              </nav>

              <div className="mt-4 rounded-2xl border border-[#de5b2d]/30 bg-[#fef9ec] p-3 text-[11px] text-[#92400e]">
                <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#de5b2d]" />
                  Store Policy
                </p>
                <p className="mt-1">
                  Managers cannot purchase items from their own assigned store.
                </p>
              </div>

              <div className="mt-4 space-y-1 border-t border-dashed border-[#394d22]/20 pt-4">
                <Link
                  href="/shop"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <Home className="h-3.5 w-3.5 text-[#556B2F]" />
                  <span>View Shop</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#9b2c2c]/20 bg-[#fef2f2]/70 px-3.5 py-2 text-xs font-semibold text-[#9b2c2c] transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          <section className="space-y-6 lg:col-span-9">
            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#394d22]/15 bg-gradient-to-r from-[#FFFDF5] via-[#eef3e2]/75 to-[#fff4ef]/70 p-6 shadow-[0_6px_24px_rgba(57,77,34,0.05)] backdrop-blur-md sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#556B2F]/25 bg-[#FFFDF5] px-3 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#556B2F] uppercase">
                    <Sparkles className="h-3 w-3 text-[#de5b2d]" />
                    {profile?.storeName || 'Assigned Store'}
                  </span>
                  <span className="font-mono text-[11px] text-[#2b2a16]/65">{displayName}</span>
                </div>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-[#2b2a16]">
                  {tab === 'overview'
                    ? 'Store Manager Overview'
                    : tab === 'store'
                      ? 'My Store Inventory'
                      : tab === 'add'
                        ? 'Add Grocery Product'
                        : tab === 'orders'
                          ? 'Manage Store Orders'
                          : 'Store Transactions'}
                </h1>
                <p className="mt-0.5 text-xs text-[#2b2a16]/70">
                  Scoped strictly to your assigned store catalog, incoming customer orders, and settlements.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={profileHref}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-4 py-2 font-mono text-[11px] font-bold text-[#394d22] uppercase transition hover:bg-[#eef3e2]"
                >
                  <UserCircle2 className="h-3.5 w-3.5" />
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setTab('add');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Product
                </button>
              </div>
            </div>

            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    ['Total Products', inventoryStats.totalProducts, Boxes, 'bg-[#FFFDF5]/90'],
                    ['Available', inventoryStats.available, CheckCircle2, 'bg-[#eef3e2]/85'],
                    ['Low Stock', inventoryStats.lowStock, AlertTriangle, 'bg-[#fef9ec]/85'],
                    ['Out of Stock', inventoryStats.outOfStock, Ban, 'bg-[#fef2f2]/80'],
                    ['Total Orders', inventoryStats.totalOrders, PackageCheck, 'bg-[#FFFDF5]/90'],
                    ['Pending Orders', inventoryStats.pendingOrders, Loader2, 'bg-[#fef9ec]/85'],
                    ['Completed', inventoryStats.completedOrders, CheckCircle2, 'bg-[#eef3e2]/85'],
                    ['Total Sales', `৳${inventoryStats.totalSales.toLocaleString()}`, TrendingUp, 'bg-[#FFFDF5]/90'],
                  ].map(([label, val, Icon, surface]) => {
                    const Comp = Icon as React.ElementType;
                    return (
                      <div
                        key={String(label)}
                        className={`rounded-2xl border border-[#394d22]/15 ${surface} p-5`}
                      >
                        <div className="flex items-center justify-between text-[#556B2F]">
                          <span className="font-mono text-[10px] font-bold uppercase">{label}</span>
                          <Comp className="h-4 w-4 text-[#de5b2d]" />
                        </div>
                        <p className="mt-2 text-2xl font-black">{val}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="font-mono text-xs font-bold tracking-wider text-[#394d22] uppercase">
                      Store Snapshot
                    </h2>
                    <span className="font-mono text-[10px] text-[#2b2a16]/55">Live</span>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                      >
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fill: '#394d22' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 10, fill: '#394d22' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: '#eef3e2' }}
                          contentStyle={{
                            backgroundColor: '#FFFDF5',
                            borderColor: 'rgba(57,77,34,0.25)',
                            borderRadius: 12,
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="value" radius={[10, 10, 4, 4]}>
                          {chartData.map((entry, idx) => (
                            <Cell
                              key={entry.name}
                              fill={CHART_COLORS[idx % CHART_COLORS.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {tab === 'store' && (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/85 p-5 backdrop-blur-md">
                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search store products..."
                    className="w-full rounded-full border border-[#394d22]/20 bg-[#FFFDF5] py-2 pr-4 pl-9 text-xs outline-none focus:border-[#556B2F]"
                  />
                </div>

                {loading ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#556B2F]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading products...</span>
                  </div>
                ) : visibleProducts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/50 py-12 text-center text-xs font-bold">
                    No products found for {profile?.storeName || 'this store'}.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {visibleProducts.map((p) => {
                      const catMeta = CATEGORY_META_MAP.get(normalizeCategory(p.category));
                      const badge = stockBadge(Number(p.stock || 0));
                      return (
                        <div
                          key={p._id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 transition hover:border-[#556B2F]/45"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-16 w-16 shrink-0 rounded-xl border border-[#394d22]/15 bg-[#eef3e2] object-cover"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate text-sm font-black">{p.name}</p>
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <p className="mt-0.5 font-mono text-[10px] text-[#556B2F]">
                                {catMeta ? `${catMeta.emoji} ${catMeta.label}` : p.category} · {p.unit}
                              </p>
                              <p className="mt-1 font-mono text-xs font-black">
                                ৳{p.discountPrice ?? p.price}{' '}
                                {p.discountPrice ? (
                                  <span className="text-[10px] text-[#2b2a16]/50 line-through">
                                    ৳{p.price}
                                  </span>
                                ) : null}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col gap-1.5">
                            <Link
                              href={`/products/${p._id}`}
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-2.5 py-1 font-mono text-[10px] font-bold text-[#394d22] transition hover:bg-[#eef3e2]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Details
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2]/70 px-2.5 py-1 font-mono text-[10px] font-bold transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setProductToDelete(p)}
                              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#9b2c2c]/25 bg-[#fef2f2] px-2.5 py-1 font-mono text-[10px] font-bold text-[#9b2c2c] transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'add' && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <form
                  onSubmit={handleCreateProduct}
                  className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-6 backdrop-blur-md xl:col-span-8"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Product Name
                      </label>
                      <input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Organic Farm Spinach"
                        className="mt-1 w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Store Name
                      </label>
                      <input
                        value={profile?.storeName || storeName}
                        disabled
                        className="mt-1 w-full rounded-xl border border-[#394d22]/15 bg-[#eef3e2]/75 px-3.5 py-2 text-xs font-bold text-[#394d22]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Category
                      </label>
                      <CuteDropdown
                        value={category}
                        onChange={(next) => setCategory(next as GroceryCategoryKey)}
                        options={categoryOptions}
                        ariaLabel="Select grocery category"
                        menuHeaderTitle="Pantry Aisles"
                        menuHeaderBadge={`${GROCERY_CATEGORIES.length} types`}
                        menuMinWidthClass="min-w-[260px]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Unit
                      </label>
                      <input
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        placeholder="1 kg, 500 ml, 1 dozen"
                        className="mt-1 w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Price (৳)
                      </label>
                      <input
                        required
                        type="number"
                        step="0.01"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Discount Price (Optional)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={discountPrice}
                        onChange={(e) => setDiscountPrice(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Stock Qty
                      </label>
                      <input
                        required
                        type="number"
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                        Image URL or Upload
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          required
                          value={imageUrl}
                          onChange={(e) => setImageUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                        />
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2] px-3 py-2 font-mono text-[10px] font-bold text-[#394d22] transition hover:bg-[#556B2F] hover:text-[#FFFDF5]">
                          <Upload className="h-3.5 w-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageFile}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="font-mono text-[10px] font-bold uppercase text-[#394d22]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Freshness notes, farm origin, storage tips..."
                      className="mt-1 w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3.5 py-2 text-xs font-semibold outline-none focus:border-[#556B2F]"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                    />
                    Feature on Home Page
                  </label>

                  <button
                    type="submit"
                    disabled={submittingProduct}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#556B2F] px-6 py-3 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-50"
                  >
                    {submittingProduct && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submittingProduct ? 'Saving...' : 'Add Product'}
                  </button>
                </form>

                {/* Live Card Preview */}
                <div className="space-y-3 rounded-3xl border border-[#394d22]/15 bg-[#eef3e2]/75 p-5 backdrop-blur-md xl:col-span-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold tracking-wider text-[#394d22] uppercase">
                      Live Card Preview
                    </span>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="cursor-pointer font-mono text-[10px] font-bold text-[#9b2c2c] hover:underline"
                      >
                        Clear image
                      </button>
                    )}
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5]">
                    <div className="relative flex h-48 items-center justify-center bg-[#eef3e2]/50">
                      {imageUrl && !imageLoadError ? (
                        <img
                          src={imageUrl}
                          alt={name || 'Product preview'}
                          onError={() => setImageLoadError(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-[#394d22]/50">
                          <ImageOff className="h-7 w-7" />
                          <span className="font-mono text-[10px] font-bold uppercase">
                            {imageLoadError ? 'Invalid image URL' : 'Upload or paste image URL'}
                          </span>
                        </div>
                      )}
                      {previewDiscount !== null && (
                        <span className="absolute top-3 left-3 rounded-full bg-[#de5b2d] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FFFDF5]">
                          SALE
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5 p-4">
                      <p className="font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                        {activeCategoryMeta?.emoji} {activeCategoryMeta?.label} · {unit || '1 kg'}
                      </p>
                      <h3 className="text-base font-black">
                        {name.trim() || 'Untitled Grocery Item'}
                      </h3>
                      <p className="line-clamp-2 text-xs text-[#2b2a16]/70">
                        {description.trim() || 'Add a short freshness description for shoppers.'}
                      </p>
                      <div className="flex items-center justify-between pt-2">
                        <div className="font-mono text-sm font-black">
                          ৳{(previewDiscount ?? previewPrice).toLocaleString()}
                          {previewDiscount !== null && (
                            <span className="ml-1.5 text-xs text-[#2b2a16]/45 line-through">
                              ৳{previewPrice.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <span className="rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#394d22]">
                          Stock: {Math.max(0, Number(stock) || 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/85 p-5 backdrop-blur-md">
                <div className="flex flex-wrap gap-1.5">
                  {ORDER_FILTER_TABS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setOrderFilter(item.key)}
                      className={`cursor-pointer rounded-full px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase transition ${
                        orderFilter === item.key
                          ? 'bg-[#556B2F] text-[#FFFDF5]'
                          : 'border border-[#394d22]/15 bg-[#eef3e2]/65 text-[#394d22] hover:bg-[#eef3e2]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {loading ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#556B2F]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading orders...</span>
                  </div>
                ) : visibleOrders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/50 py-12 text-center text-xs font-bold">
                    No orders in this status.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visibleOrders.map((order) => {
                      const decisionKey = getOrderDecisionKey(order);
                      const isCancelledByCustomer = decisionKey === 'cancelled';
                      const dropdownValue =
                        decisionKey === 'pending' ? 'approved_payment_due' : decisionKey;

                      return (
                        <div
                          key={order._id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 transition hover:border-[#556B2F]/45 sm:flex-row sm:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-black text-[#394d22]">
                                {order.orderId}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  decisionKey === 'approved'
                                    ? 'border-[#556B2F]/30 bg-[#eef3e2] text-[#394d22]'
                                    : decisionKey === 'approved_payment_due'
                                      ? 'border-[#b45309]/25 bg-[#fef9ec] text-[#92400e]'
                                      : 'border-[#9b2c2c]/25 bg-[#fef2f2] text-[#9b2c2c]'
                                }`}
                              >
                                {getOrderStatusLabel(decisionKey)}
                              </span>
                              <span className="font-mono text-[10px] text-[#2b2a16]/65 uppercase">
                                {order.paymentMethod || 'cod'}
                              </span>
                            </div>
                            <p className="text-xs text-[#2b2a16]/75">
                              {order.userName || order.userEmail}
                              {order.customerPhone ? ` · ${order.customerPhone}` : ''} ·{' '}
                              {formatDate(order.createdAt)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="mr-1 font-mono text-sm font-black">
                              ৳{Number(order.total || 0).toLocaleString()}
                            </span>

                            <CuteDropdown
                              value={dropdownValue}
                              disabled={updatingOrderId === order._id || isCancelledByCustomer}
                              onChange={(next) => void handleOrderDecisionChange(order, next)}
                              options={
                                isCancelledByCustomer
                                  ? [
                                      {
                                        value: 'cancelled',
                                        label: 'Cancelled by Customer',
                                        icon: '🔒',
                                      },
                                    ]
                                  : ORDER_DROPDOWN_OPTIONS
                              }
                              ariaLabel={`Order status for ${order.orderId}`}
                              menuHeaderTitle="Order Status"
                              menuHeaderBadge={
                                decisionKey === 'disapproved' ? 'Editable' : '3 states'
                              }
                              className="w-52"
                              menuMinWidthClass="min-w-[230px]"
                            />

                            <button
                              type="button"
                              onClick={() => setSelectedOrder(order)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2]/70 px-3 py-2 font-mono text-[10px] font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Receipt
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'transactions' && (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/85 p-5 backdrop-blur-md">
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'pending', 'paid', 'cancelled', 'refunded', 'failed'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTxnFilter(st)}
                      className={`cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] font-bold uppercase transition ${
                        txnFilter === st
                          ? 'bg-[#556B2F] text-[#FFFDF5]'
                          : 'border border-[#394d22]/15 bg-[#eef3e2]/65 text-[#394d22] hover:bg-[#eef3e2]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {transactions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/50 py-12 text-center text-xs font-bold">
                    No transactions for this store filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {transactions.map((txn) => (
                      <div
                        key={txn._id}
                        className="flex flex-col justify-between gap-2 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-mono text-xs font-black text-[#394d22]">
                            {txn.transactionId} · Order {txn.orderId}
                          </p>
                          <p className="text-xs text-[#2b2a16]/70">
                            {txn.customerName || txn.customerEmail} · {formatDate(txn.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#394d22]">
                            {txn.paymentMethod} · {txn.status}
                          </span>
                          <span className="font-mono text-sm font-black">
                            ৳{Number(txn.amount || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <AnimatePresence>
        {editingProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => resetForm()}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/40 p-4 backdrop-blur-xs"
          >
            <form
              onSubmit={handleSaveEditProduct}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md space-y-3 rounded-3xl border border-[#394d22]/25 bg-[#FFFDF5] p-6 shadow-xl"
            >
              <h2 className="text-lg font-black">Edit {editingProduct.name}</h2>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
                className="w-full rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-2 text-xs outline-none focus:border-[#556B2F]"
              />
              <CuteDropdown
                value={category}
                onChange={(next) => setCategory(next as GroceryCategoryKey)}
                options={categoryOptions}
                ariaLabel="Edit product category"
                menuHeaderTitle="Pantry Aisles"
                menuHeaderBadge={`${GROCERY_CATEGORIES.length} types`}
                menuMinWidthClass="min-w-[260px]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Price"
                  className="rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-2 text-xs outline-none focus:border-[#556B2F]"
                />
                <input
                  type="number"
                  step="0.01"
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value)}
                  placeholder="Discount price"
                  className="rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-2 text-xs outline-none focus:border-[#556B2F]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="Stock"
                  className="rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-2 text-xs outline-none focus:border-[#556B2F]"
                />
                <input
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Unit"
                  className="rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-2 text-xs outline-none focus:border-[#556B2F]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="cursor-pointer rounded-xl border border-[#394d22]/20 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingProduct}
                  className="cursor-pointer rounded-xl bg-[#556B2F] px-4 py-2 text-xs font-semibold text-[#FFFDF5] disabled:opacity-50"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {productToDelete && (
          <motion.div
            role="alertdialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setProductToDelete(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/45 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm space-y-4 rounded-3xl border border-[#9b2c2c]/30 bg-[#FFFDF5] p-6 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#9b2c2c]/25 bg-[#fef2f2] text-[#9b2c2c]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <span className="font-mono text-[10px] font-bold text-[#9b2c2c] uppercase">
                    Remove Product
                  </span>
                  <h3 className="mt-0.5 text-base font-black">Delete {productToDelete.name}?</h3>
                  <p className="mt-1 text-xs text-[#2b2a16]/75">
                    This removes the product from {productToDelete.storeName}.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProductToDelete(null)}
                  className="cursor-pointer rounded-xl border border-[#394d22]/20 px-4 py-2 text-xs font-semibold"
                >
                  Keep
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteProduct()}
                  className="cursor-pointer rounded-xl bg-[#9b2c2c] px-4 py-2 text-xs font-semibold text-[#FFFDF5]"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedOrder && (
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/40 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md space-y-4 rounded-3xl border border-[#394d22]/25 bg-[#FFFDF5] p-6 shadow-xl"
            >
              <div className="flex items-start justify-between border-b border-dashed border-[#394d22]/20 pb-3">
                <div>
                  <span className="font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                    Order Receipt
                  </span>
                  <h3 className="text-xl font-black">{selectedOrder.orderId}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#394d22]/20 bg-[#eef3e2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                <p>
                  <strong>Customer:</strong> {selectedOrder.userName || selectedOrder.userEmail}
                </p>
                {selectedOrder.customerPhone && (
                  <p>
                    <strong>Phone:</strong> {selectedOrder.customerPhone}
                  </p>
                )}
                <p>
                  <strong>Address:</strong> {selectedOrder.address}
                </p>
              </div>
              <div className="space-y-1.5 rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/65 p-3.5 text-xs">
                {selectedOrder.items?.map((item, i) => (
                  <div key={`${item.name}-${i}`} className="flex justify-between">
                    <span>
                      <strong>{item.qty}x</strong> {item.name}
                    </span>
                    <span className="font-mono">৳{(item.price * item.qty).toLocaleString()}</span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-[#394d22]/15 pt-2 font-black">
                  <span>Total</span>
                  <span className="font-mono">৳{Number(selectedOrder.total || 0).toLocaleString()}</span>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="cursor-pointer rounded-xl bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}