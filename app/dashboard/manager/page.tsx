'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  XCircle,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Search,
  Loader2,
  RefreshCw,
  LogOut,
  Home,
  Store,
  Eye,
  X,
} from 'lucide-react';
import { authClient } from '@/lib/authClient';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

type ManagerTab = 'pending' | 'orders' | 'refunds';

interface OrderItem {
  productId?: string;
  name: string;
  storeName?: string;
  unit?: string;
  price: number;
  qty: number;
}

interface ManagerOrder {
  _id: string;
  orderId: string;
  userName?: string;
  userEmail?: string;
  storeName?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod?: 'cod' | 'stripe' | 'sslcommerz';
  paymentStatus?: 'unpaid' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  approvalStatus?: 'pending' | 'approved' | 'disapproved';
  rejectionReason?: string;
  refundId?: string;
  orderStatus: string;
  address: string;
  createdAt?: string;
}

interface ManagerProfile {
  id: string;
  name: string;
  email: string;
  role: string;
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

function badgeClass(status: string) {
  const s = status.toLowerCase();
  if (s === 'approved' || s === 'confirmed' || s === 'delivered') {
    return 'border-[#556B2F]/30 bg-[#eef3e2] text-[#394d22]';
  }
  if (s === 'disapproved' || s === 'cancelled' || s === 'refunded') {
    return 'border-[#9b2c2c]/25 bg-[#fef2f2] text-[#9b2c2c]';
  }
  return 'border-[#b45309]/25 bg-[#fef9ec] text-[#92400e]';
}

export default function ManagerDashboardPage() {
  const router = useRouter();
  const { data: sessionData, isPending: sessionPending } = authClient.useSession();

  const [tab, setTab] = useState<ManagerTab>('pending');
  const [profile, setProfile] = useState<ManagerProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [orders, setOrders] = useState<ManagerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionOrderId, setActionOrderId] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<ManagerOrder | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ManagerOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('Item unavailable in store');

