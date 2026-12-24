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
  Users,
  Receipt,
  ClipboardList,
  UserCircle2,
  LogOut,
  Menu,
  X,
  Store,
  Package,
  ShoppingBag,
  Hourglass,
  CheckCircle2,
  Wallet,
  Sparkles,
  Home,
  Search,
  RefreshCw,
  ShieldCheck,
  Loader2,
  Truck,
  Eye,
  Ban,
  Check,
  ChevronDown,
  Trash2,
  ExternalLink,
  SlidersHorizontal,
  RotateCcw,
  Tag,
  AlertTriangle,
} from 'lucide-react';
import { authClient } from '@/lib/authClient';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

type AdminTab = 'overview' | 'users' | 'products' | 'orders' | 'transactions';
type UsersSubTab = 'users' | 'stores';
type RoleFilter = 'all' | 'customer' | 'manager' | 'admin';
type AuthStatus = 'checking' | 'unauthenticated' | 'forbidden' | 'admin';

interface AggregatedStats {
  customerCount: number;
  managerCount: number;
  storeCount: number;
  productCount: number;
  orderCount: number;
  pendingOrders: number;
  activeOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  paidRevenue: number;
}

interface SectionErrors {
  users: string | null;
  products: string | null;
  orders: string | null;
  transactions: string | null;
}

const GROCERY_CATEGORIES = [
  { key: 'vegetables', label: 'Vegetables', emoji: '🥬', aliases: ['vegetable', 'veggies', 'greens', 'produce'] },
  { key: 'fruits', label: 'Fruits', emoji: '🍓', aliases: ['fruit', 'fresh fruits', 'orchard'] },
  { key: 'dairy-eggs', label: 'Dairy & Milk', emoji: '🥛', aliases: ['dairy', 'milk', 'eggs', 'cheese', 'yogurt'] },
  { key: 'packaged-foods', label: 'Packaged Foods', emoji: '📦', aliases: ['packaged', 'packet foods', 'packet food', 'canned', 'instant', 'ready to eat'] },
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
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'name_asc'
  | 'name_desc';

const SORT_OPTIONS: { value: SortOption; label: string; emoji: string }[] = [
  { value: 'newest', label: 'Newest → Oldest', emoji: '✨' },
  { value: 'oldest', label: 'Oldest → Newest', emoji: '🕰️' },
  { value: 'price_asc', label: 'Price: Min → Max', emoji: '📈' },
  { value: 'price_desc', label: 'Price: Max → Min', emoji: '📉' },
  { value: 'name_asc', label: 'Name: A → Z', emoji: '🔤' },
  { value: 'name_desc', label: 'Name: Z → A', emoji: '🔡' },
];

interface UserRecord {
  _id: string;
  id?: string;
  authUserId?: string;
  name: string;
  email: string;
  image?: string;
  photoUrl?: string;
  role: 'customer' | 'manager' | 'admin' | string;
  storeName?: string;
  isActive?: boolean;
  source?: 'auth' | 'users' | string;
}

interface StoreRecord {
  _id?: string;
  id?: string;
  name?: string;
  storeName?: string;
  managerId?: string;
  managerUserId?: string;
  managerEmail?: string;
  managerName?: string;
}

interface StoreDirectoryItem {
  key: string;
  name: string;
  profileHref: string;
  managerName?: string;
  managerEmail?: string;
  hasManager: boolean;
  productCount: number;
  source: 'api' | 'products';
}

interface ProductRecord {
  _id: string;
  name: string;
  description?: string;
  category?: string;
  unit?: string;
  price: number;
  discountPrice?: number | null;
  discountedPrice?: number | null;
  salePrice?: number | null;
  stock?: number;
  storeId?: string;
  storeName?: string;
  managerName?: string;
  storeManager?: string;
  image?: string;
  imageUrl?: string;
  images?: string[];
  createdAt?: string;
}

interface OrderItem {
  productId?: string;
  name: string;
  storeName?: string;
  price: number;
  qty: number;
}

interface OrderRecord {
  _id: string;
  orderId: string;
  userEmail?: string;
  userName?: string;
  storeName?: string;
  items?: OrderItem[];
  total: number;
  paymentMethod?: 'cod' | 'stripe' | 'sslcommerz';
  paymentStatus?: 'unpaid' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  orderStatus: string;
  address?: string;
  createdAt?: string;
}

interface TransactionRecord {
  _id: string;
  transactionId: string;
  orderId: string;
  customerEmail: string;
  customerName: string;
  paymentMethod: 'stripe' | 'cod';
  amount: number;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  createdAt?: string;
}

interface TransactionSummary {
  totalCount: number;
  paidRevenue: number;
  codPendingAmount: number;
}

interface SessionProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  image?: string | null;
}

interface CuteDropdownOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  count?: number;
  mutedZero?: boolean;
}

interface ConfirmModalState {
  title: string;
  description: string;
  badge?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'neutral';
  onConfirm: () => void | Promise<void>;
}

function ErrorRetryBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#de5b2d]/40 bg-[#fef2f2] p-4 text-xs font-bold text-[#9b2c2c]">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#de5b2d]" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#9b2c2c]/30 bg-[#FFFDF5] px-3.5 py-1.5 font-mono text-[10px] font-black text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
      >
        <RefreshCw className="h-3 w-3" />
        Retry
      </button>
    </div>
  );
}

