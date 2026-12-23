'use client';

import { useState, useRef, useEffect, memo, useCallback } from 'react';
import { Send, Sparkles, MessageSquare, RotateCcw } from 'lucide-react';

interface Message {
  id: string;
  sender: 'user' | 'rider';
  text: string;
}

interface RiderChatProps {
  orderContext?: {
    orderId?: string;
    address?: string;
    items?: Array<{ name: string; qty: number; price?: number }>;
    status?: string;
    approvalStatus?: string;
  };
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

const STORAGE_PREFIX = 'greenbasket_rider_chat_v1:';
const MAX_STORED_MESSAGES = 80;

function getStorageKey(orderId?: string) {
  const clean = String(orderId || '').trim();
  return `${STORAGE_PREFIX}${clean || 'default'}`;
}

function getInitialRiderText(orderContext?: RiderChatProps['orderContext']) {
  const status = String(orderContext?.approvalStatus || orderContext?.status || '')
    .toLowerCase()
    .trim();
  if (status === 'pending') {
    return 'Boss, apnar order ta ekhono manager approval er jonno wait korteche! Approval ashlei ami crate niye berobo 🛵⏳';
  }
  if (status === 'disapproved') {
    return 'Boss, ei order ta manager disapprove koreche tai dispatch bondho. Stripe payment thakle refund process hobe.';
  }
  return 'Arrey Boss! Ami Sohel, apnar GreenBasket crate niye choltechi! 🛵 Fresh groceries thikmoto pouchae dibo, chinta nei!';
}

function readStoredMessages(key: string): Message[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const valid = parsed.filter(
      (m): m is Message =>
        m &&
        typeof m.id === 'string' &&
        (m.sender === 'user' || m.sender === 'rider') &&
        typeof m.text === 'string'
    );
    return valid.length > 0 ? valid.slice(-MAX_STORED_MESSAGES) : null;
  } catch {
    return null;
  }
}

function writeStoredMessages(key: string, messages: Message[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function RiderChat({ orderContext }: RiderChatProps) {
  const status = String(orderContext?.approvalStatus || orderContext?.status || '')
    .toLowerCase()
    .trim();
  const isPendingApproval = status === 'pending';
  const storageKey = getStorageKey(orderContext?.orderId);

  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = readStoredMessages(storageKey);
    if (saved) return saved;
    return [
      {
        id: 'init',
        sender: 'rider',
        text: getInitialRiderText(orderContext),
      },
    ];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const activeKeyRef = useRef(storageKey);

  // Reload saved thread when orderId changes (or on mount after hydration)
  useEffect(() => {
    activeKeyRef.current = storageKey;
    const saved = readStoredMessages(storageKey);
    if (saved) {
      setMessages(saved);
      return;
    }
    setMessages([
      {
        id: 'init',
        sender: 'rider',
        text: getInitialRiderText(orderContext),
      },
    ]);
  }, [storageKey, orderContext?.status, orderContext?.approvalStatus]);

  // Persist every message update to localStorage
  useEffect(() => {
    if (messages.length === 0) return;
    writeStoredMessages(activeKeyRef.current, messages);
  }, [messages]);

  // Sync across tabs if the same order chat is open elsewhere
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== activeKeyRef.current) return;
      const updated = readStoredMessages(activeKeyRef.current);
      if (updated) setMessages(updated);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, loading]);

  const resetChat = useCallback(() => {
    const initial: Message[] = [
      {
        id: 'init',
        sender: 'rider',
        text: getInitialRiderText(orderContext),
      },
    ];
    setMessages(initial);
    writeStoredMessages(activeKeyRef.current, initial);
  }, [orderContext]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userText = input.trim();
    const userMsg: Message = { id: Date.now().toString(), sender: 'user', text: userText };

    const updatedHistory = [...messages, userMsg];
    setInput('');
    setMessages(updatedHistory);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          orderId: orderContext?.orderId,
          history: updatedHistory.map(({ sender, text }) => ({ sender, text })),
          messages: updatedHistory.map(({ sender, text }) => ({
            role: sender === 'user' ? 'user' : 'assistant',
            content: text,
          })),
          orderContext,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errText =
          typeof data?.message === 'string' && data.message.trim()
            ? data.message
            : isPendingApproval
              ? 'Boss, order ta ekhono manager approval er jonno wait korteche!'
              : 'Boss, signal ektu dip korsilo! Ami ache, almost eshe gechi 🛵';
        setMessages((prev) => [
          ...prev,
          { id: (Date.now() + 1).toString(), sender: 'rider', text: errText },
        ]);
        return;
      }

      const replyText =
        data.reply ||
        data.text ||
        (isPendingApproval
          ? 'Boss, order ta ekhono manager approval er jonno wait korteche!'
          : 'Boss, signal ektu dip korsilo! Ami ache, almost eshe gechi 🛵');

      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), sender: 'rider', text: replyText },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'rider',
          text: isPendingApproval
            ? 'Signal dipped, boss—still waiting for manager approval before dispatch!'
            : 'Signal dipped for a moment! Still on the way with your groceries, boss!',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-[340px] flex-col overflow-hidden rounded-2xl border-2 border-[#394d22]/25 bg-[#FFFDF5] font-sans shadow-sm">
      <div className="flex items-center justify-between border-b border-[#394d22]/15 bg-[#eef3e2] p-3">
        <div className="flex items-center gap-2">
          <div
            className={`h-2.5 w-2.5 rounded-full ${
              isPendingApproval ? 'bg-[#b45309]' : 'animate-pulse bg-[#556B2F]'
            }`}
          />
          <div className="flex flex-col">
            <span className="text-xs font-bold text-[#2b2a16]">Sohel (Rider) 🛵</span>
            <span className="font-mono text-[9px] text-[#556B2F] uppercase">
              {isPendingApproval ? 'Pending Approval' : 'GreenBasket Express'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetChat}
            title="Reset chat history"
            className="cursor-pointer rounded-lg p-1 text-[#394d22]/70 transition hover:bg-[#394d22]/10 hover:text-[#2b2a16]"
          >
            <RotateCcw size={12} />
          </button>
          <Sparkles size={13} className="text-[#de5b2d]" />
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed font-medium ${
                m.sender === 'user'
                  ? 'rounded-br-none bg-[#556B2F] text-[#FFFDF5]'
                  : 'rounded-bl-none border border-[#394d22]/20 bg-[#eef3e2] text-[#2b2a16]'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-1.5 pl-2 font-mono text-[10px] text-[#556B2F] italic">
            <MessageSquare size={10} className="animate-bounce text-[#de5b2d]" />
            Sohel is typing...
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="flex gap-2 border-t border-[#394d22]/15 bg-[#eef3e2] p-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Ask Sohel for ETA or direction..."
          className="flex-1 rounded-xl border border-[#394d22]/25 bg-[#FFFDF5] px-3 py-2 text-xs text-[#2b2a16] transition-all placeholder:text-[#394d22]/45 focus:border-[#556B2F] focus:outline-none"
        />
        <button
          type="button"
          onClick={sendMessage}
          disabled={loading}
          className="cursor-pointer rounded-xl bg-[#de5b2d] p-2.5 text-[#FFFDF5] shadow-sm transition-all hover:bg-[#556B2F] active:scale-95 disabled:opacity-50"
        >
          <Send size={13} />
        </button>
      </div>
    </div>
  );
}

export default memo(RiderChat);