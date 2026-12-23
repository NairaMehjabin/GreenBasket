'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  X,
  MapPin,
  Loader2,
  Search,
  Zap,
  Eraser,
  AlertTriangle,
  Navigation,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { authClient } from '@/lib/authClient';
import type { NavbarUser } from './GreenBasketNavbar';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);
const CART_STORAGE_KEY = 'greenbasket_cart_items';
const CART_UPDATED_EVENT = 'greenbasket-cart-updated';
const ORDER_PLACED_EVENT = 'greenbasket_order_placed';
const DELIVERY_FEE = 2.5;

export interface OrderTrackerProps {
  address: string;
  destination: [number, number];
  initialProgress: number;
}

const OrderTracker = dynamic<OrderTrackerProps>(() => import('./OrderTracker'), {
  ssr: false,
  loading: () => (
    <div className="flex h-48 w-full animate-pulse flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#394d22] bg-[#eef3e2]">
      <Loader2 className="mb-2 animate-spin text-[#394d22]" size={20} />
      <span className="font-mono text-[10px] font-black tracking-widest text-[#394d22] uppercase">
        Locating Your GreenBasket Rider...
      </span>
    </div>
  ),
});

export interface CartItem {
  _id: string;
  productId?: string;
  foodId?: string;
  name: string;
  storeName?: string;
  unit?: string;
  price: number;
  image: string;
  qty: number;
  accent?: string;
}

export interface ActiveDeliveryTracker {
  address: string;
  destination: [number, number];
  progress: number;
  riderName?: string;
  status?: string;
}

interface CartProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClearCart: () => void;
  total: number;
  userId?: string;
  userEmail?: string;
  userName?: string;
  activeDelivery?: ActiveDeliveryTracker | null;
}

