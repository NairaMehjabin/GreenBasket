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
  PackageCheck,
  Receipt,
  UserCircle2,
  LogOut,
  Menu,
  X,
  MapPin,
  ShoppingBag,
  Sparkles,
  Store,
  CheckCircle2,
  Hourglass,
  Layers,
  Loader2,
  Home,
  Search,
  Eye,
  Ban,
  Trash2,
  Compass,
  AlertTriangle,
  CreditCard,
} from 'lucide-react';
import { authClient } from '@/lib/authClient';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

type DashboardTab = 'overview' | 'orders' | 'transactions';
type StatusFilter = 'all' | 'awaiting_payment' | 'pending' | 'active' | 'delivered' | 'cancelled';

interface OrderItem {
  productId?: string;
  name: string;
  storeName?: string;
  unit?: string;
  price: number;
  qty: number;
  image?: string;
}

interface CustomerOrder {
  _id: string;
  orderId: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  storeName?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod?: 'cod' | 'stripe' | 'sslcommerz';
  paymentStatus?: 'unpaid' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  approvalStatus?: 'pending' | 'approved' | 'disapproved';
  rejectionReason?: string;
  transactionId?: string;
  orderStatus: string;
  riderName?: string;
  riderProgress?: number;
  address: string;
  createdAt?: string;
  timestamp?: number;
}

interface UserTransaction {
  _id: string;
  transactionId: string;
  orderId: string;
  storeName?: string;
  paymentMethod: 'stripe' | 'cod';
  amount: number;
  currency?: string;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  paidAt?: string;
  createdAt?: string;
}

interface SessionProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  image?: string | null;
}

const CHART_COLORS = ['#de5b2d', '#556B2F', '#394d22', '#9b2c2c'];

function isOrderApprovedAwaitingPayment(order: CustomerOrder): boolean {
  const raw = (order.orderStatus || 'pending').toLowerCase().trim();
  const approval = (order.approvalStatus || '').toLowerCase().trim();
  const payStatus = (order.paymentStatus || 'unpaid').toLowerCase().trim();

  if (raw === 'cancelled' || raw === 'canceled' || raw === 'disapproved' || approval === 'disapproved') {
    return false;
  }
  if (raw === 'delivered' || raw === 'completed' || payStatus === 'paid') {
    return false;
  }
  return approval === 'approved' || raw === 'approved';
}

function normalizeOrderStatus(
  order: CustomerOrder,
  now: number
) {
  const raw = (order.orderStatus || 'pending').toLowerCase().trim();
  const approval = (order.approvalStatus || '').toLowerCase().trim();

  if (raw === 'disapproved' || approval === 'disapproved') {
    return { key: 'cancelled' as const, label: 'Disapproved', isTerminal: true };
  }
  if (raw === 'cancelled' || raw === 'canceled') {
    return { key: 'cancelled' as const, label: 'Cancelled', isTerminal: true };
  }
  if (raw === 'pending' || approval === 'pending') {
    return { key: 'pending' as const, label: 'Pending Approval', isTerminal: false };
  }
  if (raw === 'delivered' || raw === 'completed') {
    return { key: 'delivered' as const, label: 'Delivered', isTerminal: true };
  }
  if (isOrderApprovedAwaitingPayment(order)) {
    return { key: 'awaiting_payment' as const, label: 'Approved · Pay Now', isTerminal: false };
  }

  const createdMs =
    typeof order.timestamp === 'number' && order.timestamp > 0
      ? order.timestamp
      : order.createdAt
        ? new Date(order.createdAt).getTime()
        : 0;

  const elapsedProgress =
    now > 0 && createdMs > 0
      ? Math.min(100, Math.max(0, ((now - createdMs) / 120000) * 100))
      : 0;
  const effectiveProgress = Math.max(Number(order.riderProgress) || 0, elapsedProgress);

  if (effectiveProgress >= 100) {
    return { key: 'delivered' as const, label: 'Delivered', isTerminal: true };
  }

  const labels: Record<string, string> = {
    approved: 'Approved',
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready_for_delivery: 'Ready for Delivery',
    out_for_delivery: 'Out for Delivery',
  };
  return {
    key: 'active' as const,
    label: labels[raw] || 'In Transit',
    isTerminal: false,
  };
}

