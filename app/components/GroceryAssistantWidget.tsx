'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Loader2,
  MessageSquareHeart,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

export interface AssistantProductRec {
  _id: string;
  name: string;
  unit: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  storeName: string;
  image?: string;
  imageUrl?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: AssistantProductRec[];
  isError?: boolean;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

const CHAT_STORAGE_KEY = 'greenbasket_sokhina_chat_v1';
const MAX_STORED_MESSAGES = 60;

const CART_STORAGE_KEY = 'greenbasket_cart_items';
const CART_UPDATED_EVENT = 'greenbasket-cart-updated';

const QUICK_PROMPTS = [
  'Weekly list for 2 people',
  'Dinner under ৳500',
  'Swap if spinach is out',
  '500g vs 1kg explained',
];

const SOKHINA_GREETING: AssistantMessage = {
  id: 'sokhina-welcome',
  role: 'assistant',
  content:
    'Assalamu Alaikum! I’m Sokhina—yes, the dramatic one who actually checks the pantry. Ask me for meal lists, substitutions, units, or items from GreenBasket.',
};

function readStoredMessages(): AssistantMessage[] {
  if (typeof window === 'undefined') return [SOKHINA_GREETING];
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [SOKHINA_GREETING];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [SOKHINA_GREETING];

    const cleaned = parsed
      .filter(
        (m): m is AssistantMessage =>
          Boolean(m) &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string'
      )
      .slice(-MAX_STORED_MESSAGES);

    return cleaned.length > 0 ? cleaned : [SOKHINA_GREETING];
  } catch {
    return [SOKHINA_GREETING];
  }
}