function CuteConfirmModal({
  modal,
  busy,
  onClose,
}: {
  modal: ConfirmModalState | null;
  busy: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, modal, onClose]);

  const tone = modal?.tone ?? 'danger';

  return (
    <AnimatePresence>
      {modal && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cute-confirm-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (!busy) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/45 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-5 rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-6 shadow-[7px_7px_0px_0px_#394d22]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 ${
                    tone === 'danger'
                      ? 'border-[#9b2c2c]/30 bg-[#fef2f2] text-[#9b2c2c]'
                      : 'border-[#394d22]/25 bg-[#eef3e2] text-[#394d22]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-[#556B2F] uppercase">
                    <Sparkles className="h-2.5 w-2.5 text-[#de5b2d]" />
                    {modal.badge || 'Confirm Action'}
                  </span>
                  <h2
                    id="cute-confirm-title"
                    className="mt-1 text-lg font-black leading-tight text-[#2b2a16]"
                  >
                    {modal.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                aria-label="Close confirmation modal"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#394d22]/25 bg-[#eef3e2] text-[#394d22] transition hover:bg-[#394d22] hover:text-[#FFFDF5] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="rounded-2xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/55 p-3.5 text-xs leading-relaxed font-medium text-[#2b2a16]/85">
              {modal.description}
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="cursor-pointer rounded-full border-2 border-[#394d22]/30 bg-[#FFFDF5] px-4 py-2 font-mono text-[11px] font-black text-[#394d22] uppercase transition hover:bg-[#eef3e2] disabled:opacity-50"
              >
                {modal.cancelLabel || 'Keep It'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void modal.onConfirm()}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-5 py-2 font-mono text-[11px] font-black text-[#FFFDF5] uppercase transition disabled:opacity-60 ${
                  tone === 'danger'
                    ? 'border-[#9b2c2c] bg-[#9b2c2c] shadow-[3px_3px_0px_0px_#2b2a16] hover:border-[#de5b2d] hover:bg-[#de5b2d]'
                    : 'border-[#394d22] bg-[#556B2F] shadow-[3px_3px_0px_0px_#2b2a16] hover:border-[#de5b2d] hover:bg-[#de5b2d]'
                }`}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                {modal.confirmLabel || 'Delete'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CuteDropdown({
  value,
  onChange,
  options,
  ariaLabel,
  menuHeaderTitle,
  menuHeaderBadge,
  disabled = false,
  className = '',
  menuMinWidthClass = 'min-w-[210px]',
  size = 'sm',
  alignRight = false,
}: {
  value: string;
  onChange: (next: string) => void;
  options: CuteDropdownOption[];
  ariaLabel: string;
  menuHeaderTitle: string;
  menuHeaderBadge?: string;
  disabled?: boolean;
  className?: string;
  menuMinWidthClass?: string;
  size?: 'sm' | 'md';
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

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const activeOption = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={wrapperRef} className={`relative ${open ? 'z-50' : 'z-10'} ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 font-mono font-black transition-all ${
          size === 'md' ? 'px-3.5 py-2.5 text-xs' : 'px-3 py-1.5 text-[11px] uppercase'
        } ${
          disabled
            ? 'cursor-not-allowed border-[#394d22]/20 bg-[#eef3e2]/60 text-[#2b2a16]/50 opacity-70'
            : open
              ? 'cursor-pointer border-[#394d22] bg-[#FFFDF5] text-[#2b2a16] shadow-[3px_3px_0px_0px_#de5b2d]'
              : 'cursor-pointer border-[#394d22]/35 bg-[#FFFDF5] text-[#2b2a16] hover:border-[#556B2F]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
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
            size={13}
            className={`text-[#394d22] transition-transform duration-200 ${
              open ? 'rotate-180 text-[#de5b2d]' : ''
            }`}
          />
        </span>
      </button>

      {open && !disabled && (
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
                  <span className="flex min-w-0 items-center gap-2">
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
                    {selected && <Check size={13} className="shrink-0" />}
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

const CHART_COLORS = ['#b45309', '#de5b2d', '#556B2F', '#9b2c2c'];

const ROLE_OPTIONS: CuteDropdownOption[] = [
  { value: 'customer', label: 'customer', icon: '🛒' },
  { value: 'manager', label: 'manager', icon: '🏪' },
  { value: 'admin', label: 'admin', icon: '🛡️' },
];

const ORDER_STATUS_OPTIONS: CuteDropdownOption[] = [
  { value: 'pending', label: 'pending', icon: '⏳' },
  { value: 'confirmed', label: 'confirmed', icon: '✅' },
  { value: 'preparing', label: 'preparing', icon: '🧺' },
  { value: 'ready_for_delivery', label: 'ready for delivery', icon: '📦' },
  { value: 'out_for_delivery', label: 'out for delivery', icon: '🚚' },
  { value: 'delivered', label: 'delivered', icon: '🌿' },
  { value: 'cancelled', label: 'cancelled', icon: '✖️' },
];

function normalizeRole(role: unknown): 'customer' | 'manager' | 'admin' {
  const r = String(role || 'customer').toLowerCase().trim();
  if (r === 'admin') return 'admin';
  if (r === 'manager' || r === 'store_manager' || r === 'store manager') return 'manager';
  return 'customer';
}

function getRoleDashboardHref(role: string) {
  const normalized = normalizeRole(role);
  if (normalized === 'manager') return '/dashboard/manager';
  if (normalized === 'admin') return '/dashboard/admin';
  return '/dashboard/customer';
}

function normalizeOrderStatus(rawStatus: unknown) {
  const s = String(rawStatus || 'pending').toLowerCase().trim();
  if (s === 'delivered' || s === 'completed') {
    return { bucket: 'delivered' as const, label: 'Delivered' };
  }
  if (s === 'cancelled' || s === 'canceled') {
    return { bucket: 'cancelled' as const, label: 'Cancelled' };
  }
  if (s === 'pending') {
    return { bucket: 'pending' as const, label: 'Pending' };
  }
  const labels: Record<string, string> = {
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready_for_delivery: 'Ready for Delivery',
    out_for_delivery: 'Out for Delivery',
  };
  return { bucket: 'active' as const, label: labels[s] || 'In Transit' };
}

function getProductImage(p: ProductRecord): string {
  return p.image || p.imageUrl || p.images?.[0] || '/assets/logo.png';
}

function getEffectivePrice(p: ProductRecord): { price: number; original?: number } {
  const discount = p.discountPrice ?? p.discountedPrice ?? p.salePrice;
  if (
    typeof discount === 'number' &&
    Number.isFinite(discount) &&
    discount > 0 &&
    discount < p.price
  ) {
    return { price: discount, original: p.price };
  }
  return { price: Number(p.price) || 0 };
}

function hasOffer(p: ProductRecord): boolean {
  const discount = p.discountPrice ?? p.discountedPrice ?? p.salePrice;
  return (
    typeof discount === 'number' &&
    Number.isFinite(discount) &&
    discount > 0 &&
    discount < p.price
  );
}

function getStoreLabel(p: ProductRecord): string {
  return (p.storeName || 'GreenBasket Flagship').trim();
}

function getCreatedTimestamp(p: ProductRecord): number {
  if (p.createdAt) {
    const parsed = new Date(p.createdAt).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function extractArray<T>(payload: unknown, keys: string[]): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(obj[key])) return obj[key] as T[];
    }
    if (obj.data && typeof obj.data === 'object') {
      const nested = obj.data as Record<string, unknown>;
      for (const key of keys) {
        if (Array.isArray(nested[key])) return nested[key] as T[];
      }
    }
  }
  return [];
}

function formatDate(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { data: sessionData } = authClient.useSession();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [usersSubTab, setUsersSubTab] = useState<UsersSubTab>('users');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState<SessionProfile | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [aggStats, setAggStats] = useState<AggregatedStats | null>(null);
  const [sectionErrors, setSectionErrors] = useState<SectionErrors>({
    users: null,
    products: null,
    orders: null,
    transactions: null,
  });

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [txSummary, setTxSummary] = useState<TransactionSummary>({
    totalCount: 0,
    paidRevenue: 0,
    codPendingAmount: 0,
  });
  const [storeCountFromApi, setStoreCountFromApi] = useState<number | null>(null);

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [userSearch, setUserSearch] = useState('');
  const [storeDirectorySearch, setStoreDirectorySearch] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [productSearch, setProductSearch] = useState('');
  const [storeSearch, setStoreSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GroceryCategoryKey>('all');
  const [selectedStore, setSelectedStore] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [offersOnly, setOffersOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const [txStatusFilter, setTxStatusFilter] = useState('all');
  const [txSearch, setTxSearch] = useState('');

  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadTransactions = useCallback(async (statusFilter: string, query: string) => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (query.trim()) params.set('q', query.trim());

      const res = await fetch(`${API_BASE}/api/transactions?${params.toString()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        setSectionErrors((prev) => ({
          ...prev,
          transactions: errData?.message || `Could not load transactions (HTTP ${res.status}).`,
        }));
        return;
      }

      const data = await res.json().catch(() => null);
      if (data?.success === false) {
        setSectionErrors((prev) => ({
          ...prev,
          transactions: data?.message || 'Transactions API returned an error.',
        }));
        return;
      }

      setTransactions(extractArray<TransactionRecord>(data, ['transactions']));
      if (data?.summary) {
        setTxSummary({
          totalCount: Number(data.summary.totalCount || 0),
          paidRevenue: Number(data.summary.paidRevenue || 0),
          codPendingAmount: Number(data.summary.codPendingAmount || 0),
        });
      }
      setSectionErrors((prev) => ({ ...prev, transactions: null }));
    } catch {
      setSectionErrors((prev) => ({
        ...prev,
        transactions: 'Network error while loading transactions.',
      }));
    }
  }, []);

  const loadDashboard = useCallback(
    async (isManual = false) => {
      try {
        if (isManual) setRefreshing(true);
        else setLoading(true);

        const meRes = await fetch(`${API_BASE}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
        });

        let resolvedProfile: SessionProfile | null = null;
        if (meRes.ok) {
          const meData = await meRes.json().catch(() => null);
          const u = meData?.user || meData;
          if (u?.email) {
            resolvedProfile = {
              id: String(u.id || u._id || ''),
              name: String(u.name || 'User'),
              email: String(u.email || ''),
              role: normalizeRole(u.role ?? 'customer'),
              image: u.photoUrl || u.image || null,
            };
          }
        } else if (sessionData?.user) {
          const u = sessionData.user as unknown as Record<string, unknown>;
          if (u?.email) {
            resolvedProfile = {
              id: String(u.id || ''),
              name: String(u.name || 'User'),
              email: String(u.email || ''),
              role: normalizeRole(u.role ?? 'customer'),
              image: typeof u.image === 'string' ? u.image : null,
            };
          }
        }

        if (!resolvedProfile) {
          setProfile(null);
          setAuthStatus('unauthenticated');
          return;
        }

        setProfile(resolvedProfile);

        if (resolvedProfile.role !== 'admin') {
          setAuthStatus('forbidden');
          setUsers([]);
          setStores([]);
          setProducts([]);
          setOrders([]);
          setTransactions([]);
          return;
        }

        setAuthStatus('admin');

        const [analyticsRes, prodRes, orderRes, storesRes, usersRes] = await Promise.all([
          fetch(`${API_BASE}/api/admin/analytics`, { cache: 'no-store', credentials: 'include' }).catch(
            () => null
          ),
          fetch(`${API_BASE}/api/products?limit=200`, { cache: 'no-store', credentials: 'include' }).catch(
            () => null
          ),
          fetch(`${API_BASE}/api/orders`, { cache: 'no-store', credentials: 'include' }).catch(
            () => null
          ),
          fetch(`${API_BASE}/api/stores`, { cache: 'no-store', credentials: 'include' }).catch(
            () => null
          ),
          fetch(`${API_BASE}/api/users`, { cache: 'no-store', credentials: 'include' }).catch(
            () => null
          ),
        ]);

        if (analyticsRes?.ok) {
          const aData = await analyticsRes.json().catch(() => null);
          if (aData?.stats) {
            setAggStats({
              customerCount: Number(aData.stats.customerCount || 0),
              managerCount: Number(aData.stats.managerCount || 0),
              storeCount: Number(aData.stats.storeCount || 0),
              productCount: Number(aData.stats.productCount || 0),
              orderCount: Number(aData.stats.orderCount || 0),
              pendingOrders: Number(aData.stats.pendingOrders || 0),
              activeOrders: Number(aData.stats.activeOrders || 0),
              deliveredOrders: Number(aData.stats.deliveredOrders || 0),
              cancelledOrders: Number(aData.stats.cancelledOrders || 0),
              paidRevenue: Number(aData.stats.paidRevenue || 0),
            });
          }
        }

        if (prodRes?.ok) {
          const d = await prodRes.json().catch(() => null);
          setProducts(extractArray<ProductRecord>(d, ['products']));
          setSectionErrors((prev) => ({ ...prev, products: null }));
        } else {
          setSectionErrors((prev) => ({
            ...prev,
            products: `Could not load products (HTTP ${prodRes?.status ?? 'network'}).`,
          }));
        }

        if (orderRes?.ok) {
          const d = await orderRes.json().catch(() => null);
          setOrders(extractArray<OrderRecord>(d, ['orders']));
          setSectionErrors((prev) => ({ ...prev, orders: null }));
        } else {
          setSectionErrors((prev) => ({
            ...prev,
            orders: `Could not load orders (HTTP ${orderRes?.status ?? 'network'}).`,
          }));
        }

        if (storesRes?.ok) {
          const d = await storesRes.json().catch(() => null);
          const list = extractArray<StoreRecord>(d, ['stores', 'items']);
          setStores(list);
          if (Array.isArray(d?.stores) || Array.isArray(d)) {
            setStoreCountFromApi(list.length);
          }
        }

        if (usersRes?.ok) {
          const d = await usersRes.json().catch(() => null);
          const list = extractArray<UserRecord>(d, ['users', 'items']);
          const deduped = new Map<string, UserRecord>();
          for (const item of list) {
            const key = String(item.email || item._id || item.id || '').toLowerCase();
            if (!key) continue;
            const prev = deduped.get(key);
            deduped.set(key, {
              ...prev,
              ...item,
              role: normalizeRole(item.role || prev?.role),
              isActive: item.isActive ?? prev?.isActive ?? true,
            });
          }
          setUsers(Array.from(deduped.values()));
          setSectionErrors((prev) => ({ ...prev, users: null }));
        } else if (usersRes?.status === 403 || usersRes?.status === 401) {
          setAuthStatus('forbidden');
          setSectionErrors((prev) => ({
            ...prev,
            users: 'Admin privileges are required to view users.',
          }));
        } else {
          setSectionErrors((prev) => ({
            ...prev,
            users: `Could not load users (HTTP ${usersRes?.status ?? 'network'}).`,
          }));
        }

        await loadTransactions(txStatusFilter, txSearch);
      } catch {
        toast.error('Failed to sync admin dashboard.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loadTransactions, sessionData?.user, txSearch, txStatusFilter]
  );

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  const storeDirectory = useMemo<StoreDirectoryItem[]>(() => {
    const byKey = new Map<string, StoreDirectoryItem>();

    const managerByStoreKey = new Map<string, UserRecord>();
    const managerById = new Map<string, UserRecord>();
    for (const u of users) {
      const uid = String(u.authUserId || u._id || u.id || '').trim();
      if (uid) managerById.set(uid, u);
      if (normalizeRole(u.role) === 'manager' && u.storeName?.trim()) {
        managerByStoreKey.set(u.storeName.trim().toLowerCase(), u);
      }
    }

    const productCountsByStore = new Map<string, number>();
    for (const p of products) {
      const label = getStoreLabel(p);
      const key = label.toLowerCase();
      productCountsByStore.set(key, (productCountsByStore.get(key) || 0) + 1);
    }

    for (const s of stores) {
      const name = String(s.storeName || s.name || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const mgrId = String(s.managerId || s.managerUserId || '').trim();
      const matchedMgr =
        (mgrId ? managerById.get(mgrId) : undefined) || managerByStoreKey.get(key);
      const resolvedManagerId = String(
        matchedMgr?.authUserId || matchedMgr?._id || matchedMgr?.id || mgrId || ''
      ).trim();

      byKey.set(key, {
        key,
        name,
        profileHref: resolvedManagerId
          ? `/profile/manager/${encodeURIComponent(resolvedManagerId)}`
          : `/profile/manager/${encodeURIComponent(name)}`,
        managerName: matchedMgr?.name || s.managerName,
        managerEmail: matchedMgr?.email || s.managerEmail,
        hasManager: Boolean(resolvedManagerId || matchedMgr),
        productCount: productCountsByStore.get(key) || 0,
        source: 'api',
      });
    }

    for (const [key, count] of productCountsByStore.entries()) {
      if (byKey.has(key)) {
        const existing = byKey.get(key)!;
        existing.productCount = count;
        continue;
      }
      const sampleProduct = products.find((p) => getStoreLabel(p).toLowerCase() === key);
      const name = sampleProduct ? getStoreLabel(sampleProduct) : key;
      const matchedMgr = managerByStoreKey.get(key);
      const resolvedManagerId = String(
        matchedMgr?.authUserId || matchedMgr?._id || matchedMgr?.id || ''
      ).trim();

      byKey.set(key, {
        key,
        name,
        profileHref: resolvedManagerId
          ? `/profile/manager/${encodeURIComponent(resolvedManagerId)}`
          : `/profile/manager/${encodeURIComponent(name)}`,
        managerName: matchedMgr?.name,
        managerEmail: matchedMgr?.email,
        hasManager: Boolean(resolvedManagerId || matchedMgr),
        productCount: count,
        source: 'products',
      });
    }

    return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [products, stores, users]);

  const filteredStores = useMemo(() => {
    const q = storeDirectorySearch.trim().toLowerCase();
    if (!q) return storeDirectory;
    return storeDirectory.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.managerName || '').toLowerCase().includes(q) ||
        (s.managerEmail || '').toLowerCase().includes(q)
    );
  }, [storeDirectory, storeDirectorySearch]);

  const stats = useMemo<AggregatedStats>(() => {
    const customers = users.filter((u) => normalizeRole(u.role) === 'customer');
    const managers = users.filter((u) => normalizeRole(u.role) === 'manager');

    const storeSet = new Set<string>();
    for (const p of products) {
      const normalizedStore = p.storeName?.trim().toLowerCase();
      if (normalizedStore) storeSet.add(normalizedStore);
    }

    let pendingOrders = 0;
    let activeOrders = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;

    for (const o of orders) {
      const info = normalizeOrderStatus(o.orderStatus);
      if (info.bucket === 'pending') pendingOrders += 1;
      else if (info.bucket === 'active') activeOrders += 1;
      else if (info.bucket === 'delivered') deliveredOrders += 1;
      else if (info.bucket === 'cancelled') cancelledOrders += 1;
    }

    const fallbackStoreCount =
      storeCountFromApi ?? (products.length > 0 ? storeSet.size : aggStats?.storeCount ?? 0);

    return {
      customerCount: aggStats?.customerCount ?? customers.length,
      managerCount: aggStats?.managerCount ?? managers.length,
      storeCount: aggStats?.storeCount ?? fallbackStoreCount,
      productCount: aggStats?.productCount ?? products.length,
      orderCount: aggStats?.orderCount ?? orders.length,
      pendingOrders: aggStats?.pendingOrders ?? pendingOrders,
      activeOrders: aggStats?.activeOrders ?? activeOrders,
      deliveredOrders: aggStats?.deliveredOrders ?? deliveredOrders,
      cancelledOrders: aggStats?.cancelledOrders ?? cancelledOrders,
      paidRevenue: aggStats?.paidRevenue ?? txSummary.paidRevenue,
    };
  }, [aggStats, orders, products, storeCountFromApi, txSummary.paidRevenue, users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const role = normalizeRole(u.role);
      if (roleFilter !== 'all' && role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.storeName || '').toLowerCase().includes(q)
      );
    });
  }, [roleFilter, userSearch, users]);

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
      { value: 'all', label: 'All Categories', icon: '🧺', count: products.length },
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
    const sorted = Array.from(storeCounts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    return [
      { value: 'all', label: 'All Stores', icon: '🏪', count: products.length },
      ...sorted.map(([name, count]) => ({ value: name, label: name, icon: '🌿', count })),
    ];
  }, [storeCounts, products.length]);

  const sortOptions = useMemo<CuteDropdownOption[]>(
    () => SORT_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label, icon: opt.emoji })),
    []
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const sq = storeSearch.trim().toLowerCase();
    const min = minPrice.trim() !== '' ? Number(minPrice) : null;
    const max = maxPrice.trim() !== '' ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      const canonicalCat = normalizeCategory(p.category);
      if (selectedCategory !== 'all' && canonicalCat !== selectedCategory) return false;

      const storeLabel = getStoreLabel(p);
      if (selectedStore !== 'all' && storeLabel !== selectedStore) return false;

      if (sq && !storeLabel.toLowerCase().includes(sq)) return false;

      if (q) {
        const catLabel = (CATEGORY_LABEL_MAP.get(canonicalCat) || '').toLowerCase();
        const matchesName =
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          catLabel.includes(q) ||
          canonicalCat.includes(q) ||
          storeLabel.toLowerCase().includes(q);
        if (!matchesName) return false;
      }

      if (offersOnly && !hasOffer(p)) return false;

      const stock = Math.max(0, Number(p.stock ?? 0));
      if (inStockOnly && stock <= 0) return false;

      const effectivePrice = getEffectivePrice(p).price;
      if (min !== null && Number.isFinite(min) && effectivePrice < min) return false;
      if (max !== null && Number.isFinite(max) && effectivePrice > max) return false;

      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return getEffectivePrice(a).price - getEffectivePrice(b).price;
        case 'price_desc':
          return getEffectivePrice(b).price - getEffectivePrice(a).price;
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'oldest':
          return getCreatedTimestamp(a) - getCreatedTimestamp(b);
        case 'newest':
        default:
          return getCreatedTimestamp(b) - getCreatedTimestamp(a);
      }
    });

    return list;
  }, [
    inStockOnly,
    maxPrice,
    minPrice,
    offersOnly,
    productSearch,
    products,
    selectedCategory,
    selectedStore,
    sortBy,
    storeSearch,
  ]);

  const hasActiveProductFilters =
    Boolean(productSearch.trim()) ||
    selectedCategory !== 'all' ||
    selectedStore !== 'all' ||
    Boolean(storeSearch.trim()) ||
    minPrice.trim() !== '' ||
    maxPrice.trim() !== '' ||
    offersOnly ||
    inStockOnly ||
    sortBy !== 'newest';

  const handleResetProductFilters = () => {
    setProductSearch('');
    setStoreSearch('');
    setSelectedCategory('all');
    setSelectedStore('all');
    setMinPrice('');
    setMaxPrice('');
    setOffersOnly(false);
    setInStockOnly(false);
    setSortBy('newest');
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        String(o.orderId || '').toLowerCase().includes(q) ||
        String(o.userEmail || '').toLowerCase().includes(q) ||
        String(o.userName || '').toLowerCase().includes(q) ||
        String(o.storeName || '').toLowerCase().includes(q)
    );
  }, [orderSearch, orders]);

  const chartData = useMemo(
    () => [
      { name: 'Pending', value: stats.pendingOrders },
      { name: 'In Transit', value: stats.activeOrders },
      { name: 'Delivered', value: stats.deliveredOrders },
      { name: 'Cancelled', value: stats.cancelledOrders },
    ],
    [stats.activeOrders, stats.cancelledOrders, stats.deliveredOrders, stats.pendingOrders]
  );

  const handleToggleBlockUser = async (user: UserRecord) => {
    const id = user._id || user.id;
    if (!id) return;
    if (normalizeRole(user.role) === 'admin') {
      toast.error('Admin accounts cannot be blocked.');
      return;
    }
    const nextActive = !(user.isActive ?? true);
    try {
      setBusyUserId(id);
      const res = await fetch(`${API_BASE}/api/users/${encodeURIComponent(id)}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isActive: nextActive, email: user.email }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || 'Could not update account status.');
      }
      setUsers((prev) =>
        prev.map((u) => ((u._id || u.id) === id ? { ...u, isActive: nextActive } : u))
      );
      toast.success(`${user.name} ${nextActive ? 'unblocked' : 'blocked'}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleChangeUserRole = async (
    user: UserRecord,
    nextRole: 'customer' | 'manager' | 'admin'
  ) => {
    const id = user._id || user.id;
    if (!id) return;
    try {
      setBusyUserId(id);
      const res = await fetch(`${API_BASE}/api/users/${encodeURIComponent(id)}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ role: nextRole, email: user.email }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || 'Could not update role.');
      }
      setUsers((prev) =>
        prev.map((u) => ((u._id || u.id) === id ? { ...u, role: nextRole } : u))
      );
      toast.success(`${user.name} is now ${nextRole}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Role update failed.');
    } finally {
      setBusyUserId(null);
    }
  };

  const requestDeleteProduct = (product: ProductRecord) => {
    setConfirmModal({
      badge: 'Delete Product',
      title: `Delete "${product.name}"?`,
      description: `This removes ${product.name} from ${getStoreLabel(product)} permanently and cannot be undone.`,
      confirmLabel: 'Delete Item',
      cancelLabel: 'Keep It',
      tone: 'danger',
      onConfirm: async () => {
        try {
          setConfirmBusy(true);
          setBusyProductId(product._id);
          const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(product._id)}`, {
            method: 'DELETE',
            credentials: 'include',
          });
          const data = await res.json().catch(() => null);
          if (!res.ok || data?.success === false) {
            throw new Error(data?.message || 'Failed to delete product.');
          }
          setProducts((prev) => prev.filter((p) => p._id !== product._id));
          toast.success(`Deleted ${product.name}.`);
          setConfirmModal(null);
          void loadDashboard(true);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setConfirmBusy(false);
          setBusyProductId(null);
        }
      },
    });
  };

  const handleOrderStatusChange = async (order: OrderRecord, nextStatus: string) => {
    const target = order._id || order.orderId;
    if (!target) return;
    try {
      setBusyOrderId(target);
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(target)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ orderStatus: nextStatus, status: nextStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || 'Could not update order status.');
      }
      setOrders((prev) =>
        prev.map((o) =>
          (o._id || o.orderId) === target ? { ...o, orderStatus: nextStatus } : o
        )
      );
      toast.success(`Order ${order.orderId} → ${nextStatus.replaceAll('_', ' ')}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Order update failed.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
      await authClient.signOut();
    } finally {
      setProfile(null);
      setAuthStatus('unauthenticated');
      window.dispatchEvent(new Event('greenbasket-auth-changed'));
      router.replace('/sign-in?redirect=/dashboard/admin');
      router.refresh();
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 pt-36 text-[#2b2a16]">
        <div className="inline-flex items-center gap-2.5 rounded-full border-2 border-[#394d22]/25 bg-[#eef3e2] px-5 py-3 font-mono text-xs font-bold text-[#394d22]">
          <Loader2 className="h-4 w-4 animate-spin text-[#de5b2d]" />
          Verifying admin access…
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated' || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 pt-36 text-[#2b2a16]">
        <div className="max-w-sm rounded-3xl border-2 border-[#394d22]/25 bg-[#eef3e2]/75 p-8 text-center shadow-[6px_6px_0px_0px_#394d22]">
          <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-[#556B2F]" />
          <h1 className="text-xl font-black">Admin sign-in required</h1>
          <p className="mt-1.5 text-xs text-[#2b2a16]/70">
            Sign in with an administrator account to manage users, products, orders, and transactions.
          </p>
          <Link
            href="/sign-in?redirect=/dashboard/admin"
            className="mt-5 inline-flex rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (authStatus === 'forbidden' || profile.role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 pt-36 text-[#2b2a16]">
        <div className="max-w-md rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-8 text-center shadow-[7px_7px_0px_0px_#394d22]">
          <Ban className="mx-auto mb-3 h-9 w-9 text-[#9b2c2c]" />
          <span className="inline-block rounded-full bg-[#fef2f2] px-3 py-0.5 font-mono text-[10px] font-black text-[#9b2c2c] uppercase">
            403 Restricted
          </span>
          <h1 className="mt-2 text-2xl font-black">Admins Only</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#2b2a16]/75">
            Signed in as <strong>{profile.email}</strong> ({profile.role}). Customers and store
            managers cannot access the Admin Dashboard.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href={getRoleDashboardHref(profile.role)}
              className="inline-flex rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
            >
              My Dashboard
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex cursor-pointer rounded-full border-2 border-[#394d22]/30 bg-[#eef3e2] px-4 py-2.5 font-mono text-xs font-bold text-[#394d22] uppercase transition hover:border-[#9b2c2c] hover:text-[#9b2c2c]"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayName = profile.name || 'Administrator';
  const displayEmail = profile.email || 'admin@greenbasket.app';

  return (
    <div className="relative min-h-screen bg-[#FFFDF5] pt-36 pb-16 text-[#2b2a16] sm:pt-40">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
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
            <span className="font-mono text-xs font-bold tracking-wider uppercase">Admin Hub</span>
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
                  {profile.image ? (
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
                  <span className="mt-1 inline-block rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#556B2F] uppercase">
                    Admin
                  </span>
                </div>
              </div>

              <nav aria-label="Admin Dashboard" className="mt-4 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('overview');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                    tab === 'overview'
                      ? 'bg-[#556B2F] text-[#FFFDF5]'
                      : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Overview</span>
                  </span>
                </button>

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('users');
                      setUsersSubTab('users');
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                      tab === 'users' && usersSubTab === 'users'
                        ? 'bg-[#556B2F] text-[#FFFDF5]'
                        : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className="h-4 w-4" />
                      <span>Users &amp; Managers</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTab('users');
                      setUsersSubTab('stores');
                      setSidebarOpen(false);
                    }}
                    className={`ml-4 flex w-[calc(100%-1rem)] cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[11px] font-bold tracking-wide transition ${
                      tab === 'users' && usersSubTab === 'stores'
                        ? 'bg-[#556B2F] text-[#FFFDF5]'
                        : 'text-[#2b2a16]/75 hover:bg-[#eef3e2]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Store className="h-3.5 w-3.5" />
                      <span>Stores</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        tab === 'users' && usersSubTab === 'stores'
                          ? 'bg-[#FFFDF5]/20 text-[#FFFDF5]'
                          : 'bg-[#eef3e2] text-[#394d22]'
                      }`}
                    >
                      {storeDirectory.length}
                    </span>
                  </button>
                </div>

                {(
                  [
                    ['products', 'All Products', Package],
                    ['orders', 'All Orders', ClipboardList],
                    ['transactions', 'Transactions', Receipt],
                  ] as const
                ).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setTab(id);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                      tab === id
                        ? 'bg-[#556B2F] text-[#FFFDF5]'
                        : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </span>
                  </button>
                ))}

                <Link
                  href="/profile/admin"
                  onClick={() => setSidebarOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <UserCircle2 className="h-4 w-4 text-[#556B2F]" />
                  <span>Profile</span>
                </Link>
              </nav>

              <div className="mt-4 space-y-1 border-t border-dashed border-[#394d22]/20 pt-4">
                <Link
                  href="/shop"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <Store className="h-3.5 w-3.5 text-[#556B2F]" />
                  <span>Browse Shop</span>
                </Link>
                <Link
                  href="/"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <Home className="h-3.5 w-3.5 text-[#556B2F]" />
                  <span>Home</span>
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
                    GreenBasket Admin
                  </span>
                  <span className="font-mono text-[11px] text-[#2b2a16]/65">{displayName}</span>
                </div>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-[#2b2a16]">
                  {tab === 'overview'
                    ? 'Platform Overview'
                    : tab === 'users'
                      ? usersSubTab === 'stores'
                        ? 'All Stores'
                        : 'Users & Managers'
                      : tab === 'products'
                        ? 'All Products'
                        : tab === 'orders'
                          ? 'All Orders'
                          : 'Transactions'}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/profile/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-4 py-2 font-mono text-[11px] font-bold text-[#394d22] uppercase transition hover:bg-[#eef3e2]"
                >
                  <UserCircle2 className="h-3.5 w-3.5" />
                  Profile
                </Link>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void loadDashboard(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  Sync
                </button>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/70"
                  />
                ))}
              </div>
            ) : tab === 'overview' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  <StatTile label="Total Customers" value={stats.customerCount} icon={Users} />
                  <StatTile label="Store Managers" value={stats.managerCount} icon={UserCircle2} />
                  <StatTile label="Total Stores" value={stats.storeCount} icon={Store} />
                  <StatTile label="Total Products" value={stats.productCount} icon={Package} />
                  <StatTile label="Total Orders" value={stats.orderCount} icon={ShoppingBag} />
                  <StatTile label="Pending Orders" value={stats.pendingOrders} icon={Hourglass} />
                  <StatTile label="In Transit" value={stats.activeOrders} icon={Truck} />
                  <StatTile
                    label="Delivered Orders"
                    value={stats.deliveredOrders}
                    icon={CheckCircle2}
                  />
                </div>

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5 xl:col-span-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="font-mono text-xs font-bold tracking-wider text-[#394d22] uppercase">
                        Order Breakdown
                      </h2>
                      <span className="font-mono text-[10px] text-[#2b2a16]/55">
                        {aggStats ? 'MongoDB Aggregated' : 'Live Fallback'}
                      </span>
                    </div>
                    <div className="h-52 w-full">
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
                          <Tooltip />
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

                  <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5 xl:col-span-7">
                    <div className="flex items-center justify-between border-b border-dashed border-[#394d22]/15 pb-3">
                      <h2 className="font-mono text-xs font-bold tracking-wider text-[#394d22] uppercase">
                        Revenue & Recent Orders
                      </h2>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef3e2] px-3 py-1 font-mono text-xs font-black text-[#394d22]">
                        <Wallet className="h-3.5 w-3.5 text-[#de5b2d]" />৳
                        {stats.paidRevenue.toLocaleString()} Paid
                      </span>
                    </div>
                    {sectionErrors.orders ? (
                      <ErrorRetryBanner
                        message={sectionErrors.orders}
                        onRetry={() => void loadDashboard(true)}
                      />
                    ) : orders.length === 0 ? (
                      <p className="py-10 text-center text-xs font-semibold text-[#2b2a16]/65">
                        No orders recorded yet.
                      </p>
                    ) : (
                      <div className="max-h-52 divide-y divide-[#394d22]/10 overflow-y-auto pr-1">
                        {orders.slice(0, 6).map((order) => (
                          <div
                            key={order._id || order.orderId}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-extrabold">
                                {order.orderId} ·{' '}
                                <span className="text-[#556B2F]">
                                  {order.storeName || 'GreenBasket Flagship'}
                                </span>
                              </p>
                              <p className="text-[11px] text-[#2b2a16]/65">
                                {order.userName || order.userEmail || 'Customer'} ·{' '}
                                {formatDate(order.createdAt)} · ৳
                                {Number(order.total || 0).toLocaleString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(order)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/15 bg-[#eef3e2]/70 px-2.5 py-1 font-mono text-[10px] font-bold"
                            >
                              <Eye className="h-3 w-3" />
                              Inspect
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : tab === 'users' ? (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#394d22]/15 pb-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setUsersSubTab('users')}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 font-mono text-[11px] font-black uppercase transition ${
                        usersSubTab === 'users'
                          ? 'bg-[#556B2F] text-[#FFFDF5]'
                          : 'border border-[#394d22]/20 bg-[#eef3e2]/70 text-[#394d22]'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Users &amp; Managers ({users.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setUsersSubTab('stores')}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 font-mono text-[11px] font-black uppercase transition ${
                        usersSubTab === 'stores'
                          ? 'bg-[#556B2F] text-[#FFFDF5]'
                          : 'border border-[#394d22]/20 bg-[#eef3e2]/70 text-[#394d22]'
                      }`}
                    >
                      <Store className="h-3.5 w-3.5" />
                      All Stores ({storeDirectory.length})
                    </button>
                  </div>
                </div>

                {usersSubTab === 'stores' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-[#2b2a16]/70">
                        Click any store to open its manager profile.
                      </p>
                      <div className="relative w-full max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
                        <input
                          type="text"
                          value={storeDirectorySearch}
                          onChange={(e) => setStoreDirectorySearch(e.target.value)}
                          placeholder="Search store or manager..."
                          className="w-full rounded-full border border-[#394d22]/20 bg-[#FFFDF5] py-2 pr-4 pl-9 text-xs outline-none focus:border-[#556B2F]"
                        />
                      </div>
                    </div>

                    {filteredStores.length === 0 ? (
                      <div className="rounded-2xl bg-[#eef3e2]/60 p-8 text-center text-xs font-semibold text-[#394d22]/75">
                        No stores match this search.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {filteredStores.map((st) => (
                          <Link
                            key={st.key}
                            href={st.profileHref}
                            className="group flex items-center justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 transition hover:border-[#556B2F] hover:bg-[#eef3e2]/45"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Store className="h-4 w-4 shrink-0 text-[#556B2F]" />
                                <p className="truncate text-sm font-extrabold text-[#2b2a16] group-hover:text-[#394d22]">
                                  {st.name}
                                </p>
                              </div>
                              <p className="mt-1 truncate text-xs text-[#2b2a16]/65">
                                {st.hasManager
                                  ? `Manager: ${st.managerName || st.managerEmail || 'Assigned'}`
                                  : 'No assigned manager (Storefront)'}
                              </p>
                              <p className="mt-1 font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                                {st.productCount} {st.productCount === 1 ? 'product' : 'products'}
                              </p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#394d22] uppercase transition group-hover:bg-[#556B2F] group-hover:text-[#FFFDF5]">
                              <ExternalLink className="h-3 w-3" />
                              Visit
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['all', 'All Users'],
                            ['customer', 'Customers'],
                            ['manager', 'Managers'],
                            ['admin', 'Admins'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setRoleFilter(key)}
                            className={`cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] font-bold uppercase transition ${
                              roleFilter === key
                                ? 'bg-[#556B2F] text-[#FFFDF5]'
                                : 'border border-[#394d22]/15 bg-[#eef3e2]/70 text-[#394d22]'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="relative w-full max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search name, email, store..."
                          className="w-full rounded-full border border-[#394d22]/20 bg-[#FFFDF5] py-2 pr-4 pl-9 text-xs outline-none focus:border-[#556B2F]"
                        />
                      </div>
                    </div>

                    {sectionErrors.users && (
                      <ErrorRetryBanner
                        message={sectionErrors.users}
                        onRetry={() => void loadDashboard(true)}
                      />
                    )}

                    {filteredUsers.length === 0 ? (
                      <div className="rounded-2xl bg-[#eef3e2]/60 p-8 text-center text-xs font-semibold text-[#394d22]/75">
                        No users match this filter.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredUsers.map((u) => {
                          const id = u._id || u.id || u.email;
                          const active = u.isActive ?? true;
                          const role = normalizeRole(u.role);
                          const isSelf =
                            u.email.toLowerCase().trim() === displayEmail.toLowerCase().trim();
                          const isProtectedAdmin = role === 'admin';
                          const managerProfileId = String(u.authUserId || u._id || u.id || '').trim();

                          return (
                            <div
                              key={id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-extrabold">{u.name}</p>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                      active
                                        ? 'bg-[#eef3e2] text-[#394d22]'
                                        : 'bg-[#fef2f2] text-[#9b2c2c]'
                                    }`}
                                  >
                                    {active ? 'Active' : 'Blocked'}
                                  </span>
                                </div>
                                <p className="text-xs text-[#2b2a16]/65">
                                  {u.email}
                                  {u.storeName ? ` · ${u.storeName}` : ''}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {role === 'manager' && managerProfileId && (
                                  <Link
                                    href={`/profile/manager/${encodeURIComponent(managerProfileId)}`}
                                    className="inline-flex items-center gap-1 rounded-xl border border-[#394d22]/25 bg-[#eef3e2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                                  >
                                    <Store className="h-3 w-3" />
                                    Store Profile
                                  </Link>
                                )}

                                <CuteDropdown
                                  value={role}
                                  onChange={(next) =>
                                    void handleChangeUserRole(u, normalizeRole(next))
                                  }
                                  options={ROLE_OPTIONS}
                                  ariaLabel={`Change role for ${u.name}`}
                                  menuHeaderTitle="Assign Role"
                                  menuHeaderBadge="3 roles"
                                  disabled={busyUserId === id || isSelf}
                                  className="w-36"
                                  menuMinWidthClass="min-w-[180px]"
                                  alignRight
                                />

                                {isProtectedAdmin ? (
                                  <span className="rounded-xl border border-[#556B2F]/25 bg-[#eef3e2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                                    Protected
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyUserId === id}
                                    onClick={() => void handleToggleBlockUser(u)}
                                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 font-mono text-[10px] font-bold uppercase transition disabled:opacity-50 ${
                                      active
                                        ? 'border-[#9b2c2c]/30 bg-[#fef2f2] text-[#9b2c2c] hover:bg-[#9b2c2c] hover:text-[#FFFDF5]'
                                        : 'border-[#556B2F]/35 bg-[#eef3e2] text-[#394d22] hover:bg-[#556B2F] hover:text-[#FFFDF5]'
                                    }`}
                                  >
                                    {busyUserId === id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : active ? (
                                      <Ban className="h-3 w-3" />
                                    ) : (
                                      <Check className="h-3 w-3" />
                                    )}
                                    {active ? 'Block' : 'Unblock'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : tab === 'products' ? (
              <div className="space-y-5 overflow-visible">
                {sectionErrors.products && (
                  <ErrorRetryBanner
                    message={sectionErrors.products}
                    onRetry={() => void loadDashboard(true)}
                  />
                )}

                <section
                  aria-label="Catalog filters"
                  className="relative z-20 space-y-4 overflow-visible rounded-[2rem] border-[2.5px] border-[#394d22] bg-[#eef3e2] p-5 shadow-[6px_6px_0px_0px_#394d22]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-xs font-black tracking-wider text-[#394d22] uppercase">
                      <SlidersHorizontal size={15} className="text-[#de5b2d]" />
                      <span>Filter &amp; Sort Groceries</span>
                      <span className="rounded-full bg-[#FFFDF5] px-2.5 py-0.5 text-[10px] text-[#556B2F]">
                        {filteredProducts.length} / {products.length}
                      </span>
                    </div>

                    {hasActiveProductFilters && (
                      <button
                        type="button"
                        onClick={handleResetProductFilters}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#394d22]/30 bg-[#FFFDF5] px-3 py-1 font-mono text-[11px] font-bold text-[#394d22] transition hover:border-[#de5b2d] hover:text-[#de5b2d]"
                      >
                        <RotateCcw size={12} />
                        Reset Filters
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                    <label className="relative md:col-span-5">
                      <span className="sr-only">Search by product name</span>
                      <Search
                        size={15}
                        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#556B2F]"
                      />
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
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
                      size="md"
                      className="md:col-span-3"
                      menuMinWidthClass="min-w-[220px]"
                      alignRight
                    />
                  </div>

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
                      size="md"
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
                      size="md"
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

                {filteredProducts.length === 0 ? (
                  <div className="space-y-4 rounded-3xl border-2 border-dashed border-[#394d22]/40 bg-[#eef3e2] p-10 text-center">
                    <p className="font-mono text-sm font-bold text-[#394d22]">
                      No groceries match your current filters.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetProductFilters}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                    >
                      <RotateCcw size={13} />
                      Clear All Filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredProducts.map((p) => {
                      const stock = Math.max(0, Number(p.stock ?? 0));
                      const pricing = getEffectivePrice(p);
                      const isBusy = busyProductId === p._id;
                      const catKey = normalizeCategory(p.category);
                      const catLabel = CATEGORY_LABEL_MAP.get(catKey) || p.category || 'Grocery';
                      return (
                        <article
                          key={p._id}
                          className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] shadow-xs"
                        >
                          <div>
                            <div className="relative h-40 w-full overflow-hidden bg-[#eef3e2]">
                              <img
                                src={getProductImage(p)}
                                alt={p.name}
                                className="h-full w-full object-cover"
                              />
                              <span
                                className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  stock > 0
                                    ? 'bg-[#eef3e2]/95 text-[#394d22]'
                                    : 'bg-[#fef2f2]/95 text-[#9b2c2c]'
                                }`}
                              >
                                {stock > 0 ? `${stock} in stock` : 'Out of stock'}
                              </span>
                            </div>

                            <div className="p-4">
                              <p className="font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                                {catLabel} · {getStoreLabel(p)}
                              </p>
                              <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#2b2a16]">
                                {p.name}
                              </h3>
                              <div className="mt-2 flex items-baseline gap-2 font-mono">
                                <span className="text-base font-black text-[#2b2a16]">
                                  ৳{pricing.price.toLocaleString()}
                                </span>
                                {pricing.original && (
                                  <span className="text-xs text-[#2b2a16]/50 line-through">
                                    ৳{pricing.original.toLocaleString()}
                                  </span>
                                )}
                                {p.unit && (
                                  <span className="text-[11px] text-[#2b2a16]/65">
                                    / {p.unit}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 border-t border-dashed border-[#394d22]/15 px-4 py-3">
                            <Link
                              href={`/products/${encodeURIComponent(p._id)}`}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#394d22]/25 bg-[#eef3e2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Details
                            </Link>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => requestDeleteProduct(p)}
                              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5] disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                              Delete
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : tab === 'orders' ? (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5">
                {sectionErrors.orders && (
                  <ErrorRetryBanner
                    message={sectionErrors.orders}
                    onRetry={() => void loadDashboard(true)}
                  />
                )}

                <div className="relative max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order ID, customer, store..."
                    className="w-full rounded-full border border-[#394d22]/20 bg-[#FFFDF5] py-2 pr-4 pl-9 text-xs outline-none focus:border-[#556B2F]"
                  />
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl bg-[#eef3e2]/60 p-8 text-center text-xs font-semibold text-[#394d22]/75">
                    No orders found.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredOrders.map((o) => {
                      const target = o._id || o.orderId;
                      return (
                        <div
                          key={target}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 text-xs"
                        >
                          <div>
                            <p className="font-mono font-black text-[#394d22]">
                              {o.orderId} · {o.storeName || 'GreenBasket Flagship'}
                            </p>
                            <p className="text-[#2b2a16]/70">
                              {o.userName || 'Customer'} ({o.userEmail || '—'}) ·{' '}
                              {formatDate(o.createdAt)} · ৳{Number(o.total || 0).toLocaleString()} ·{' '}
                              {(o.paymentMethod || 'cod').toUpperCase()} /{' '}
                              {o.paymentStatus || 'unpaid'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <CuteDropdown
                              value={(o.orderStatus || 'pending').toLowerCase()}
                              onChange={(next) => void handleOrderStatusChange(o, next)}
                              options={ORDER_STATUS_OPTIONS}
                              ariaLabel={`Order status for ${o.orderId}`}
                              menuHeaderTitle="Fulfillment"
                              menuHeaderBadge={`${ORDER_STATUS_OPTIONS.length} stages`}
                              disabled={busyOrderId === target}
                              className="w-48"
                              menuMinWidthClass="min-w-[220px]"
                              alignRight
                            />
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(o)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2]/70 px-3 py-1.5 font-mono text-[10px] font-bold uppercase"
                            >
                              <Eye className="h-3 w-3" />
                              View
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5">
                {sectionErrors.transactions && (
                  <ErrorRetryBanner
                    message={sectionErrors.transactions}
                    onRetry={() => void loadTransactions(txStatusFilter, txSearch)}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {['all', 'paid', 'pending', 'failed', 'cancelled', 'refunded'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setTxStatusFilter(st)}
                        className={`cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] font-bold uppercase transition ${
                          txStatusFilter === st
                            ? 'bg-[#556B2F] text-[#FFFDF5]'
                            : 'border border-[#394d22]/15 bg-[#eef3e2]/70 text-[#394d22]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="TXN, order, or email..."
                    className="rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-4 py-1.5 text-xs outline-none focus:border-[#556B2F]"
                  />
                </div>

                {transactions.length === 0 ? (
                  <div className="rounded-2xl bg-[#eef3e2]/60 p-8 text-center text-xs font-semibold text-[#394d22]/75">
                    No transactions match this filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {transactions.map((tx) => (
                      <div
                        key={tx._id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 text-xs"
                      >
                        <div>
                          <p className="font-mono font-black text-[#394d22]">
                            {tx.transactionId} · {tx.orderId}
                          </p>
                          <p className="text-[#2b2a16]/70">
                            {tx.customerName} ({tx.customerEmail}) · {tx.paymentMethod.toUpperCase()}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-black">
                            ৳{Number(tx.amount || 0).toLocaleString()}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              tx.status === 'paid'
                                ? 'bg-[#eef3e2] text-[#394d22]'
                                : 'bg-[#fef2f2] text-[#9b2c2c]'
                            }`}
                          >
                            {tx.status}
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

      <CuteConfirmModal
        modal={confirmModal}
        busy={confirmBusy}
        onClose={() => setConfirmModal(null)}
      />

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
              className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-[#394d22]/25 bg-[#FFFDF5] p-6 shadow-xl"
            >
              <div className="flex items-start justify-between border-b border-dashed border-[#394d22]/20 pb-3">
                <div>
                  <span className="font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                    Order Summary
                  </span>
                  <h2 className="text-xl font-black">{selectedOrder.orderId}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#394d22]/20 bg-[#eef3e2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-1 text-xs">
                <p>
                  <strong>Customer:</strong> {selectedOrder.userName || '—'} (
                  {selectedOrder.userEmail || '—'})
                </p>
                <p>
                  <strong>Store:</strong> {selectedOrder.storeName || 'GreenBasket Flagship'}
                </p>
                <p>
                  <strong>Status:</strong> {normalizeOrderStatus(selectedOrder.orderStatus).label}
                </p>
                <p>
                  <strong>Address:</strong> {selectedOrder.address || '—'}
                </p>
                <p>
                  <strong>Total:</strong> ৳{Number(selectedOrder.total || 0).toLocaleString()}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  icon: typeof Users;
}) {
  return (
    <div className="rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5">
      <div className="flex items-center justify-between text-[#556B2F]">
        <span className="font-mono text-[10px] font-bold uppercase">{label}</span>
        <Icon className="h-4 w-4 text-[#394d22]" />
      </div>
      <p className="mt-2 text-3xl font-black">{value}</p>
    </div>
  );
}