  useEffect(() => {
    let active = true;
    async function loadUser() {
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
              name: String(data.user.name || 'Store Manager'),
              email: String(data.user.email || ''),
              role: String(data.user.role || 'customer').toLowerCase(),
            });
            return;
          }
        }
        if (sessionData?.user) {
          const u = sessionData.user as unknown as Record<string, unknown>;
          setProfile({
            id: String(u.id || ''),
            name: String(u.name || 'Store Manager'),
            email: String(u.email || ''),
            role: String(u.role || 'customer').toLowerCase(),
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
    loadUser();
    return () => {
      active = false;
    };
  }, [sessionData?.user]);

  const isStaff =
    profile?.role === 'admin' ||
    profile?.role === 'manager' ||
    profile?.role === 'store_manager';

  const fetchOrders = useCallback(async () => {
    if (!authChecked && sessionPending) return;
    if (!profile || !isStaff) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/orders`, {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!res.ok) {
        setOrders([]);
        return;
      }
      const data = await res.json().catch(() => null);
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
    } catch {
      toast.error('Failed to load store orders.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [authChecked, isStaff, profile, sessionPending]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const pendingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          (o.orderStatus || '').toLowerCase() === 'pending' &&
          (o.approvalStatus || 'pending') === 'pending'
      ),
    [orders]
  );

  const refundedOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentStatus === 'refunded' ||
          (o.orderStatus || '').toLowerCase() === 'disapproved'
      ),
    [orders]
  );

  const visibleOrders = useMemo(() => {
    const base =
      tab === 'pending'
        ? pendingOrders
        : tab === 'refunds'
          ? refundedOrders
          : orders;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        String(o.orderId || '').toLowerCase().includes(q) ||
        String(o.userEmail || '').toLowerCase().includes(q) ||
        String(o.userName || '').toLowerCase().includes(q) ||
        String(o.storeName || '').toLowerCase().includes(q)
    );
  }, [tab, pendingOrders, refundedOrders, orders, searchQuery]);

  const handleApprove = async (order: ManagerOrder) => {
    try {
      setActionOrderId(order._id);
      const target = order._id || order.orderId;
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(target)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ orderStatus: 'approved' }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Failed to approve order.');
      }
      toast.success(`Approved ${order.orderId}`);
      await fetchOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approve failed.');
    } finally {
      setActionOrderId(null);
    }
  };

  const handleDisapproveConfirm = async () => {
    if (!rejectTarget) return;
    try {
      setActionOrderId(rejectTarget._id);
      const target = rejectTarget._id || rejectTarget.orderId;
      const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(target)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          orderStatus: 'disapproved',
          reason: rejectReason.trim() || 'Disapproved by manager',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Failed to disapprove order.');
      }
      toast.success(
        data?.refund?.refunded
          ? `Disapproved ${rejectTarget.orderId} & issued Stripe refund.`
          : `Disapproved ${rejectTarget.orderId} & restored stock.`
      );
      setRejectTarget(null);
      await fetchOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Disapprove failed.');
    } finally {
      setActionOrderId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
      await authClient.signOut();
    } finally {
      setProfile(null);
      router.replace('/sign-in');
      router.refresh();
    }
  };

  if (authChecked && (!profile || !isStaff)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5] px-4 pt-32 text-[#2b2a16]">
        <div className="max-w-sm rounded-3xl border border-[#394d22]/20 bg-[#eef3e2]/70 p-8 text-center">
          <ShieldCheck className="mx-auto mb-3 h-8 w-8 text-[#556B2F]" />
          <h1 className="text-xl font-black">Manager Access Required</h1>
          <p className="mt-1.5 text-xs text-[#2b2a16]/70">
            Sign in with a manager or admin account to review orders and refunds.
          </p>
          <Link
            href="/sign-in?redirect=/dashboard/manager"
            className="mt-5 inline-flex rounded-full bg-[#556B2F] px-5 py-2.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFDF5] pt-36 pb-16 text-[#2b2a16]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-3xl border border-[#394d22]/15 bg-[#FFFDF5] p-5 shadow-xs">
            <p className="font-mono text-[10px] font-bold tracking-wider text-[#556B2F] uppercase">
              Manager Console
            </p>
            <p className="mt-1 text-base font-black">{profile?.name || 'Store Manager'}</p>
            <p className="truncate text-xs text-[#2b2a16]/65">{profile?.email}</p>

            <nav className="mt-4 space-y-1">
              <button
                type="button"
                onClick={() => setTab('pending')}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
                  tab === 'pending'
                    ? 'bg-[#556B2F] text-[#FFFDF5]'
                    : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Pending Approvals
                </span>
                <span className="rounded-full bg-[#FFFDF5]/20 px-2 py-0.5 font-mono text-[10px]">
                  {pendingOrders.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
                  tab === 'orders'
                    ? 'bg-[#556B2F] text-[#FFFDF5]'
                    : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <PackageCheck className="h-4 w-4" />
                  All Store Orders
                </span>
                <span className="rounded-full bg-[#eef3e2] px-2 py-0.5 font-mono text-[10px] text-[#394d22]">
                  {orders.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('refunds')}
                className={`flex w-full cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold ${
                  tab === 'refunds'
                    ? 'bg-[#556B2F] text-[#FFFDF5]'
                    : 'text-[#2b2a16]/80 hover:bg-[#eef3e2]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Refunds & Denials
                </span>
                <span className="rounded-full bg-[#fef2f2] px-2 py-0.5 font-mono text-[10px] text-[#9b2c2c]">
                  {refundedOrders.length}
                </span>
              </button>
            </nav>

            <div className="mt-4 space-y-1 border-t border-dashed border-[#394d22]/20 pt-4">
              <Link
                href="/shop"
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#eef3e2]"
              >
                <Store className="h-3.5 w-3.5 text-[#556B2F]" />
                Shop
              </Link>
              <Link
                href="/"
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#eef3e2]"
              >
                <Home className="h-3.5 w-3.5 text-[#556B2F]" />
                Home
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#9b2c2c]/20 bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#9b2c2c] hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </aside>

        <section className="space-y-4 lg:col-span-9">
          <div className="flex flex-col justify-between gap-3 rounded-3xl border border-[#394d22]/15 bg-[#eef3e2]/65 p-5 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-black">
                {tab === 'pending'
                  ? 'Pending Order Approvals'
                  : tab === 'refunds'
                    ? 'Refunds & Disapproved Orders'
                    : 'All Store Orders'}
              </h1>
              <p className="text-xs text-[#2b2a16]/70">
                Approve orders for dispatch or disapprove to restore stock and auto-refund Stripe.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchOrders()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#394d22]/25 bg-[#FFFDF5] px-4 py-2 font-mono text-[11px] font-bold uppercase"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#556B2F]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order ID, customer, or store..."
              className="w-full rounded-full border border-[#394d22]/20 bg-[#FFFDF5] py-2 pr-4 pl-9 text-xs outline-none focus:border-[#556B2F]"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#556B2F]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading store orders...</span>
            </div>
          ) : visibleOrders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#394d22]/25 bg-[#eef3e2]/40 p-12 text-center text-sm font-bold">
              No orders in this view.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleOrders.map((order) => {
                const isPending =
                  (order.orderStatus || '').toLowerCase() === 'pending' &&
                  (order.approvalStatus || 'pending') === 'pending';
                const busy = actionOrderId === order._id;

                return (
                  <div
                    key={order._id || order.orderId}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#394d22]/15 bg-[#FFFDF5] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-black text-[#394d22]">
                          {order.orderId}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeClass(
                            order.orderStatus
                          )}`}
                        >
                          {order.orderStatus}
                        </span>
                        <span className="rounded-full bg-[#eef3e2] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                          {(order.paymentMethod || 'cod')} · {(order.paymentStatus || 'unpaid')}
                        </span>
                      </div>
                      <p className="text-xs text-[#2b2a16]/70">
                        {order.userName || 'Customer'} ({order.userEmail}) ·{' '}
                        {formatDate(order.createdAt)} · ৳{Number(order.total || 0).toLocaleString()}
                      </p>
                      {order.rejectionReason && (
                        <p className="text-[11px] text-[#9b2c2c]">Reason: {order.rejectionReason}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#394d22]/20 bg-[#eef3e2]/70 px-3 py-1.5 font-mono text-[10px] font-bold uppercase"
                      >
                        <Eye className="h-3 w-3" />
                        Details
                      </button>

                      {isPending && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleApprove(order)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#556B2F] px-3 py-1.5 font-mono text-[10px] font-bold text-[#FFFDF5] uppercase disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            Approve
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setRejectReason('Item unavailable in store');
                              setRejectTarget(order);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#9b2c2c]/30 bg-[#fef2f2] px-3 py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase hover:bg-[#9b2c2c] hover:text-[#FFFDF5] disabled:opacity-50"
                          >
                            <XCircle className="h-3 w-3" />
                            Disapprove & Refund
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/45 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-[#9b2c2c]/30 bg-[#FFFDF5] p-6">
            <h2 className="text-lg font-black text-[#9b2c2c]">
              Disapprove {rejectTarget.orderId}?
            </h2>
            <p className="text-xs text-[#2b2a16]/75">
              Stock will be restored. If paid via Stripe, a full refund will be triggered automatically.
            </p>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for disapproval..."
              className="w-full rounded-xl border border-[#394d22]/25 bg-[#FFFDF5] px-3 py-2 text-xs outline-none focus:border-[#556B2F]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="cursor-pointer rounded-xl border border-[#394d22]/20 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionOrderId === rejectTarget._id}
                onClick={() => void handleDisapproveConfirm()}
                className="cursor-pointer rounded-xl bg-[#9b2c2c] px-4 py-2 text-xs font-semibold text-[#FFFDF5] disabled:opacity-50"
              >
                Confirm Disapprove
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b2a16]/45 p-4">
          <div className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-[#394d22]/25 bg-[#FFFDF5] p-6">
            <div className="flex items-start justify-between border-b border-dashed border-[#394d22]/20 pb-3">
              <div>
                <p className="font-mono text-[10px] font-bold text-[#556B2F] uppercase">
                  Order Details
                </p>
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
                <strong>Customer:</strong> {selectedOrder.userName} ({selectedOrder.userEmail})
              </p>
              <p>
                <strong>Address:</strong> {selectedOrder.address}
              </p>
              {selectedOrder.refundId && (
                <p className="font-mono text-[11px] text-[#9b2c2c]">
                  <strong>Refund ID:</strong> {selectedOrder.refundId}
                </p>
              )}
            </div>
            <div className="space-y-1 rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/65 p-3.5 text-xs">
              {selectedOrder.items?.map((item, i) => (
                <div key={`${item.name}-${i}`} className="flex justify-between">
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
          </div>
        </div>
      )}
    </div>
  );
}