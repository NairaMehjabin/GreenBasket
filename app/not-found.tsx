"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Sprout,
  ShoppingBasket,
  Home,
  ArrowLeft,
  LayoutDashboard,
  Sparkles,
} from "lucide-react";

export default function NotFound() {
  const router = useRouter();

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-x-clip bg-[#FFFDF5] px-4 pt-28 pb-20 text-[#2b2a16] sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute top-24 -left-16 h-72 w-72 rounded-full bg-[#e6ecd8]/75 blur-2xl" />
        <div className="absolute top-1/2 -right-20 h-80 w-80 rounded-full bg-[#fae3d9]/70 blur-2xl" />
        <div className="absolute bottom-10 left-1/3 h-56 w-56 rounded-full bg-[#f9e7a8]/55 blur-2xl" />
      </div>

      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
        className="relative z-10 w-full max-w-2xl rounded-[2.75rem] border-[1.5px] border-[#394d22]/25 bg-white/95 p-8 text-center shadow-[0_24px_60px_-20px_rgba(57,77,34,0.3)] backdrop-blur-md sm:p-12"
      >
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#394d22]/25 bg-[#e6ecd8]/80 px-4 py-1.5 font-mono text-[11px] font-bold tracking-widest text-[#394d22] uppercase">
          <Sprout className="h-3.5 w-3.5 text-[#de5b2d]" />
          <span>aisle not found</span>
        </div>

        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#fae3d9] text-[#de5b2d] shadow-inner">
          <ShoppingBasket className="h-9 w-9" />
        </div>

        <p className="font-mono text-xs font-bold tracking-[0.28em] text-[#556B2F] uppercase">
          Error 404
        </p>

        <h1 className="mt-2 text-4xl font-black tracking-tight text-[#2b2a16] sm:text-5xl">
          This crate wandered off.
        </h1>

        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#556B2F] sm:text-base">
          The link you followed might be expired, moved, or typed with a stray
          letter. Head back to the aisles and pick up where you left off.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-[#556B2F] px-6 py-3 font-mono text-xs font-bold tracking-wider text-[#FFFDF5] uppercase shadow-[0_10px_24px_-8px_rgba(85,107,47,0.65)] transition hover:-translate-y-0.5 hover:bg-[#de5b2d]"
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </Link>

          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#394d22]/25 bg-[#FFFDF5] px-6 py-3 font-mono text-xs font-bold tracking-wider text-[#2b2a16] uppercase transition hover:bg-[#e6ecd8]/70"
          >
            <Sparkles className="h-4 w-4 text-[#de5b2d]" />
            <span>Shop Aisles</span>
          </Link>

          <Link
            href="/dashboard/customer"
            className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#394d22]/20 bg-[#f3efe2] px-5 py-3 font-mono text-xs font-bold tracking-wider text-[#394d22] uppercase transition hover:bg-[#e6ecd8]"
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => router.back()}
          className="mt-6 inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-semibold text-[#de5b2d] transition hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Go back to previous page</span>
        </button>
      </motion.section>
    </main>
  );
}