export default function GroceryAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([SOKHINA_GREETING]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMessages(readStoredMessages());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, messages]);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [loading, messages.length, open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmClear(false);
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const deleteMessage = useCallback((id: string) => {
    setMessages((prev) => {
      const next = prev.filter((m) => m.id !== id);
      return next.length > 0 ? next : [SOKHINA_GREETING];
    });
    toast.success('Message removed');
  }, []);

  const clearAllMessages = useCallback(() => {
    setMessages([SOKHINA_GREETING]);
    setConfirmClear(false);
    try {
      window.localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      // Ignore
    }
    toast.success('Sokhina wiped the slate clean');
  }, []);

  const addRecToCart = useCallback(async (rec: AssistantProductRec) => {
    if (rec.stock <= 0) {
      toast.error(`${rec.name} is out of stock right now.`);
      return;
    }

    const fallbackImage = rec.imageUrl || rec.image || '/assets/spinach.png';
    const unitPrice =
      typeof rec.discountPrice === 'number' &&
      rec.discountPrice > 0 &&
      rec.discountPrice < rec.price
        ? rec.discountPrice
        : rec.price;

    setAddingId(rec._id);
    try {
      const res = await fetch(`${API_BASE}/api/cart/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          productId: rec._id,
          quantity: 1,
          item: {
            productId: rec._id,
            name: rec.name,
            storeName: rec.storeName,
            unit: rec.unit,
            price: unitPrice,
            image: fallbackImage,
          },
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || 'Could not add item to cart.');
      }

      const syncedItems = Array.isArray(data?.items)
        ? data.items.map((entry: Record<string, unknown>) => ({
            _id: String(entry.productId || entry._id || rec._id),
            productId: String(entry.productId || entry._id || rec._id),
            name: String(entry.name || rec.name),
            storeName: String(entry.storeName || rec.storeName || ''),
            unit: String(entry.unit || rec.unit || ''),
            price: Number(entry.price ?? unitPrice),
            image: String(entry.image || entry.imageUrl || fallbackImage),
            qty: Math.max(1, Number(entry.qty || 1)),
          }))
        : null;

      if (syncedItems) {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(syncedItems));
      } else {
        const raw = window.localStorage.getItem(CART_STORAGE_KEY);
        const current = raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
        const idx = current.findIndex(
          (item) => item._id === rec._id || item.productId === rec._id
        );
        const next =
          idx >= 0
            ? current.map((item, i) =>
                i === idx ? { ...item, qty: Number(item.qty || 0) + 1 } : item
              )
            : [
                ...current,
                {
                  _id: rec._id,
                  productId: rec._id,
                  name: rec.name,
                  storeName: rec.storeName,
                  unit: rec.unit,
                  price: unitPrice,
                  image: fallbackImage,
                  qty: 1,
                },
              ];
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      }

      window.dispatchEvent(new Event(CART_UPDATED_EVENT));
      toast.success(`Added ${rec.name} to cart`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update cart.');
    } finally {
      setAddingId(null);
    }
  }, []);

  const sendPrompt = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      setConfirmClear(false);

      const userMsg: AssistantMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: trimmed,
      };

      const nextHistory = [...messages, userMsg]
        .filter((m) => m.id !== SOKHINA_GREETING.id && !m.isError)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setLoading(true);

      try {
        const res = await fetch(`${API_BASE}/api/ai/assistant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ message: trimmed, history: nextHistory }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || data?.success === false) {
          throw new Error(
            data?.message ||
              (res.status === 429
                ? 'Sokhina hit a brief rate limit—give her a moment and try again.'
                : 'Sokhina could not reach the pantry right now.')
          );
        }

        const assistantMsg: AssistantMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: String(data.reply || ''),
          recommendations: Array.isArray(data.recommendations)
            ? data.recommendations
            : [],
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            isError: true,
            content:
              err instanceof Error
                ? err.message
                : 'Something went wrong while talking to Sokhina.',
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, messages]
  );

  const deletableCount = messages.filter((m) => m.id !== SOKHINA_GREETING.id).length;

  return (
    <div className="fixed right-3 bottom-20 z-50 sm:right-5 sm:bottom-24">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Chat with Sokhina, GreenBasket AI Assistant"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="mb-2.5 flex h-[min(56dvh,430px)] max-h-[calc(100dvh-11rem)] w-[min(calc(100vw-1.5rem),340px)] flex-col overflow-hidden rounded-[1.5rem] border-2 border-[#394d22] bg-[#FFFDF5] shadow-[5px_5px_0px_0px_#394d22] sm:h-[min(68dvh,510px)] sm:w-[385px] sm:rounded-[1.9rem] sm:shadow-[6px_6px_0px_0px_#394d22]"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-2 border-b-2 border-[#394d22] bg-gradient-to-r from-[#eef3e2] via-[#FFFDF5] to-[#fff1ea] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#394d22] bg-[#556B2F] font-mono text-xs font-black text-[#FFFDF5]">
                  S
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="truncate font-mono text-xs font-black text-[#2b2a16] uppercase">
                      Sokhina
                    </p>
                    <Sparkles className="h-3 w-3 shrink-0 text-[#de5b2d]" />
                  </div>
                  <p className="truncate text-[10px] font-semibold text-[#556B2F]">
                    Meals, swaps &amp; units
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {deletableCount > 0 && !confirmClear && (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    title="Clear all messages"
                    aria-label="Clear all messages"
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-[#394d22]/25 bg-[#FFFDF5] px-2 font-mono text-[10px] font-bold text-[#9b2c2c] transition hover:bg-[#fef2f2]"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    setOpen(false);
                  }}
                  aria-label="Close chat with Sokhina"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#394d22]/25 bg-[#FFFDF5] text-[#394d22] transition hover:bg-[#eef3e2]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            {confirmClear && (
              <div className="flex items-center justify-between gap-2 border-b border-[#de5b2d]/30 bg-[#fef2f2] px-3.5 py-1.5 text-[11px] font-bold text-[#9b2c2c]">
                <span>Erase chat?</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={clearAllMessages}
                    className="cursor-pointer rounded-full bg-[#9b2c2c] px-2.5 py-0.5 font-mono text-[10px] font-black text-[#FFFDF5] uppercase"
                  >
                    Erase
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="cursor-pointer rounded-full border border-[#9b2c2c]/30 bg-[#FFFDF5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#9b2c2c] uppercase"
                  >
                    Keep
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-1.5 overflow-x-auto border-b border-dashed border-[#394d22]/20 bg-[#FFFDF5] px-3 py-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => void sendPrompt(q)}
                  className="shrink-0 cursor-pointer rounded-full border border-[#394d22]/25 bg-[#eef3e2]/75 px-2 py-0.5 font-mono text-[10px] font-bold text-[#394d22] transition hover:bg-[#556B2F] hover:text-[#FFFDF5] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            <div
              ref={scrollRef}
              className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5 text-xs"
            >
              {messages.map((m) => {
                const isUser = m.role === 'user';
                const canDelete = m.id !== SOKHINA_GREETING.id;
                return (
                  <div
                    key={m.id}
                    className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`flex max-w-[92%] items-start gap-1 ${
                        isUser ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-3 py-2 leading-relaxed whitespace-pre-wrap ${
                          isUser
                            ? 'bg-[#556B2F] text-[#FFFDF5]'
                            : m.isError
                              ? 'border border-[#de5b2d]/40 bg-[#fef2f2] text-[#9b2c2c]'
                              : 'border border-[#394d22]/15 bg-[#eef3e2]/70 text-[#2b2a16]'
                        }`}
                      >
                        {m.content}
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteMessage(m.id)}
                          aria-label="Delete this message"
                          title="Delete message"
                          className="mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#2b2a16]/45 transition hover:bg-[#fef2f2] hover:text-[#9b2c2c]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {m.recommendations && m.recommendations.length > 0 && (
                      <div className="mt-1.5 w-full max-w-[92%] space-y-1.5">
                        {m.recommendations.map((rec) => {
                          const isAdding = addingId === rec._id;
                          return (
                            <div
                              key={rec._id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#394d22]/20 bg-[#FFFDF5] p-2"
                            >
                              <Link
                                href={`/products/${encodeURIComponent(rec._id)}`}
                                className="min-w-0 flex-1"
                              >
                                <p className="truncate font-bold text-[#2b2a16]">
                                  {rec.name}
                                </p>
                                <p className="font-mono text-[10px] text-[#556B2F]">
                                  ৳{rec.discountPrice ?? rec.price} / {rec.unit} ·{' '}
                                  {rec.storeName}
                                </p>
                              </Link>
                              <button
                                type="button"
                                onClick={() => void addRecToCart(rec)}
                                disabled={rec.stock <= 0 || isAdding}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#de5b2d] px-2.5 py-1 font-mono text-[10px] font-bold text-[#FFFDF5] uppercase transition hover:bg-[#556B2F] disabled:opacity-40"
                              >
                                {isAdding ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Plus className="h-3 w-3" />
                                )}
                                Cart
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#394d22]/15 bg-[#eef3e2]/70 px-3 py-1.5 font-mono text-[11px] text-[#394d22]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#de5b2d]" />
                  Sokhina is checking…
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt(input);
              }}
              className="flex items-center gap-2 border-t border-[#394d22]/20 bg-[#eef3e2]/55 p-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Sokhina..."
                className="min-w-0 flex-1 rounded-full border border-[#394d22]/30 bg-[#FFFDF5] px-3 py-1.5 text-xs outline-none focus:border-[#556B2F]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message to Sokhina"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#556B2F] text-[#FFFDF5] transition hover:bg-[#de5b2d] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#394d22] bg-[#556B2F] px-3.5 py-2.5 font-mono text-[11px] font-black text-[#FFFDF5] uppercase shadow-[4px_4px_0px_0px_#2b2a16] transition hover:bg-[#de5b2d]"
      >
        <MessageSquareHeart className="h-4 w-4" />
        <span>{open ? 'Hide' : 'AI Assistant — Sokhina'}</span>
      </button>
    </div>
  );
}