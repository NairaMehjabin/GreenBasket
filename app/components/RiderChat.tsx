'use client';

import { useState, useRef, useEffect, memo } from 'react';
import { Send, Sparkles, MessageSquare } from 'lucide-react';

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
  };
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

function RiderChat({ orderContext }: RiderChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init',
      sender: 'rider',
      text: 'Arrey Boss! Ami Sohel, apnar GreenBasket crate niye choltechi! 🛵 Fresh groceries thikmoto pouchae dibo, chinta nei!',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, loading]);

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
        'Boss, signal ektu dip korsilo! Ami ache, almost eshe gechi 🛵';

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
          text: 'Signal dipped for a moment! Still on the way with your groceries, boss!',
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
          <div className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#556B2F]" />
          <div className="flex flex-col">
            <span className="text-xs font-bold text-[#2b2a16]">Sohel (Rider) 🛵</span>
            <span className="font-mono text-[9px] text-[#556B2F] uppercase">
              GreenBasket Express
            </span>
          </div>
        </div>
        <Sparkles size={13} className="text-[#de5b2d]" />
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