function statusPill(
  statusKey: 'pending' | 'awaiting_payment' | 'active' | 'delivered' | 'cancelled'
) {
  if (statusKey === 'delivered') {
    return 'border-[#556B2F]/30 bg-[#eef3e2] text-[#394d22]';
  }
  if (statusKey === 'cancelled') {
    return 'border-[#9b2c2c]/25 bg-[#fef2f2] text-[#9b2c2c]';
  }
  if (statusKey === 'pending' || statusKey === 'awaiting_payment') {
    return 'border-[#b45309]/25 bg-[#fef9ec] text-[#92400e]';
  }
  return 'border-[#de5b2d]/30 bg-[#fff4ef] text-[#b8431c]';
}

function formatDate(iso?: string) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function CustomerDashboardPage() {
  const router = useRouter();
  const { data: sessionData, isPending: sessionPending } = authClient.useSession();

  const [tab, setTab] = useState<DashboardTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState<SessionProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [transactions, setTransactions] = useState<UserTransaction[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingTxns, setLoadingTxns] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState<number>(0);

  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<CustomerOrder | null>(null);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingFinished, setClearingFinished] = useState(false);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const verifiedReturnRef = useRef<string | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function resolveUser() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.user) {
            setProfile({
              id: String(data.user.id || data.user._id || ''),
              name: String(data.user.name || 'Member'),
              email: String(data.user.email || ''),
              role: String(data.user.role || 'customer').toLowerCase(),
              image: data.user.photoUrl || data.user.image || null,
            });
            return;
          }
        }
        if (sessionData?.user) {
          const u = sessionData.user as unknown as Record<string, unknown>;
          setProfile({
            id: String(u.id || ''),
            name: String(u.name || 'Member'),
            email: String(u.email || ''),
            role: String(u.role || 'customer').toLowerCase(),
            image: typeof u.image === 'string' ? u.image : null,
          });
        } else {
          setProfile(null);
        }
      } catch {
        if (active) setProfile(null);
      } finally {
        if (active) setAuthChecked(true);
      }
    }

    resolveUser();
    return () => {
      active = false;
    };
  }, [sessionData?.user]);

  const fetchOrdersAndTransactions = useCallback(async () => {
    if (!authChecked && sessionPending) return;
    if (!profile) {
      setOrders([]);
      setTransactions([]);
      setLoadingOrders(false);
      setLoadingTxns(false);
      return;
    }

    setLoadingOrders(true);
    setLoadingTxns(true);

    try {
      const [ordersRes, txnsRes] = await Promise.all([
        fetch(`${API_BASE}/api/orders/mine`, { cache: 'no-store', credentials: 'include' }),
        fetch(`${API_BASE}/api/transactions/mine`, { cache: 'no-store', credentials: 'include' }),
      ]);

      if (ordersRes.status === 401) {
        setOrders([]);
      } else {
        const data = await ordersRes.json().catch(() => null);
        setOrders(Array.isArray(data?.orders) ? data.orders : []);
      }

      if (txnsRes.status === 401) {
        setTransactions([]);
      } else {
        const txData = await txnsRes.json().catch(() => null);
        setTransactions(Array.isArray(txData?.transactions) ? txData.transactions : []);
      }
    } catch {
      toast.error('Could not sync your order and transaction ledger.');
      setOrders([]);
      setTransactions([]);
    } finally {
      setLoadingOrders(false);
      setLoadingTxns(false);
    }
  }, [authChecked, profile, sessionPending]);

  useEffect(() => {
    void fetchOrdersAndTransactions();

    const onSync = () => void fetchOrdersAndTransactions();
    window.addEventListener('greenbasket_order_placed', onSync);
    window.addEventListener('greenbasket_order_updated', onSync);
    return () => {
      window.removeEventListener('greenbasket_order_placed', onSync);
      window.removeEventListener('greenbasket_order_updated', onSync);
    };
  }, [fetchOrdersAndTransactions]);

  // Verify Stripe return if redirected back to /dashboard/customer
  useEffect(() => {
    if (typeof window === 'undefined' || !profile) return;
    const params = new URLSearchParams(window.location.search);
    const paymentState = params.get('payment');
    const returnedOrderId = params.get('orderId');
    const sessionId = params.get('session_id');
    if (!paymentState || !returnedOrderId) return;

    const dedupeKey = `${paymentState}:${returnedOrderId}:${sessionId || ''}`;
    if (verifiedReturnRef.current === dedupeKey) return;
    verifiedReturnRef.current = dedupeKey;

    if (paymentState === 'cancelled') {
      toast.error(`Stripe payment cancelled for ${returnedOrderId}.`);
      router.replace('/dashboard/customer');
      return;
    }

    if (paymentState === 'success') {
      const qs = new URLSearchParams({ orderId: returnedOrderId });
      if (sessionId) qs.set('session_id', sessionId);
      fetch(`${API_BASE}/api/transactions/stripe/verify?${qs.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.status === 'paid') {
            toast.success(`Stripe payment confirmed for ${returnedOrderId}!`);
          }
          void fetchOrdersAndTransactions();
        })
        .catch(() => void fetchOrdersAndTransactions())
        .finally(() => router.replace('/dashboard/customer'));
    }
  }, [profile, fetchOrdersAndTransactions, router]);

  const approvedAwaitingPaymentOrders = useMemo(
    () => orders.filter((o) => isOrderApprovedAwaitingPayment(o)),
    [orders]
  );

  const stats = useMemo(() => {
    let pending = 0;
    let awaitingPayment = 0;
    let active = 0;
    let delivered = 0;
    let cancelled = 0;
    let spent = 0;

    for (const o of orders) {
      const info = normalizeOrderStatus(o, now);
      if (info.key === 'pending') pending += 1;
      else if (info.key === 'awaiting_payment') awaitingPayment += 1;
      else if (info.key === 'active') active += 1;
      else if (info.key === 'delivered') delivered += 1;
      else if (info.key === 'cancelled') cancelled += 1;

      if (o.paymentStatus === 'paid' || info.key === 'delivered') {
        spent += Number(o.total || 0);
      }
    }

    return {
      total: orders.length,
      pending,
      awaitingPayment,
      active,
      delivered,
      cancelled,
      spent,
      finished: delivered + cancelled,
    };
  }, [orders, now]);

  const chartData = useMemo(
    () => [
      { name: 'Pending', value: stats.pending },
      { name: 'Pay Now', value: stats.awaitingPayment },
      { name: 'In Transit', value: stats.active },
      { name: 'Delivered', value: stats.delivered },
      { name: 'Cancelled', value: stats.cancelled },
    ],
    [stats]
  );

  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const info = normalizeOrderStatus(o, now);
      if (statusFilter !== 'all' && info.key !== statusFilter) return false;
      if (!q) return true;

      const idMatch = String(o.orderId || '').toLowerCase().includes(q);
      const storeMatch = String(o.storeName || '').toLowerCase().includes(q);
      const itemMatch = o.items?.some((i) => String(i.name || '').toLowerCase().includes(q));
      return Boolean(idMatch || storeMatch || itemMatch);
    });
  }, [orders, statusFilter, searchQuery, now]);

  const handlePayWithStripe = async (order: CustomerOrder) => {
    if (!order.orderId) return;
    try {
      setPayingOrderId(order.orderId);
      const res = await fetch(`${API_BASE}/api/transactions/stripe/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ orderId: order.orderId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.checkoutUrl) {
        throw new Error(data?.message || 'Could not start Stripe checkout.');
      }
      window.location.href = data.checkoutUrl;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Stripe checkout failed.');
    } finally {
      setPayingOrderId(null);
    }
  };

  const handleCancelOrder = async (order: CustomerOrder) => {
    const info = normalizeOrderStatus(order, now);
    if (info.isTerminal || (order.orderStatus || '').toLowerCase() === 'out_for_delivery') {
      toast.error('This order can no longer be cancelled.');
      return;
    }

    try {
      setCancellingId(order._id);
      const target = order._id || order.orderId;
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(target)}/cancel`, {
        method: 'PATCH',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Could not cancel order.');
      }
      setOrders((prev) =>
        prev.map((item) =>
          item._id === order._id ? { ...item, orderStatus: 'cancelled', riderProgress: 0 } : item
        )
      );
      if (selectedOrder?._id === order._id) {
        setSelectedOrder({ ...order, orderStatus: 'cancelled', riderProgress: 0 });
      }
      toast.success(`Order ${order.orderId} cancelled.`);
      void fetchOrdersAndTransactions();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cancel failed.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!orderToDelete) return;
    const info = normalizeOrderStatus(orderToDelete, now);
    if (!info.isTerminal) {
      toast.error('Only cancelled, disapproved, or delivered orders can be deleted.');
      setOrderToDelete(null);
      return;
    }

    try {
      setDeletingId(orderToDelete._id);
      const target = orderToDelete._id || orderToDelete.orderId;
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(target)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Could not delete order.');
      }

      setOrders((prev) => prev.filter((item) => item._id !== orderToDelete._id));
      if (selectedOrder?._id === orderToDelete._id) {
        setSelectedOrder(null);
      }
      setOrderToDelete(null);
      toast.success(`Deleted ${orderToDelete.orderId}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearFinishedOrders = async () => {
    try {
      setClearingFinished(true);
      const res = await fetch(`${API_BASE}/api/orders/clear-finished`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Could not clear finished orders.');
      }

      setOrders((prev) => prev.filter((o) => !normalizeOrderStatus(o, now).isTerminal));
      if (selectedOrder && normalizeOrderStatus(selectedOrder, now).isTerminal) {
        setSelectedOrder(null);
      }
      setConfirmClearAllOpen(false);
      toast.success(`Cleared ${data.deletedCount ?? 0} finished orders.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Clear failed.');
    } finally {
      setClearingFinished(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
      await authClient.signOut();
    } catch {
      // Still clear local UI state and route to /sign-in
    } finally {
      setProfile(null);
      window.dispatchEvent(new Event('greenbasket-auth-changed'));
      router.replace('/sign-in');
      router.refresh();
    }
  };

  const displayName = profile?.name || 'Basket Member';
  const displayEmail = profile?.email || 'member@greenbasket.app';
  const profileHref = '/profile/customer';

  if (authChecked && !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 pt-36 text-[#2b2a16]">
        <div className="max-w-sm rounded-3xl border border-[#394d22]/20 bg-[#eef3e2]/70 p-8 text-center backdrop-blur-sm">
          <ShoppingBag className="mx-auto mb-3 h-8 w-8 text-[#556B2F]" />
          <h1 className="text-xl font-black">Sign in for your basket hub</h1>
          <p className="mt-1.5 text-xs text-[#2b2a16]/70">
            Your orders, transactions, and account settings stay private to your session.
          </p>
          <Link
            href="/sign-in?redirect=/dashboard/customer"
            className="mt-5 inline-flex rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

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
              Customer Hub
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
                  <span className="mt-1 inline-block rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#556B2F] uppercase">
                    Customer
                  </span>
                </div>
              </div>

              <nav aria-label="Customer Dashboard" className="mt-4 space-y-1">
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

                <button
                  type="button"
                  onClick={() => {
                    setTab('orders');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                    tab === 'orders'
                      ? 'bg-[#556B2F] text-[#FFFDF5]'
                      : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <PackageCheck className="h-4 w-4" />
                    <span>My Orders</span>
                  </span>
                  {approvedAwaitingPaymentOrders.length > 0 ? (
                    <span className="rounded-full bg-[#de5b2d] px-2 py-0.5 font-mono text-[10px] text-[#FFFDF5]">
                      {approvedAwaitingPaymentOrders.length} pay
                    </span>
                  ) : (
                    orders.length > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          tab === 'orders'
                            ? 'bg-[#FFFDF5] text-[#394d22]'
                            : 'bg-[#de5b2d]/15 text-[#de5b2d]'
                        }`}
                      >
                        {orders.length}
                      </span>
                    )
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTab('transactions');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide transition ${
                    tab === 'transactions'
                      ? 'bg-[#556B2F] text-[#FFFDF5]'
                      : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Receipt className="h-4 w-4" />
                    <span>Transactions</span>
                  </span>
                  {transactions.length > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        tab === 'transactions'
                          ? 'bg-[#FFFDF5] text-[#394d22]'
                          : 'bg-[#eef3e2] text-[#394d22]'
                      }`}
                    >
                      {transactions.length}
                    </span>
                  )}
                </button>

                <Link
                  href={profileHref}
                  onClick={() => setSidebarOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold tracking-wide text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <UserCircle2 className="h-4 w-4 text-[#556B2F]" />
                  <span>Profile</span>
                </Link>
              </nav>

              <div className="mt-4 border-t border-dashed border-[#394d22]/20 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-wider text-[#394d22] uppercase">
                    Recent Orders
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('orders');
                      setSidebarOpen(false);
                    }}
                    className="cursor-pointer font-mono text-[10px] font-bold text-[#de5b2d] hover:underline"
                  >
                    View all
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="text-[11px] text-[#2b2a16]/55">No orders yet.</p>
                ) : (
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {orders.slice(0, 5).map((order) => {
                      const info = normalizeOrderStatus(order, now);
                      return (
                        <button
                          key={order._id || order.orderId}
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#394d22]/10 bg-[#eef3e2]/55 px-2.5 py-2 text-left transition hover:border-[#556B2F]/40"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-[10px] font-bold text-[#2b2a16]">
                              {order.orderId}
                            </p>
                            <p className="font-mono text-[9px] text-[#556B2F] uppercase">
                              {info.label}
                            </p>
                          </div>
                          <span className="font-mono text-[10px] font-black text-[#2b2a16]">
                            ৳{order.total?.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-1 border-t border-dashed border-[#394d22]/20 pt-4">
                <Link
                  href="/orders"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#2b2a16]/80 transition hover:bg-[#eef3e2]"
                >
                  <Compass className="h-3.5 w-3.5 text-[#556B2F]" />
                  <span>Live Order Tracker</span>
                </Link>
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
                    GreenBasket Customer
                  </span>
                  <span className="font-mono text-[11px] text-[#2b2a16]/65">{displayName}</span>
                </div>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-[#2b2a16]">
                  {tab === 'overview'
                    ? 'Basket Overview'
                    : tab === 'orders'
                      ? 'My Orders'
                      : 'My Transactions'}
                </h1>
                <p className="mt-0.5 text-xs text-[#2b2a16]/70">
                  {tab === 'overview'
                    ? 'Pay approved orders with Stripe to unlock rider dispatch, and review receipts.'
                    : tab === 'orders'
                      ? 'Complete Stripe payment on approved orders, cancel pending orders, or delete finished receipts.'
                      : 'Every payment record tied to your GreenBasket account.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {approvedAwaitingPaymentOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('orders');
                      setStatusFilter('awaiting_payment');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#de5b2d] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#556B2F]"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Pay Approved ({approvedAwaitingPaymentOrders.length})
                  </button>
                )}
                <Link
                  href={profileHref}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-4 py-2 font-mono text-[11px] font-bold text-[#394d22] uppercase transition hover:bg-[#eef3e2]"
                >
                  <UserCircle2 className="h-3.5 w-3.5" />
                  Profile
                </Link>
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Shop Fresh
                </Link>
              </div>
            </div>

            {approvedAwaitingPaymentOrders.length > 0 && tab !== 'transactions' && (
              <div className="space-y-3 rounded-3xl border-2 border-[#de5b2d]/40 bg-[#fef9ec] p-5 shadow-[0_6px_20px_rgba(222,91,45,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-black tracking-wider text-[#de5b2d] uppercase">
                      Approved · Awaiting Payment
                    </span>
                    <h2 className="text-base font-black text-[#2b2a16]">
                      Complete Stripe payment to start rider dispatch
                    </h2>
                  </div>
                  <span className="rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-3 py-1 font-mono text-[10px] font-bold text-[#394d22]">
                    {approvedAwaitingPaymentOrders.length} ready
                  </span>
                </div>

                <div className="space-y-2.5">
                  {approvedAwaitingPaymentOrders.map((order) => (
                    <div
                      key={order._id || order.orderId}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#394d22]/20 bg-[#FFFDF5] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-black text-[#394d22]">
                            {order.orderId}
                          </span>
                          <span className="rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#556B2F]">
                            {order.storeName || 'GreenBasket'}
                          </span>
                          <span className="font-mono text-[10px] text-[#92400e] uppercase">
                            {(order.paymentMethod || 'stripe')} · {order.paymentStatus || 'unpaid'}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#2b2a16]/70">{order.address}</p>
                      </div>

                      <div className="flex items-center gap-3 sm:justify-end">
                        <span className="font-mono text-sm font-black text-[#2b2a16]">
                          ৳{Number(order.total || 0).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          disabled={payingOrderId === order.orderId}
                          onClick={() => void handlePayWithStripe(order)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-50"
                        >
                          {payingOrderId === order.orderId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CreditCard className="h-3.5 w-3.5" />
                          )}
                          <span>{payingOrderId === order.orderId ? 'Redirecting...' : 'Pay with Stripe'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5">
                    <div className="flex items-center justify-between text-[#556B2F]">
                      <span className="font-mono text-[10px] font-bold uppercase">Total Orders</span>
                      <Layers className="h-4 w-4" />
                    </div>
                    <p className="mt-2 text-3xl font-black">{stats.total}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#2b2a16]/55">
                      ৳{stats.spent.toLocaleString()} settled
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#394d22]/15 bg-[#fef9ec]/85 p-5">
                    <div className="flex items-center justify-between text-[#92400e]">
                      <span className="font-mono text-[10px] font-bold uppercase">
                        Pending / Pay Now
                      </span>
                      <Hourglass className="h-4 w-4" />
                    </div>
                    <p className="mt-2 text-3xl font-black text-[#92400e]">
                      {stats.pending + stats.awaitingPayment}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-[#2b2a16]/55">
                      {stats.awaitingPayment} approved · {stats.active} in transit
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/85 p-5">
                    <div className="flex items-center justify-between text-[#394d22]">
                      <span className="font-mono text-[10px] font-bold uppercase">Completed</span>
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <p className="mt-2 text-3xl font-black text-[#394d22]">{stats.delivered}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#2b2a16]/55">Delivered crates</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5 xl:col-span-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="font-mono text-xs font-bold tracking-wider text-[#394d22] uppercase">
                        Order Rhythm
                      </h2>
                      <span className="font-mono text-[10px] text-[#2b2a16]/55">Live</span>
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

                  <div className="rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/90 p-5 xl:col-span-7">
                    <div className="mb-3 flex items-center justify-between border-b border-dashed border-[#394d22]/15 pb-3">
                      <h2 className="font-mono text-xs font-bold tracking-wider text-[#394d22] uppercase">
                        Recent Orders
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('orders')}
                        className="cursor-pointer font-mono text-[11px] font-bold text-[#de5b2d] hover:underline"
                      >
                        All ({orders.length}) →
                      </button>
                    </div>

                    {loadingOrders ? (
                      <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#556B2F]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Loading recent orders...</span>
                      </div>
                    ) : orders.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="text-sm font-semibold text-[#2b2a16]/75">
                          No orders placed yet.
                        </p>
                        <Link
                          href="/shop"
                          className="mt-3 inline-flex rounded-full bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase"
                        >
                          Fill Your Basket
                        </Link>
                      </div>
                    ) : (
                      <div className="max-h-60 divide-y divide-[#394d22]/10 overflow-y-auto pr-1">
                        {orders.slice(0, 6).map((order) => {
                          const info = normalizeOrderStatus(order, now);
                          return (
                            <div
                              key={order._id || order.orderId}
                              className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-extrabold">
                                  {order.orderId} ·{' '}
                                  <span className="font-semibold text-[#556B2F]">
                                    {order.storeName || 'GreenBasket'}
                                  </span>
                                </p>
                                <p className="text-[11px] text-[#2b2a16]/60">
                                  {formatDate(order.createdAt)} · ৳{order.total?.toLocaleString()} ·{' '}
                                  {order.paymentStatus || 'unpaid'}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${statusPill(
                                    info.key
                                  )}`}
                                >
                                  {info.label}
                                </span>
                                {info.key === 'awaiting_payment' && (
                                  <button
                                    type="button"
                                    disabled={payingOrderId === order.orderId}
                                    onClick={() => void handlePayWithStripe(order)}
                                    className="cursor-pointer rounded-xl bg-[#556B2F] px-2.5 py-1 font-mono text-[10px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-50"
                                  >
                                    Pay
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(order)}
                                  className="cursor-pointer rounded-xl border border-[#394d22]/15 bg-[#eef3e2]/70 px-2.5 py-1 font-mono text-[10px] font-bold transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                                >
                                  Inspect
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === 'orders' && (
              <div className="space-y-4 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/85 p-5 backdrop-blur-md">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="relative w-full md:max-w-sm">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search order ID, store, or grocery..."
                      className="w-full rounded-full border border-[#394d22]/20 bg-[#FFFDF5] py-2 pr-8 pl-9 text-xs outline-none focus:border-[#556B2F]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[#2b2a16]/50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', 'All'],
                        ['awaiting_payment', `Pay Now (${stats.awaitingPayment})`],
                        ['pending', 'Pending'],
                        ['active', 'In Transit'],
                        ['delivered', 'Delivered'],
                        ['cancelled', 'Cancelled / Denied'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`cursor-pointer rounded-full px-3 py-1.5 font-mono text-[10px] font-bold uppercase transition ${
                          statusFilter === key
                            ? 'bg-[#556B2F] text-[#FFFDF5]'
                            : 'border border-[#394d22]/15 bg-[#eef3e2]/60 text-[#394d22] hover:bg-[#eef3e2]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}

                    {stats.finished > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAllOpen(true)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#9b2c2c]/30 bg-[#fef2f2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
                      >
                        <Trash2 className="h-3 w-3" />
                        Clear Finished ({stats.finished})
                      </button>
                    )}
                  </div>
                </div>

                {loadingOrders ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#556B2F]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Fetching your orders...</span>
                  </div>
                ) : visibleOrders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/50 py-14 text-center">
                    <p className="text-sm font-bold">No matching orders in view.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visibleOrders.map((order) => {
                      const info = normalizeOrderStatus(order, now);
                      const canCancel =
                        !info.isTerminal &&
                        (order.orderStatus || '').toLowerCase() !== 'out_for_delivery';

                      return (
                        <div
                          key={order._id || order.orderId}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 transition hover:border-[#556B2F]/45 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-black text-[#394d22]">
                                {order.orderId}
                              </span>
                              <span className="rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#556B2F]">
                                {order.storeName || 'GreenBasket'}
                              </span>
                              <span
                                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${statusPill(
                                  info.key
                                )}`}
                              >
                                {info.label}
                              </span>
                            </div>
                            <p className="flex flex-wrap items-center gap-3 text-xs text-[#2b2a16]/70">
                              <span>{formatDate(order.createdAt)}</span>
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 text-[#de5b2d]" />
                                {order.address}
                              </span>
                              <span className="font-mono text-[11px] uppercase">
                                {order.paymentMethod || 'cod'} · {order.paymentStatus || 'unpaid'}
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <span className="mr-1 font-mono text-sm font-black">
                              ৳{order.total?.toLocaleString()}
                            </span>
                            {info.key === 'awaiting_payment' && (
                              <button
                                type="button"
                                disabled={payingOrderId === order.orderId}
                                onClick={() => void handlePayWithStripe(order)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#556B2F] px-3 py-1.5 font-mono text-[10px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-50"
                              >
                                {payingOrderId === order.orderId ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CreditCard className="h-3 w-3" />
                                )}
                                Pay with Stripe
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedOrder(order)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2]/70 px-3 py-1.5 font-mono text-[10px] font-bold uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                            >
                              <Eye className="h-3 w-3" />
                              Details
                            </button>
                            {canCancel && (
                              <button
                                type="button"
                                disabled={cancellingId === order._id}
                                onClick={() => void handleCancelOrder(order)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#de5b2d]/35 bg-[#fef2f2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase transition hover:bg-[#de5b2d] hover:text-[#FFFDF5] disabled:opacity-50"
                              >
                                {cancellingId === order._id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Ban className="h-3 w-3" />
                                )}
                                Cancel
                              </button>
                            )}
                            {info.isTerminal && (
                              <button
                                type="button"
                                disabled={deletingId === order._id}
                                onClick={() => setOrderToDelete(order)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5] disabled:opacity-50"
                              >
                                {deletingId === order._id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3 w-3" />
                                )}
                                Delete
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

            {tab === 'transactions' && (
              <div className="space-y-3 rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5]/85 p-5 backdrop-blur-md">
                {loadingTxns ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#556B2F]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading your transactions...</span>
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/50 py-14 text-center">
                    <p className="text-sm font-bold">No transactions recorded yet.</p>
                  </div>
                ) : (
                  transactions.map((txn) => (
                    <div
                      key={txn._id || txn.transactionId}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-black text-[#394d22]">
                            {txn.transactionId}
                          </span>
                          <span className="rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#556B2F]">
                            Order {txn.orderId}
                          </span>
                          <span className="rounded-full border border-[#394d22]/20 bg-[#FFFDF5] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase">
                            {txn.paymentMethod}
                          </span>
                        </div>
                        <p className="text-xs text-[#2b2a16]/65">
                          {formatDate(txn.paidAt || txn.createdAt)} ·{' '}
                          {txn.storeName || 'GreenBasket Flagship'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 sm:justify-end">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${statusPill(
                            txn.status === 'refunded' || txn.status === 'failed'
                              ? 'cancelled'
                              : txn.status === 'paid'
                                ? 'delivered'
                                : 'pending'
                          )}`}
                        >
                          {txn.status}
                        </span>
                        <span className="font-mono text-sm font-black">
                          ৳{Number(txn.amount || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      </div>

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
                    Order Receipt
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

              <div className="space-y-1.5 text-xs">
                <p>
                  <strong>Store:</strong> {selectedOrder.storeName || 'GreenBasket Flagship'}
                </p>
                <p>
                  <strong>Status:</strong> {normalizeOrderStatus(selectedOrder, now).label}
                </p>
                {selectedOrder.rejectionReason && (
                  <p className="text-[#9b2c2c]">
                    <strong>Reason:</strong> {selectedOrder.rejectionReason}
                  </p>
                )}
                <p>
                  <strong>Address:</strong> {selectedOrder.address}
                </p>
                <p>
                  <strong>Payment:</strong> {(selectedOrder.paymentMethod || 'cod').toUpperCase()} ·{' '}
                  {selectedOrder.paymentStatus || 'unpaid'}
                </p>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/65 p-3.5 text-xs">
                {selectedOrder.items?.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="flex justify-between">
                    <span>
                      <strong>{item.qty}x</strong> {item.name}
                    </span>
                    <span className="font-mono">
                      ৳{(item.price * item.qty).toLocaleString()}
                    </span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-[#394d22]/15 pt-2 font-black">
                  <span>Total</span>
                  <span className="font-mono">৳{selectedOrder.total?.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                {isOrderApprovedAwaitingPayment(selectedOrder) && (
                  <button
                    type="button"
                    disabled={payingOrderId === selectedOrder.orderId}
                    onClick={() => void handlePayWithStripe(selectedOrder)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d] disabled:opacity-50"
                  >
                    {payingOrderId === selectedOrder.orderId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5" />
                    )}
                    Pay with Stripe
                  </button>
                )}
                <Link
                  href="/orders"
                  className="rounded-xl border border-[#394d22]/25 bg-[#eef3e2] px-4 py-2 font-mono text-[11px] font-bold text-[#394d22] uppercase"
                >
                  Track Live
                </Link>
                {normalizeOrderStatus(selectedOrder, now).isTerminal && (
                  <button
                    type="button"
                    onClick={() => setOrderToDelete(selectedOrder)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] px-4 py-2 font-mono text-[11px] font-bold text-[#9b2c2c] uppercase"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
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

      <AnimatePresence>
        {orderToDelete && (
          <motion.div
            role="alertdialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !deletingId && setOrderToDelete(null)}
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
                    Permanent Delete
                  </span>
                  <h3 className="mt-0.5 text-base font-black">
                    Delete {orderToDelete.orderId}?
                  </h3>
                  <p className="mt-1 text-xs text-[#2b2a16]/75">
                    This permanently removes this{' '}
                    {normalizeOrderStatus(orderToDelete, now).label.toLowerCase()} order from your
                    GreenBasket history.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => setOrderToDelete(null)}
                  className="cursor-pointer rounded-xl border border-[#394d22]/20 px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  Keep
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => void handleConfirmDeleteOrder()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9b2c2c] px-4 py-2 text-xs font-semibold text-[#FFFDF5] disabled:opacity-50"
                >
                  {deletingId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>{deletingId ? 'Deleting...' : 'Delete Order'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmClearAllOpen && (
          <motion.div
            role="alertdialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !clearingFinished && setConfirmClearAllOpen(false)}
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
                    Clear Finished History
                  </span>
                  <h3 className="mt-0.5 text-base font-black">
                    Delete {stats.finished} finished orders?
                  </h3>
                  <p className="mt-1 text-xs text-[#2b2a16]/75">
                    Only delivered, cancelled, or disapproved orders will be deleted.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={clearingFinished}
                  onClick={() => setConfirmClearAllOpen(false)}
                  className="cursor-pointer rounded-xl border border-[#394d22]/20 px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={clearingFinished}
                  onClick={() => void handleClearFinishedOrders()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#9b2c2c] px-4 py-2 text-xs font-semibold text-[#FFFDF5] disabled:opacity-50"
                >
                  {clearingFinished ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span>{clearingFinished ? 'Clearing...' : 'Clear Finished'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