function FloatingMemo({
  items,
  total,
  onOpen,
}: {
  items: CartItem[];
  total: number;
  onOpen: () => void;
}) {
  if (items.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 50, rotate: 8 }}
      animate={{ opacity: 1, y: 0, rotate: -2 }}
      exit={{ opacity: 0, scale: 0.8, y: 20 }}
      whileHover={{ scale: 1.05, rotate: 0 }}
      onClick={onOpen}
      className="fixed right-6 bottom-24 z-[9990] cursor-pointer font-serif"
    >
      <div className="relative w-52 overflow-hidden rounded-2xl border-[3px] border-[#394d22] bg-[#eef3e2] p-4 shadow-[6px_6px_0px_0px_#394d22]">
        <div className="mb-2 flex items-center justify-between border-b-2 border-dashed border-[#394d22]/25 pb-1 font-mono text-[9px] font-black tracking-widest text-[#394d22] uppercase">
          <span>GreenBasket Crate</span>
          <ShoppingBag size={12} className="text-[#de5b2d]" />
        </div>
        <div className="scrollbar-hide mb-3 max-h-[80px] space-y-1 overflow-y-auto pr-1">
          {items.map((item, i) => (
            <div
              key={item._id || i}
              className="flex justify-between text-[10px] font-bold text-[#2b2a16]/85"
            >
              <span className="max-w-[70%] truncate">
                {item.qty}x {item.name}
              </span>
              <span className="text-[#de5b2d]">৳{(item.price * item.qty).toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t-2 border-[#394d22]/25 pt-2">
          <span className="font-mono text-[10px] font-black text-[#394d22] uppercase">
            TOTAL
          </span>
          <span className="text-xs font-black text-[#de5b2d]">
            ৳{(total + DELIVERY_FEE).toFixed(2)}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

interface NominatimSuggestion {
  display_name: string;
  lat: string;
  lon: string;
}

function LocationSearch({
  onSelect,
  disabled,
}: {
  onSelect: (addr: string, lat: number, lon: number) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<NominatimSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSelected, setIsSelected] = useState(false);

  useEffect(() => {
    if (isSelected || query.length < 3 || disabled) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            query
          )}&countrycodes=bd&limit=6&addressdetails=1`
        );
        const data = await res.json();
        setSuggestions(Array.isArray(data) ? data : []);
        setShowDropdown(true);
      } catch (err) {
        console.error('Geocoding failed', err);
      } finally {
        setLoading(false);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [query, isSelected, disabled]);

  return (
    <div className="relative space-y-1.5 font-serif">
      <label className="ml-1 flex items-center gap-1 font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
        <MapPin size={12} className="text-[#de5b2d]" /> Delivery Address
      </label>
      <div className="relative">
        <MapPin
          className={`absolute top-1/2 left-3.5 -translate-y-1/2 transition-colors duration-300 ${
            isSelected ? 'text-[#556B2F]' : 'text-[#394d22]/50'
          }`}
          size={16}
        />
        <input
          type="text"
          disabled={disabled}
          placeholder="Where should we deliver your groceries?"
          value={query}
          onChange={(e) => {
            setIsSelected(false);
            setQuery(e.target.value);
            if (e.target.value === '') onSelect('', 0, 0);
          }}
          className={`w-full rounded-2xl border-[2.5px] border-[#394d22] bg-[#FFFDF5] py-3 pr-10 pl-10 font-sans text-xs font-bold text-[#2b2a16] placeholder-[#394d22]/45 shadow-[3px_3px_0px_0px_#394d22] transition-all focus:outline-none ${
            isSelected ? 'border-[#556B2F]' : 'focus:border-[#de5b2d]'
          } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
        />
        <div className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1">
          {loading && <Loader2 className="animate-spin text-[#394d22]/60" size={14} />}
          {query.length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setIsSelected(false);
                onSelect('', 0, 0);
              }}
              className="p-1 text-[#394d22]/50 hover:text-[#394d22]"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
      <AnimatePresence>
        {showDropdown && !isSelected && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="scrollbar-hide absolute z-[10001] mt-1 max-h-[180px] w-full overflow-y-auto rounded-2xl border-[2.5px] border-[#394d22] bg-[#eef3e2] shadow-[6px_6px_0px_0px_#394d22]"
          >
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  const lat = parseFloat(s.lat);
                  const lon = parseFloat(s.lon);
                  const finalLat = lat > 18 && lat < 28 ? lat : lon;
                  const finalLon = lon > 85 && lon < 95 ? lon : lat;

                  onSelect(s.display_name, finalLat, finalLon);
                  setQuery(s.display_name);
                  setIsSelected(true);
                  setShowDropdown(false);
                }}
                className="flex w-full items-start gap-2 border-b border-[#394d22]/15 px-4 py-2.5 text-left font-sans text-[10px] font-bold text-[#2b2a16] last:border-0 hover:bg-[#394d22]/10"
              >
                <Search size={12} className="mt-0.5 shrink-0 text-[#de5b2d]" />
                <span className="leading-tight">{s.display_name}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Cart({
  isOpen,
  onClose,
  onOpen,
  items,
  onUpdateQuantity,
  onRemove,
  onClearCart,
  total,
  userId,
  userEmail,
  userName,
  activeDelivery,
}: CartProps) {
  const { data: sessionData } = authClient.useSession();
  const [fetchedUser, setFetchedUser] = useState<NavbarUser | null>(null);
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [mounted, setMounted] = useState(false);
  const [tempQty, setTempQty] = useState<Record<string, string>>({});
  const [isErrorShake, setIsErrorShake] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'stripe'>('cod');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (userEmail || userId) return;
    let active = true;
    fetch(`${API_BASE_URL}/api/auth/me`, {
      cache: 'no-store',
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setFetchedUser({
            name: data.user.name || 'Member',
            email: data.user.email || '',
            role: (data.user.role || 'customer').toLowerCase(),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userEmail, userId, sessionData?.user?.id]);

  const activeEmail = userEmail || fetchedUser?.email || sessionData?.user?.email;
  const activeUserId = userId || sessionData?.user?.id;
  const activeUserName =
    userName || fetchedUser?.name || sessionData?.user?.name || 'GreenBasket Customer';

  const handleManualQtyChange = (id: string, val: string, currentQty: number) => {
    setTempQty((prev) => ({ ...prev, [id]: val }));
    if (val === '') return;

    const parsed = parseInt(val, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed < 100) {
      const delta = parsed - currentQty;
      if (delta !== 0) onUpdateQuantity(id, delta);
    }
  };

  const handleQtyBlur = (id: string) => {
    const rawVal = tempQty[id];
    if (rawVal === undefined) return;
    const parsed = parseInt(rawVal, 10);
    if (isNaN(parsed) || parsed <= 0) {
      setTempQty((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const clearCartState = () => {
    onClearCart();
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setTempQty({});
    setAddress('');
    setCoords(null);
    onClose();
    window.dispatchEvent(new Event(CART_UPDATED_EVENT));
  };

  const handleCheckout = async () => {
    if (!coords || !address || items.length === 0) {
      setIsErrorShake(true);
      setTimeout(() => setIsErrorShake(false), 500);
      return;
    }

    if (!activeEmail) {
      alert('Please sign in first to place a GreenBasket order.');
      return;
    }

    setIsSubmitting(true);

    try {
      const formattedItems = items.map((item) => ({
        productId: item.productId || item.foodId || item._id,
        name: item.name,
        storeName: item.storeName,
        price: item.price,
        qty: item.qty,
        image: item.image,
      }));

      const payload = {
        user: activeUserId || undefined,
        userId: activeUserId || undefined,
        userEmail: activeEmail,
        userName: activeUserName,
        items: formattedItems,
        subtotal: total,
        deliveryFee: DELIVERY_FEE,
        total: total + DELIVERY_FEE,
        paymentMethod,
        address,
        destination: coords,
      };

      const response = await fetch(`${API_BASE_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data?.success || !data?.order?.orderId) {
        alert(data?.message || 'Failed to place order.');
        return;
      }

      if (paymentMethod === 'stripe') {
        const checkoutRes = await fetch(`${API_BASE_URL}/api/transactions/stripe/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ orderId: data.order.orderId }),
        });
        const checkoutData = await checkoutRes.json().catch(() => null);

        if (!checkoutRes.ok || !checkoutData?.checkoutUrl) {
          alert(checkoutData?.message || 'Order created, but Stripe checkout could not start.');
          window.dispatchEvent(new Event(ORDER_PLACED_EVENT));
          return;
        }

        clearCartState();
        window.location.href = checkoutData.checkoutUrl;
        return;
      }

      clearCartState();
      window.dispatchEvent(new Event(ORDER_PLACED_EVENT));
      alert('Order received! Cash on Delivery will be collected upon delivery.');
    } catch (err) {
      console.error('Checkout error:', err);
      alert('Could not reach the GreenBasket server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!mounted) return null;

  const deliveryFee = items.length > 0 ? DELIVERY_FEE : 0;

  return (
    <>
      <AnimatePresence>
        {!isOpen && onOpen && <FloatingMemo items={items} total={total} onOpen={onOpen} />}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 z-[9998] cursor-pointer bg-[#2b2a16]/45 backdrop-blur-sm"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="fixed top-0 right-0 z-[9999] flex h-full w-full max-w-[420px] flex-col border-l-[3.5px] border-[#394d22] bg-[#eef3e2] font-serif text-[#2b2a16] shadow-[-10px_0_30px_rgba(57,77,34,0.2)]"
            >
              <div className="flex items-center justify-between border-b-[3px] border-[#394d22] bg-[#eef3e2] p-6">
                <div className="flex items-center gap-2">
                  <ShoppingBag size={22} className="text-[#de5b2d]" />
                  <h2 className="text-2xl font-bold italic tracking-tight lowercase">
                    your greenbasket
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearCart}
                      title="Clear Basket"
                      className="rounded-full p-2 text-[#394d22] transition-colors hover:bg-[#394d22]/10"
                    >
                      <Eraser size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full p-2 transition-colors hover:bg-[#394d22]/10"
                  >
                    <X size={22} className="text-[#394d22]" />
                  </button>
                </div>
              </div>

              <div className="scrollbar-hide flex-grow space-y-4 overflow-y-auto bg-[#eef3e2] p-6">
                {activeDelivery && (
                  <div className="space-y-2 rounded-2xl border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-3.5 shadow-[4px_4px_0px_0px_#556B2F]">
                    <div className="flex items-center justify-between font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
                      <span className="flex items-center gap-1">
                        <Navigation size={12} className="text-[#de5b2d]" />
                        {activeDelivery.riderName
                          ? `Rider: ${activeDelivery.riderName}`
                          : 'Live Rider Tracker'}
                      </span>
                      <span className="text-[#556B2F]">
                        {activeDelivery.status || `${Math.round(activeDelivery.progress)}%`}
                      </span>
                    </div>
                    <OrderTracker
                      address={activeDelivery.address}
                      destination={activeDelivery.destination}
                      initialProgress={activeDelivery.progress}
                    />
                  </div>
                )}

                {items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-24 text-center">
                    <motion.div
                      initial={{ scale: 0.8 }}
                      animate={{ scale: 1 }}
                      className="mb-4 opacity-20"
                    >
                      <ShoppingBag size={70} className="text-[#394d22]" />
                    </motion.div>
                    <p className="text-base font-bold italic text-[#394d22]/70">
                      Your basket is empty
                    </p>
                    <p className="mt-1 max-w-[200px] font-sans text-xs text-[#394d22]/60">
                      Add fresh produce, loaves, or pantry staples to start an order.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {items.map((item) => (
                      <motion.div
                        layout
                        key={item._id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="relative flex gap-4 rounded-[24px] border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-3.5 shadow-[4px_4px_0px_0px_#394d22]"
                      >
                        <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-[16px] border border-[#394d22]/20 bg-white/60 p-1">
                          <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            className="object-contain"
                            unoptimized
                          />
                        </div>
                        <div className="flex flex-grow flex-col justify-between py-0.5">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="text-base leading-tight font-bold italic text-[#2b2a16] lowercase">
                                {item.name}
                              </h3>
                              {(item.storeName || item.unit) && (
                                <p className="font-mono text-[10px] text-[#556B2F]">
                                  {[item.storeName, item.unit].filter(Boolean).join(' · ')}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemove(item._id)}
                              className="p-0.5 text-[#394d22]/35 transition-colors hover:text-[#de5b2d]"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center justify-between">
                            <div className="flex items-center overflow-hidden rounded-full border-[2px] border-[#394d22] bg-[#eef3e2] shadow-[2px_2px_0px_0px_#394d22]">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item._id, -1)}
                                className="px-2 py-0.5 text-[#394d22] transition-colors hover:bg-[#394d22]/10"
                              >
                                <Minus size={11} strokeWidth={3} />
                              </button>
                              <input
                                type="number"
                                value={tempQty[item._id] ?? item.qty}
                                onChange={(e) =>
                                  handleManualQtyChange(item._id, e.target.value, item.qty)
                                }
                                onBlur={() => handleQtyBlur(item._id)}
                                className="w-7 bg-transparent text-center font-sans text-xs font-black text-[#2b2a16] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item._id, 1)}
                                className="px-2 py-0.5 text-[#394d22] transition-colors hover:bg-[#394d22]/10"
                              >
                                <Plus size={11} strokeWidth={3} />
                              </button>
                            </div>

                            <span className="text-sm font-black text-[#2b2a16]">
                              ৳{(item.price * item.qty).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>

              {items.length > 0 && (
                <div className="space-y-4 border-t-[3px] border-[#394d22] bg-[#eef3e2] p-6 shadow-[0_-6px_20px_rgba(57,77,34,0.08)]">
                  <LocationSearch
                    onSelect={(addr, lat, lon) => {
                      setAddress(addr);
                      setCoords([lat, lon]);
                    }}
                  />

                  <div className="flex gap-2 font-mono text-[10px] font-black uppercase">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`flex-1 rounded-full border-2 border-[#394d22] py-1.5 transition ${
                        paymentMethod === 'cod'
                          ? 'bg-[#556B2F] text-[#FFFDF5]'
                          : 'bg-[#FFFDF5] text-[#394d22]'
                      }`}
                    >
                      Cash on Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('stripe')}
                      className={`flex-1 rounded-full border-2 border-[#394d22] py-1.5 transition ${
                        paymentMethod === 'stripe'
                          ? 'bg-[#556B2F] text-[#FFFDF5]'
                          : 'bg-[#FFFDF5] text-[#394d22]'
                      }`}
                    >
                      Stripe Card
                    </button>
                  </div>

                  <div className="space-y-2 rounded-2xl border-[2.5px] border-[#394d22] bg-[#FFFDF5] p-4 font-sans">
                    <div className="flex justify-between text-xs font-semibold text-[#394d22]/75">
                      <span>Subtotal</span>
                      <span className="font-bold">৳{total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-semibold text-[#394d22]/75">
                      <span>Standard Delivery</span>
                      <span className="font-bold">৳{deliveryFee.toFixed(2)}</span>
                    </div>
                    <div className="flex items-end justify-between border-t border-[#394d22]/15 pt-2 font-serif">
                      <div className="flex flex-col">
                        <span className="font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
                          Total
                        </span>
                        <span className="text-2xl font-black text-[#2b2a16]">
                          ৳{(total + deliveryFee).toFixed(2)}
                        </span>
                      </div>
                      <span className="font-mono text-[9px] font-bold tracking-tight text-[#556B2F] uppercase">
                        {paymentMethod === 'cod' ? 'COD (On Delivery)' : 'Stripe Checkout'}
                      </span>
                    </div>
                  </div>

                  <motion.button
                    type="button"
                    animate={isErrorShake ? { x: [-5, 5, -5, 5, 0] } : {}}
                    onClick={handleCheckout}
                    disabled={isSubmitting || !coords || !address}
                    className={`flex w-full items-center justify-center gap-2 rounded-full border-[3px] border-[#394d22] py-3.5 font-mono text-[11px] font-black tracking-[0.2em] uppercase transition-all ${
                      coords && address && !isSubmitting
                        ? 'bg-[#394d22] text-[#FFFDF5] shadow-[5px_5px_0px_0px_#de5b2d] hover:translate-y-0.5 active:translate-y-1 active:shadow-none'
                        : 'cursor-not-allowed border-[#394d22]/30 bg-[#394d22]/10 text-[#394d22]/45'
                    }`}
                  >
                    {isSubmitting ? (
                      <Loader2 className="animate-spin text-[#FFFDF5]" size={16} />
                    ) : coords && address ? (
                      <Zap size={16} fill="currentColor" />
                    ) : (
                      <AlertTriangle size={16} />
                    )}
                    {isSubmitting
                      ? paymentMethod === 'stripe'
                        ? 'Redirecting to Stripe...'
                        : 'Placing Order...'
                      : coords && address
                        ? paymentMethod === 'stripe'
                          ? 'Pay with Stripe'
                          : 'Place GreenBasket Order'
                        : 'Select Address First'}
                  </motion.button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}