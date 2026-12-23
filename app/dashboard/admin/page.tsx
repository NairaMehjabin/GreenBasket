'use client';

import React from 'react';
import Link from 'next/link';

export default function AdminDashboardPage() {
  return (
    <main className="min-h-screen bg-[#FFFDF5] px-4 pt-36 pb-16 text-[#2b2a16]">
      <div className="mx-auto max-w-6xl rounded-3xl border border-[#394d22]/20 bg-[#eef3e2]/70 p-6">
        <span className="rounded-full bg-[#FFFDF5] px-3 py-1 font-mono text-[10px] font-bold text-[#556B2F] uppercase">
          GreenBasket Admin
        </span>
        <h1 className="mt-3 text-3xl font-black">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-[#2b2a16]/75">
          Route verified. Wire your KPI cards, Store Managers table, and Transactions ledger next.
        </p>
        <div className="mt-5 flex gap-3">
          <Link
            href="/profile/admin"
            className="rounded-full bg-[#556B2F] px-4 py-2 font-mono text-xs font-bold text-[#FFFDF5] uppercase hover:bg-[#de5b2d]"
          >
            Admin Profile
          </Link>
          <Link
            href="/shop"
            className="rounded-full border border-[#394d22]/25 bg-[#FFFDF5] px-4 py-2 font-mono text-xs font-bold text-[#394d22] uppercase"
          >
            Shop
          </Link>
        </div>
      </div>
    </main>
  );
}