'use client';

import { useEffect, useState, useCallback, useRef, memo, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Trash2,
  Map as MapIcon,
  FileText,
  Zap,
  ShoppingBag,
  Sparkles,
  Loader2,
  XCircle,
  CreditCard,
} from 'lucide-react';
import toast from 'react-hot-toast';
import RiderChat from '../components/RiderChat';
import { authClient } from '../../lib/authClient';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

const OrderTracker = dynamic(() => import('../components/OrderTracker'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[220px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-[#394d22]/30 bg-[#FFFDF5]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#394d22]/20 border-t-[#556B2F]" />
        <p className="animate-pulse font-mono text-[10px] font-bold tracking-widest text-[#556B2F] uppercase">
          Syncing Telemetry...
        </p>
      </div>
    </div>
  ),
});

interface OrderItem {
  productId?: string;
  name: string;
  storeName?: string;
  unit?: string;
  qty: number;
  price: number;
  image?: string;
}

interface Order {
  _id?: string;
  orderId: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  storeName?: string;
  timestamp: number;
  date: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod?: 'cod' | 'stripe' | 'sslcommerz';
  paymentStatus?: 'unpaid' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  approvalStatus?: 'pending' | 'approved' | 'disapproved';
  rejectionReason?: string;
  orderStatus?: string;
  status?: string;
  riderProgress?: number;
  address: string;
  destination?: [number, number];
  origin?: [number, number];
  createdAt?: string;
}

interface ActiveSessionUser {
  id: string;
  email: string;
  name: string;
}

function normalizeStatus(order: Order, now: number): {
  label: string;
  isPendingApproval: boolean;
  isAwaitingPayment: boolean;
  isDisapproved: boolean;
  isDelivered: boolean;
  isCancelled: boolean;
  progress: number;
} {
  const raw = (order.orderStatus || order.status || 'pending').toLowerCase().trim();
  const approval = (order.approvalStatus || '').toLowerCase().trim();
  const payMethod = (order.paymentMethod || 'cod').toLowerCase().trim();
  const payStatus = (order.paymentStatus || 'unpaid').toLowerCase().trim();

  if (raw === 'disapproved' || approval === 'disapproved') {
    return {
      label: 'Disapproved',
      isPendingApproval: false,
      isAwaitingPayment: false,
      isDisapproved: true,
      isDelivered: false,
      isCancelled: true,
      progress: 0,
    };
  }

  if (raw === 'cancelled' || raw === 'canceled') {
    return {
      label: 'Cancelled',
      isPendingApproval: false,
      isAwaitingPayment: false,
      isDisapproved: false,
      isDelivered: false,
      isCancelled: true,
      progress: 0,
    };
  }

  if (raw === 'pending' || approval === 'pending') {
    return {
      label: 'Pending Approval',
      isPendingApproval: true,
      isAwaitingPayment: false,
      isDisapproved: false,
      isDelivered: false,
      isCancelled: false,
      progress: 0,
    };
  }

  if (approval === 'approved' && payMethod === 'stripe' && payStatus !== 'paid') {
    return {
      label: 'Approved · Pay to Dispatch',
      isPendingApproval: false,
      isAwaitingPayment: true,
      isDisapproved: false,
      isDelivered: false,
      isCancelled: false,
      progress: 0,
    };
  }

  if (raw === 'delivered' || raw === 'completed') {
    return {
      label: 'Delivered',
      isPendingApproval: false,
      isAwaitingPayment: false,
      isDisapproved: false,
      isDelivered: true,
      isCancelled: false,
      progress: 100,
    };
  }

  const backendProgress = typeof order.riderProgress === 'number' ? order.riderProgress : 0;
  const elapsedProgress =
    now > 0 ? Math.min(100, Math.max(0, ((now - order.timestamp) / 120000) * 100)) : 0;
  const progress = Math.max(backendProgress, elapsedProgress);

  if (progress >= 100) {
    return {
      label: 'Delivered',
      isPendingApproval: false,
      isAwaitingPayment: false,
      isDisapproved: false,
      isDelivered: true,
      isCancelled: false,
      progress: 100,
    };
  }

  const labelMap: Record<string, string> = {
    approved: 'Approved',
    confirmed: 'Confirmed',
    preparing: 'Preparing',
    ready_for_delivery: 'Ready for Delivery',
    out_for_delivery: 'Out for Delivery',
  };

  return {
    label: labelMap[raw] || 'In Transit',
    isPendingApproval: false,
    isAwaitingPayment: false,
    isDisapproved: false,
    isDelivered: false,
    isCancelled: false,
    progress,
  };
}

const OrderHistoryItem = memo(function OrderHistoryItem({
  order,
  now,
  isActiveMap,
  onToggleMap,
  onDelete,
  onCancelOrder,
  onDeliveryComplete,
  onPayStripe,
  cancellingId,
  payingOrderId,
}: {
  order: Order;
  now: number;
  isActiveMap: boolean;
  onToggleMap: () => void;
  onDelete: (orderId: string, canHide: boolean) => void;
  onCancelOrder: (order: Order) => void;
  onDeliveryComplete: (order: Order) => void;
  onPayStripe: (order: Order) => void;
  cancellingId: string | null;
  payingOrderId: string | null;
}) {
  const statusInfo = normalizeStatus(order, now);
  const canHide = statusInfo.isDelivered || statusInfo.isCancelled;
  const rawStatus = (order.orderStatus || order.status || 'pending').toLowerCase();
  const canCancel =
    !statusInfo.isDelivered &&
    !statusInfo.isCancelled &&
    rawStatus !== 'out_for_delivery' &&
    rawStatus !== 'completed';

  const effectiveApprovalStatus = statusInfo.isPendingApproval
    ? 'pending'
    : statusInfo.isDisapproved
      ? 'disapproved'
      : order.approvalStatus || 'approved';

  const chatContext = useMemo(
    () => ({
      orderId: order.orderId,
      address: order.address,
      items: order.items,
      status: statusInfo.label,
      approvalStatus: effectiveApprovalStatus,
      paymentMethod: order.paymentMethod || 'cod',
      paymentStatus: order.paymentStatus || 'unpaid',
      riderProgress: statusInfo.progress,
    }),
    [
      order.orderId,
      order.address,
      order.items,
      order.paymentMethod,
      order.paymentStatus,
      statusInfo.label,
      statusInfo.progress,
      effectiveApprovalStatus,
    ]
  );

  const badgeClass = statusInfo.isCancelled
    ? 'border-[#de5b2d]/40 bg-[#fef2f2] text-[#9b2c2c]'
    : statusInfo.isPendingApproval || statusInfo.isAwaitingPayment
      ? 'border-[#b45309]/35 bg-[#fef9ec] text-[#92400e]'
      : statusInfo.isDelivered
        ? 'border-[#556B2F]/35 bg-[#eef3e2] text-[#394d22]'
        : 'border-[#de5b2d]/30 bg-[#FFFDF5] text-[#de5b2d]';

  const orderKey = order._id || order.orderId;
  const destination: [number, number] =
    Array.isArray(order.destination) && order.destination.length === 2
      ? [Number(order.destination[0]), Number(order.destination[1])]
      : [24.3636, 88.6084];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -60 }}
      className="relative"
    >
      <div className="overflow-hidden rounded-3xl border-2 border-[#394d22]/25 bg-[#FFFDF5] shadow-[4px_4px_0px_0px_#394d22] transition-all hover:border-[#394d22]">
        <div className="p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <FileText size={13} className="text-[#de5b2d]" />
                <span className="font-mono text-[10px] font-bold tracking-wider text-[#556B2F]">
                  {order.orderId}
                </span>
                {order.storeName && (
                  <span className="rounded-full bg-[#eef3e2] px-2 py-0.5 font-mono text-[9px] font-bold text-[#394d22]">
                    {order.storeName}
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold tracking-tight text-[#2b2a16]">
                {order.date}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {statusInfo.isAwaitingPayment && (
                <button
                  type="button"
                  disabled={payingOrderId === order.orderId}
                  onClick={() => onPayStripe(order)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#394d22] bg-[#556B2F] px-3 py-1.5 font-mono text-[10px] font-bold text-[#FFFDF5] uppercase transition-all hover:bg-[#de5b2d] disabled:opacity-50"
                >
                  {payingOrderId === order.orderId ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <CreditCard size={12} />
                  )}
                  <span>Pay with Stripe</span>
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  disabled={cancellingId === orderKey}
                  onClick={() => onCancelOrder(order)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#de5b2d]/35 bg-[#fef2f2] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#9b2c2c] transition-all hover:bg-[#de5b2d] hover:text-[#FFFDF5] disabled:opacity-50"
                  title="Cancel order"
                >
                  {cancellingId === orderKey ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <XCircle size={12} />
                  )}
                  <span>Cancel</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onDelete(order.orderId, canHide)}
                className="cursor-pointer rounded-xl border border-[#394d22]/20 bg-[#eef3e2] p-2 text-[#394d22]/70 transition-all hover:border-[#de5b2d]/40 hover:bg-[#fef2f2] hover:text-[#de5b2d]"
                title="Hide from view"
              >
                <Trash2 size={13} />
              </button>
              {!statusInfo.isCancelled && (
                <button
                  type="button"
                  onClick={onToggleMap}
                  className={`cursor-pointer rounded-xl border p-2 transition-all ${
                    isActiveMap
                      ? 'border-[#394d22] bg-[#556B2F] text-[#FFFDF5]'
                      : 'border-[#394d22]/20 bg-[#eef3e2] text-[#394d22]/75 hover:text-[#2b2a16]'
                  }`}
                  title="Toggle live tracker & rider chat"
                >
                  <MapIcon size={13} />
                </button>
              )}
              <span
                className={`rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase ${badgeClass}`}
              >
                {statusInfo.label}
              </span>
            </div>
          </div>

          {order.rejectionReason && statusInfo.isDisapproved && (
            <div className="mb-4 rounded-2xl border border-[#9b2c2c]/25 bg-[#fef2f2] px-4 py-2.5 text-xs text-[#9b2c2c]">
              <strong>Reason:</strong> {order.rejectionReason}
            </div>
          )}

          <div className="mb-4 space-y-2 rounded-2xl border border-[#394d22]/15 bg-[#eef3e2] p-4">
            {order.items?.map((item, i) => (
              <div
                key={`${item.productId || item.name}-${i}`}
                className="flex justify-between border-b border-[#394d22]/10 pb-1.5 text-xs last:border-0 last:pb-0"
              >
                <span className="font-medium text-[#2b2a16]">
                  <span className="font-black text-[#394d22]">{item.qty}x</span> {item.name}
                </span>
                <span className="font-mono font-semibold text-[#556B2F]">
                  ৳{(item.price * item.qty).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {isActiveMap && !statusInfo.isCancelled && (
            <div
              key={`tracker-panel-${orderKey}`}
              className="mb-4 space-y-3 overflow-hidden rounded-2xl"
            >
              <OrderTracker
                key={`tracker-map-${orderKey}`}
                address={order.address}
                origin={order.origin}
                destination={destination}
                initialProgress={statusInfo.progress}
                orderStatus={rawStatus}
                approvalStatus={effectiveApprovalStatus}
                paymentMethod={order.paymentMethod}
                paymentStatus={order.paymentStatus}
                onProgressComplete={() => onDeliveryComplete(order)}
              />
              <RiderChat orderContext={chatContext} />
            </div>
          )}

          <div className="mt-5 flex items-end justify-between gap-3 pt-2">
            <div className="flex max-w-[62%] items-center gap-2 rounded-xl border border-[#394d22]/15 bg-[#eef3e2] px-3 py-1.5">
              <MapPin size={12} className="shrink-0 text-[#de5b2d]" />
              <span className="truncate text-[11px] font-medium text-[#2b2a16]/80">
                {order.address}
              </span>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] font-bold tracking-wider text-[#556B2F] uppercase">
                {order.paymentStatus
                  ? `${order.paymentMethod || 'cod'} · ${order.paymentStatus}`
                  : 'Total'}
              </p>
              <span className="text-2xl font-extrabold tracking-tight text-[#2b2a16]">
                ৳{order.total?.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
});

export default function OrderHistoryPage() {
  const router = useRouter();
  const { data: sessionData, isPending: sessionPending } = authClient.useSession();

  const [fetchedUser, setFetchedUser] = useState<ActiveSessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [history, setHistory] = useState<Order[]>([]);
  const [clearedOrderIds, setClearedOrderIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeMaps, setActiveMaps] = useState<Record<string, boolean>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [now, setNow] = useState<number>(0);
  const completedOrdersRef = useRef<Set<string>>(new Set());
  const verifiedReturnRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/api/auth/me`, {
      cache: 'no-store',
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setFetchedUser({
            id: String(data.user.id || data.user._id || ''),
            email: String(data.user.email || ''),
            name: String(data.user.name || 'Member'),
          });
        } else {
          setFetchedUser(null);
        }
      })
      .catch(() => {
        if (active) setFetchedUser(null);
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });

    return () => {
      active = false;
    };
  }, [sessionData?.user?.id]);

  const activeUser: ActiveSessionUser | null = useMemo(() => {
    if (sessionData?.user) {
      return {
        id: String(sessionData.user.id || ''),
        email: String(sessionData.user.email || ''),
        name: String(sessionData.user.name || 'Member'),
      };
    }
    return fetchedUser;
  }, [sessionData?.user, fetchedUser]);

  const userIdentifier = activeUser?.email || activeUser?.id || '';

  useEffect(() => {
    if (!userIdentifier) {
      setClearedOrderIds([]);
      return;
    }
    try {
      const saved = window.localStorage.getItem(`greenbasket_cleared_orders_${userIdentifier}`);
      setClearedOrderIds(saved ? JSON.parse(saved) : []);
    } catch {
      setClearedOrderIds([]);
    }
  }, [userIdentifier]);

  const fetchOrders = useCallback(async () => {
    if (!authChecked && sessionPending) return;

    if (!activeUser) {
      setHistory([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const endpoint = activeUser.email
        ? `${API_BASE_URL}/api/orders/user/${encodeURIComponent(activeUser.email)}`
        : `${API_BASE_URL}/api/orders/mine`;

      const res = await fetch(endpoint, {
        cache: 'no-store',
        credentials: 'include',
      });

      if (res.status === 401) {
        setHistory([]);
        return;
      }

      const data = await res.json();
      if (data?.success && Array.isArray(data.orders)) {
        const currentTime = Date.now();
        const normalized: Order[] = data.orders.map((item: Order) => {
          const createdTime = item.createdAt ? new Date(item.createdAt).getTime() : currentTime;
          return {
            ...item,
            orderId: item.orderId || String(item._id || ''),
            timestamp: item.timestamp || createdTime,
            date:
              item.date ||
              new Date(createdTime).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
          };
        });
        normalized.sort((a, b) => b.timestamp - a.timestamp);
        setHistory(normalized);
      } else {
        setHistory([]);
      }
    } catch (error) {
      console.warn('Could not load GreenBasket orders:', error);
      toast.error('Could not reach the GreenBasket server.');
    } finally {
      setLoading(false);
    }
  }, [activeUser, authChecked, sessionPending]);

  useEffect(() => {
    setNow(Date.now());
    void fetchOrders();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const onOrderPlaced = () => void fetchOrders();

    window.addEventListener('greenbasket_order_placed', onOrderPlaced);
    window.addEventListener('chirp_order_placed', onOrderPlaced);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('greenbasket_order_placed', onOrderPlaced);
      window.removeEventListener('chirp_order_placed', onOrderPlaced);
    };
  }, [fetchOrders]);

  useEffect(() => {
    if (typeof window === 'undefined' || !activeUser) return;
    const params = new URLSearchParams(window.location.search);
    const paymentState = params.get('payment');
    const returnedOrderId = params.get('orderId');

    if (!paymentState || !returnedOrderId) return;
    const dedupeKey = `${paymentState}:${returnedOrderId}`;
    if (verifiedReturnRef.current === dedupeKey) return;
    verifiedReturnRef.current = dedupeKey;

    if (paymentState === 'cancelled') {
      toast.error(`Stripe checkout cancelled for ${returnedOrderId}.`);
      router.replace('/orders');
      return;
    }

    if (paymentState === 'success') {
      fetch(
        `${API_BASE_URL}/api/transactions/stripe/verify?orderId=${encodeURIComponent(returnedOrderId)}`,
        { credentials: 'include', cache: 'no-store' }
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.status === 'paid') {
            toast.success(`Payment confirmed for ${returnedOrderId}. Rider dispatch unlocked!`);
          }
          void fetchOrders();
        })
        .catch(() => void fetchOrders())
        .finally(() => router.replace('/orders'));
    }
  }, [activeUser, fetchOrders, router]);

  const handlePayStripe = useCallback(async (order: Order) => {
    setPayingOrderId(order.orderId);
    try {
      const res = await fetch(`${API_BASE_URL}/api/transactions/stripe/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ orderId: order.orderId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.checkoutUrl) {
        toast.error(data?.message || 'Could not start Stripe checkout.');
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      toast.error('Network error while starting Stripe checkout.');
    } finally {
      setPayingOrderId(null);
    }
  }, []);

  const handleDeliveryComplete = useCallback(async (order: Order) => {
    const key = order._id || order.orderId;
    if (!key || completedOrdersRef.current.has(key)) return;

    const currentStatus = (order.orderStatus || order.status || '').toLowerCase().trim();
    const approval = (order.approvalStatus || '').toLowerCase().trim();
    if (
      currentStatus === 'pending' ||
      approval === 'pending' ||
      currentStatus === 'approved' ||
      currentStatus === 'disapproved' ||
      currentStatus === 'delivered' ||
      currentStatus === 'cancelled'
    ) {
      return;
    }

    completedOrdersRef.current.add(key);

    setHistory((prev) =>
      prev.map((item) =>
        (item._id || item.orderId) === key
          ? { ...item, orderStatus: 'delivered', status: 'delivered', riderProgress: 100 }
          : item
      )
    );

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/orders/${encodeURIComponent(key)}/complete`,
        {
          method: 'PATCH',
          credentials: 'include',
        }
      );
      if (res.ok) {
        window.dispatchEvent(new Event('greenbasket_order_updated'));
      }
    } catch {
      // Keep optimistic UI state
    }
  }, []);

  const handleCancelOrder = useCallback(
    (order: Order) => {
      const currentStatus = normalizeStatus(order, now || Date.now());
      if (currentStatus.isDelivered || currentStatus.isCancelled) {
        toast.error('Delivered or cancelled orders cannot be cancelled.');
        return;
      }

      const targetId = order._id || order.orderId;
      if (!targetId) return;

      setConfirmModal({
        open: true,
        title: 'Cancel Order',
        message: `Cancel order ${order.orderId}? Stock will be restored if it has not been dispatched.`,
        onConfirm: async () => {
          setCancellingId(targetId);
          try {
            const res = await fetch(
              `${API_BASE_URL}/api/orders/${encodeURIComponent(targetId)}/cancel`,
              {
                method: 'PATCH',
                credentials: 'include',
              }
            );
            const data = await res.json();
            if (!res.ok || !data?.success) {
              toast.error(data?.message || 'Could not cancel this order.');
              return;
            }
            toast.success(`Order ${order.orderId} cancelled.`);
            window.dispatchEvent(new Event('greenbasket_order_updated'));
            await fetchOrders();
          } catch {
            toast.error('Network error while cancelling order.');
          } finally {
            setCancellingId(null);
          }
        },
      });
    },
    [fetchOrders, now]
  );

  const deleteOrderLocally = useCallback(
    (orderId: string, canHide: boolean) => {
      if (!canHide) {
        toast.error('Order is still pending or active. Cancel or wait for delivery first.');
        return;
      }
      setConfirmModal({
        open: true,
        title: 'Hide Order',
        message: 'Hide this order from your view? It stays in your GreenBasket record.',
        onConfirm: () => {
          setClearedOrderIds((prev) => {
            const next = prev.includes(orderId) ? prev : [...prev, orderId];
            if (userIdentifier) {
              window.localStorage.setItem(
                `greenbasket_cleared_orders_${userIdentifier}`,
                JSON.stringify(next)
              );
            }
            return next;
          });
        },
      });
    },
    [userIdentifier]
  );

  const visibleHistory = history.filter((o) => !clearedOrderIds.includes(o.orderId));

  const wipeCompletedHistoryLocally = () => {
    const finishedIds = visibleHistory
      .filter((order) => {
        const info = normalizeStatus(order, now);
        return info.isDelivered || info.isCancelled;
      })
      .map((o) => o.orderId);

    if (finishedIds.length === 0) {
      toast('No delivered or cancelled orders to clear.');
      return;
    }

    setConfirmModal({
      open: true,
      title: 'Clear Past Orders',
      message: 'Clear delivered and cancelled orders from view?',
      onConfirm: () => {
        const next = Array.from(new Set([...clearedOrderIds, ...finishedIds]));
        setClearedOrderIds(next);
        if (userIdentifier) {
          window.localStorage.setItem(
            `greenbasket_cleared_orders_${userIdentifier}`,
            JSON.stringify(next)
          );
        }
      },
    });
  };

  return (
    <div className="min-h-screen bg-[#FFFDF5] p-6 pt-32 pb-32 font-sans text-[#2b2a16] sm:pt-36">
      <AnimatePresence>
        {confirmModal?.open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmModal(null)}
            className="fixed inset-0 z-[10010] flex items-center justify-center bg-[#2b2a16]/55 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm space-y-4 rounded-3xl border-[3px] border-[#394d22] bg-[#FFFDF5] p-6 font-serif shadow-[6px_6px_0px_0px_#394d22]"
            >
              <div>
                <span className="font-mono text-[10px] font-bold tracking-wider text-[#556B2F] uppercase">
                  GreenBasket Confirm
                </span>
                <h3 className="mt-0.5 text-lg font-black text-[#2b2a16]">{confirmModal.title}</h3>
                <p className="mt-1 font-sans text-xs leading-relaxed text-[#2b2a16]/80">
                  {confirmModal.message}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmModal(null)}
                  className="cursor-pointer rounded-xl border-2 border-[#394d22]/30 bg-[#eef3e2] px-4 py-2 font-mono text-[11px] font-bold text-[#394d22] uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = confirmModal.onConfirm;
                    setConfirmModal(null);
                    void action();
                  }}
                  className="cursor-pointer rounded-xl bg-[#556B2F] px-4 py-2 font-mono text-[11px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto max-w-2xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#394d22]/20 pb-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Sparkles size={14} className="text-[#de5b2d]" />
              <p className="font-mono text-[10px] font-bold tracking-[0.28em] text-[#556B2F] uppercase">
                {activeUser?.name ? `${activeUser.name}'s Deliveries` : 'Member Orders'}
              </p>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-[#2b2a16]">
              Order <span className="text-[#556B2F]">Tracker</span>
            </h1>
          </div>

          {visibleHistory.length > 0 && (
            <button
              type="button"
              onClick={wipeCompletedHistoryLocally}
              className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#394d22]/25 bg-[#eef3e2] px-4 py-2 font-mono text-[11px] font-bold text-[#394d22] shadow-sm transition-all hover:border-[#de5b2d] hover:bg-[#de5b2d] hover:text-[#FFFDF5]"
            >
              <Trash2 size={12} />
              Clear Past
            </button>
          )}
        </header>

        {authChecked && !activeUser ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-[#394d22]/25 bg-[#eef3e2] py-20 text-center">
            <ShoppingBag size={32} className="mb-4 text-[#556B2F]" />
            <h2 className="mb-1 text-lg font-bold text-[#2b2a16]">Sign in to track your orders</h2>
            <p className="mb-6 max-w-xs text-xs text-[#2b2a16]/70">
              Each GreenBasket account has its own private order history and live rider map.
            </p>
            <button
              type="button"
              onClick={() => router.push('/sign-in?redirect=/orders')}
              className="cursor-pointer rounded-xl border-2 border-[#394d22] bg-[#556B2F] px-6 py-3 font-mono text-xs font-bold tracking-wider text-[#FFFDF5] uppercase transition hover:bg-[#de5b2d]"
            >
              Go to Sign In
            </button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-[#394d22]/20 bg-[#eef3e2] py-20">
            <Loader2 className="mb-2 h-8 w-8 animate-spin text-[#556B2F]" />
            <p className="font-mono text-xs font-medium text-[#394d22]">
              Fetching your GreenBasket orders...
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {visibleHistory.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center rounded-3xl border-2 border-[#394d22]/20 bg-[#eef3e2] py-20 text-center shadow-sm"
              >
                <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#394d22]/20 bg-[#FFFDF5]">
                  <ShoppingBag size={30} className="text-[#556B2F]" />
                </div>
                <h2 className="mb-1 text-lg font-bold tracking-tight text-[#2b2a16]">
                  No Orders Yet
                </h2>
                <p className="mb-6 max-w-[240px] text-xs text-[#2b2a16]/70">
                  Your fresh groceries and active rider deliveries will appear here.
                </p>
                <button
                  type="button"
                  onClick={() => router.push('/shop')}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#394d22] bg-[#556B2F] px-6 py-3 font-mono text-xs font-bold tracking-wider text-[#FFFDF5] uppercase shadow-md transition-all hover:bg-[#de5b2d]"
                >
                  <Zap size={14} className="fill-current" />
                  Browse Groceries
                </button>
              </motion.div>
            ) : (
              <AnimatePresence mode="popLayout">
                {visibleHistory.map((order) => (
                  <OrderHistoryItem
                    key={order.orderId || String(order._id)}
                    order={order}
                    now={now}
                    isActiveMap={!!activeMaps[order.orderId]}
                    onToggleMap={() =>
                      setActiveMaps((p) => ({ ...p, [order.orderId]: !p[order.orderId] }))
                    }
                    onDelete={deleteOrderLocally}
                    onCancelOrder={handleCancelOrder}
                    onDeliveryComplete={handleDeliveryComplete}
                    onPayStripe={handlePayStripe}
                    cancellingId={cancellingId}
                    payingOrderId={payingOrderId}
                  />
                ))}
              </AnimatePresence>
            )}
          </div>
        )}
      </div>
    </div>
  );
}