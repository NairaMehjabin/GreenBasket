'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import Cart, { type CartItem } from './Cart';

export const CART_STORAGE_KEY = 'greenbasket_cart_items';
export const CART_UPDATED_EVENT = 'greenbasket-cart-updated';
export const CART_OPEN_EVENT = 'greenbasket-cart-open';
const ORDER_PLACED_EVENT = 'greenbasket_order_placed';

function readStoredCart(): CartItem[] {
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

export default function GreenBasketCartShell() {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const pendingPersistRef = useRef(false);

  const syncCart = useCallback(() => {
    setItems(readStoredCart());
  }, []);

  useEffect(() => {
    setMounted(true);
    syncCart();

    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) syncCart();
    };
    const onCartUpdated = () => syncCart();
    const onCartOpen = () => setIsOpen(true);

    window.addEventListener('storage', onStorage);
    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    window.addEventListener(CART_OPEN_EVENT, onCartOpen);
    window.addEventListener(ORDER_PLACED_EVENT, onCartUpdated);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
      window.removeEventListener(CART_OPEN_EVENT, onCartOpen);
      window.removeEventListener(ORDER_PLACED_EVENT, onCartUpdated);
    };
  }, [syncCart]);

  // Persist to localStorage and notify listeners strictly outside setState updaters
  useEffect(() => {
    if (!mounted || !pendingPersistRef.current) return;
    pendingPersistRef.current = false;

    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }

    const id = window.setTimeout(() => {
      window.dispatchEvent(new Event(CART_UPDATED_EVENT));
    }, 0);

    return () => window.clearTimeout(id);
  }, [items, mounted]);

  const commitCart = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      pendingPersistRef.current = true;
      return next;
    });
  }, []);

  const handleUpdateQuantity = useCallback(
    (id: string, delta: number) => {
      commitCart((prev) =>
        prev
          .map((item) =>
            item._id === id ? { ...item, qty: Math.max(0, item.qty + delta) } : item
          )
          .filter((item) => item.qty > 0)
      );
    },
    [commitCart]
  );

  const handleRemove = useCallback(
    (id: string) => {
      commitCart((prev) => prev.filter((item) => item._id !== id));
    },
    [commitCart]
  );

  const handleClearCart = useCallback(() => {
    commitCart(() => []);
  }, [commitCart]);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.qty, 0),
    [items]
  );

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items]
  );

  if (!mounted) return null;

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setIsOpen(true)}
        whileHover={{ scale: 1.05, y: -2 }}
        whileTap={{ scale: 0.95 }}
        aria-label={`Open shopping cart with ${totalCount} items`}
        className="fixed right-4 bottom-4 z-[9990] flex cursor-pointer items-center gap-2.5 rounded-full border-[3px] border-[#394d22] bg-[#556B2F] px-3.5 py-2.5 text-[#FFFDF5] shadow-[4px_4px_0px_0px_#394d22] transition-colors hover:bg-[#de5b2d] sm:right-6 sm:bottom-6 sm:px-4 sm:py-3"
      >
        <ShoppingBag className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
        <span className="hidden font-mono text-xs font-black tracking-wider uppercase sm:inline">
          Cart
        </span>
        <span className="inline-flex min-w-[1.35rem] items-center justify-center rounded-full bg-[#FFFDF5] px-1.5 py-0.5 font-mono text-[11px] font-black text-[#394d22]">
          {totalCount}
        </span>
      </motion.button>

      <Cart
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onOpen={() => setIsOpen(true)}
        items={items}
        onUpdateQuantity={handleUpdateQuantity}
        onRemove={handleRemove}
        onClearCart={handleClearCart}
        total={total}
      />
    </>
  );
}